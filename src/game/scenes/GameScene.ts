import Phaser from 'phaser';

import type { OriginalTexts } from '../assets/data';
import {
  modernAssetKey,
  ORIGINAL_SPRITE_FRAMES,
  originalSoundKey,
  originalSpriteKey,
  type OriginalSpriteName,
} from '../assets/manifest';
import { isEffectsEnabled, isMusicEnabled } from '../audio/audioSettings';
import { ACTIVE_WORD, GAME_CONFIG, STAGE, WORLD } from '../config/constants';
import { maxWordsOnScreen, Rules, wordsToLevelUp, wordsToLose } from '../config/levelRules';
import type { WordDictionary } from '../core/dictionary';
import { loadGameRecords, saveGameRecords, updateGameRecords } from '../core/records';
import { ParkMillerRng } from '../core/rng';
import { BonusFlight } from '../gameplay/BonusFlight';
import {
  BONUS_CRASH_X,
  BOOK_FLY_TARGET_X,
  BOOK_FLY_TARGET_Y,
  bookStackY,
  bookYAfterRemoval,
  canAddBook,
} from '../gameplay/bookStack';
import { BookTag } from '../gameplay/BookTag';
import { FallingWord } from '../gameplay/FallingWord';
import { playFrameEffect } from '../gameplay/FrameEffect';
import { rectsIntersect, wordCollisionRect } from '../gameplay/geometry';
import { freezeWindow, slowWindow } from '../gameplay/powerRules';
import { computeLevelSummary, type LevelSummary } from '../scoring/levelSummary';
import { type StreakDisplay, StreakModel } from '../scoring/streak';
import { createStageChrome } from '../ui/chrome';
import { GameOverOverlay } from '../ui/GameOverOverlay';
import { OriginalHud } from '../ui/Hud';
import { LevelCompleteOverlay } from '../ui/LevelCompleteOverlay';
import { PauseOverlay } from '../ui/PauseOverlay';
import { PowerBookShelf } from '../ui/PowerBookShelf';
import { configureStageCamera } from '../ui/stage';
import { publishGameStatus } from '../ui/status';
import { COLORS, CSS, FONTS, hdTextStyle } from '../ui/theme';
import { chooseWordKind } from '../words/weightedPicker';
import { BOOK_LABELS, type BookKind, WORD_TYPES } from '../words/wordTypes';
import { REGISTRY_DICTIONARY, REGISTRY_TEXTS } from './BootScene';

const ANIMATION_FRAME_MS = 1000 / 30;
const TYPEWRITER_KEY_CENTER_X = STAGE.holderX + WORLD.activeWordX - 0.5;
const TYPEWRITER_KEY_BASE_Y = STAGE.holderY + WORLD.activeWordY - 1.3;
const TYPEWRITER_KEY_RAISED_Y = TYPEWRITER_KEY_BASE_Y - 7;
const TYPEWRITER_KEY_SPACING = 27;
const TYPEWRITER_KEY_SIZE = 24;
const ACTIVE_LETTER_COLOR = '#fff2d4';

type CharacterAnimationState = 'normal' | 'relaxed' | 'angry' | 'celebrate' | 'lose';
type HandIdleMode = 'left' | 'right' | 'singleRight' | 'singleLeft';

const CHARACTER_ANIMS: Record<
  Exclude<CharacterAnimationState, 'lose'>,
  { group: string; from: number; to: number }
> = {
  normal: { group: 'characterNormal', from: 1, to: 19 },
  relaxed: { group: 'characterRelaxed', from: 214, to: 255 },
  angry: { group: 'characterAngry', from: 256, to: 271 },
  celebrate: { group: 'characterCelebrate', from: 162, to: 212 },
};

const HAND_ANIMS: Record<
  HandIdleMode | 'enter' | 'singleEnter',
  { group: string; from: number; to: number }
> = {
  left: { group: 'handLeft', from: 1, to: 6 },
  right: { group: 'handRight', from: 8, to: 13 },
  singleRight: { group: 'handSingleRight', from: 26, to: 31 },
  singleLeft: { group: 'handSingleLeft', from: 33, to: 38 },
  enter: { group: 'handEnter', from: 15, to: 24 },
  singleEnter: { group: 'handSingleEnter', from: 40, to: 53 },
};

type GameState = 'countdown' | 'playing' | 'paused' | 'levelComplete' | 'gameOver';

interface CharacterFrameStep {
  readonly group: string;
  readonly from: number;
  readonly to: number;
  readonly onStart?: () => void;
}

const MUSIC_PRIORITY = {
  'typing maniac musica': 1,
  'typing maniac musica nivel 2': 1,
  'typing maniac musica nivel 3': 1,
  'typing maniac musica ice_slow': 2,
  'typing maniac musica estas por perder': 3,
  'musica pasa nivel': 4,
  'musica perdes': 5,
} as const;

export class GameScene extends Phaser.Scene {
  private texts!: OriginalTexts;
  private dictionary!: WordDictionary;
  private rng = new ParkMillerRng(-1);

  private state: GameState = 'countdown';
  private words: FallingWord[] = [];
  private typedLetters: string[] = [];

  private level = 1;
  private score = 0;
  private correctCount = 0;
  private wrongSubmitCount = 0;
  private lostCount = 0;
  private wordsGeneratedThisLevel = 0;
  private pendingLevelBonus = 0;

  private streak = new StreakModel();

  private books: BookTag[] = [];
  private pendingBonuses = 0;
  private freezeActive = false;
  private freezeTimers: Phaser.Time.TimerEvent[] = [];
  private slowUses = 0;
  private slowTimers: Phaser.Time.TimerEvent[] = [];

  private spawnTimer?: Phaser.Time.TimerEvent;
  private countdownTimers: Phaser.Time.TimerEvent[] = [];
  private music?: Phaser.Sound.BaseSound;
  private currentMusicCue: string | null = null;
  private readonly musicRequests = new Map<string, number>();

  private character!: Phaser.GameObjects.Image;
  private hands!: Phaser.GameObjects.Image;
  private activeKeys!: Phaser.GameObjects.Graphics;
  private activeLetters: Phaser.GameObjects.Text[] = [];
  private hud!: OriginalHud;
  private countdownText?: Phaser.GameObjects.Text;

  private characterState: CharacterAnimationState | null = null;
  private characterTimer?: Phaser.Time.TimerEvent;
  private handIdle: HandIdleMode = 'left';
  private handTimer?: Phaser.Time.TimerEvent;

  private gameOverOverlay?: GameOverOverlay;
  private levelCompleteOverlay?: LevelCompleteOverlay;
  private levelCompleteReady = false;
  private powerBookShelf!: PowerBookShelf;
  private bookHintDismissed = false;
  private pausedOverlay?: PauseOverlay;
  private resumeState: 'playing' | 'countdown' | null = null;
  private keyHandler?: (event: KeyboardEvent) => void;
  private onWindowBlur?: () => void;
  private onVisibilityChange?: () => void;

  constructor() {
    super('GameScene');
  }

  create(): void {
    this.texts = this.registry.get(REGISTRY_TEXTS) as OriginalTexts;
    this.dictionary = this.registry.get(REGISTRY_DICTIONARY) as WordDictionary;

    this.state = 'countdown';
    this.words = [];
    this.typedLetters = [];
    this.level = 1;
    this.score = 0;
    this.correctCount = 0;
    this.wrongSubmitCount = 0;
    this.lostCount = 0;
    this.wordsGeneratedThisLevel = 0;
    this.pendingLevelBonus = 0;
    this.streak = new StreakModel();
    this.characterState = null;
    this.characterTimer = undefined;
    this.handIdle = 'left';
    this.handTimer = undefined;
    this.activeLetters = [];
    this.books = [];
    this.pendingBonuses = 0;
    this.freezeActive = false;
    this.freezeTimers = [];
    this.slowUses = 0;
    this.slowTimers = [];
    this.spawnTimer = undefined;
    this.countdownTimers = [];
    this.gameOverOverlay = undefined;
    this.levelCompleteOverlay = undefined;
    this.levelCompleteReady = false;
    this.bookHintDismissed = false;
    this.pausedOverlay = undefined;
    this.resumeState = null;
    this.time.paused = false;
    this.tweens.resumeAll();
    this.musicRequests.clear();
    this.currentMusicCue = null;
    this.rng = new ParkMillerRng(this.readSeed());

    configureStageCamera(this);
    this.cameras.main.setBackgroundColor('#071014');
    this.createWorld();
    this.powerBookShelf = new PowerBookShelf(this);
    this.hud = new OriginalHud(this, this.texts, {
      onBadAlarmChange: (active) => this.handleBadAlarmChange(active),
    });
    createStageChrome(this, {
      showAbort: true,
      onAbort: () => this.returnToMenu(),
      onMusicToggle: () => this.refreshMusic(),
    });
    this.attachInput();
    this.attachPauseGuards();
    this.refreshHud();
    this.hud.announceLevel(this.level);
    this.startCountdown();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
  }

  override update(_time: number, delta: number): void {
    this.publishStatus();
    if (this.state !== 'playing') {
      return;
    }
    for (const word of [...this.words]) {
      word.update(delta);
    }
    this.hud.update(delta);
    this.updateCharacterMood();
  }

  private publishStatus(): void {
    const streak = this.streak.current;
    const streakState = streak.kind === 'none' ? '' : streak.label;
    publishGameStatus({
      phase: this.state,
      level: this.level,
      score: this.score,
      streak: this.streak.streak,
      streakState,
      books: this.books.length,
      activeWords: this.words.length,
      frozen: this.freezeActive,
      slowed: this.slowUses > 0,
      levelCompleteReady: this.state === 'levelComplete' ? this.levelCompleteReady : undefined,
    });
  }

  private readSeed(): number {
    const raw = new URLSearchParams(window.location.search).get('seed');
    if (raw !== null && raw.trim() !== '' && Number.isFinite(Number(raw))) {
      return Number(raw);
    }
    return -1;
  }

  private createWorld(): void {
    this.add
      .image(0, 0, modernAssetKey('modern.gameBackground'))
      .setOrigin(0, 0)
      .setDisplaySize(STAGE.width, STAGE.height)
      .setDepth(0);

    const desk = ORIGINAL_SPRITE_FRAMES['world.desk'];
    this.add
      .image(
        STAGE.holderX + WORLD.deskX + desk.offsetX,
        STAGE.holderY + WORLD.deskY + desk.offsetY,
        originalSpriteKey('world.desk'),
      )
      .setOrigin(0, 0)
      .setDepth(1);

    const typewriter = ORIGINAL_SPRITE_FRAMES['world.typewriter'];
    this.add
      .image(
        STAGE.holderX + WORLD.typewriterX + typewriter.offsetX,
        STAGE.holderY + WORLD.typewriterY + typewriter.offsetY,
        originalSpriteKey('world.typewriter'),
      )
      .setOrigin(0, 0)
      .setDepth(1);

    const character = ORIGINAL_SPRITE_FRAMES['characterNormal.1'];
    this.character = this.add
      .image(
        STAGE.holderX + WORLD.playerX + character.offsetX,
        STAGE.holderY + WORLD.playerY + character.offsetY,
        originalSpriteKey('characterNormal.1'),
      )
      .setOrigin(0, 0)
      .setDepth(2);

    const hands = ORIGINAL_SPRITE_FRAMES['handLeft.1'];
    this.hands = this.add
      .image(
        STAGE.holderX + WORLD.handsX + hands.offsetX,
        STAGE.holderY + WORLD.handsY + hands.offsetY,
        originalSpriteKey('handLeft.1'),
      )
      .setOrigin(0, 0)
      .setDepth(3);

    this.activeKeys = this.add.graphics().setDepth(20);

    this.activeLetters = [];
    for (let index = 0; index < 13; index += 1) {
      this.activeLetters.push(
        this.add
          .text(
            0,
            0,
            '',
            hdTextStyle({
              fontFamily: FONTS.ui,
              fontSize: '14px',
              fontStyle: 'bold',
              color: ACTIVE_LETTER_COLOR,
            }),
          )
          .setOrigin(0.5)
          .setDepth(21)
          .setVisible(false),
      );
    }

    this.setCharacterState('normal');
    this.setIdleHand('left');
  }

  private setCharacterState(state: CharacterAnimationState): void {
    if (this.characterState === state) {
      return;
    }
    this.characterState = state;
    this.characterTimer?.remove(false);
    this.characterTimer = undefined;
    if (state === 'lose') {
      this.character.setTexture(originalSpriteKey('character.lose'));
      return;
    }

    const anim = CHARACTER_ANIMS[state];
    let frame = anim.from;
    this.setCharacterFrame(anim.group, frame);
    this.characterTimer = this.time.addEvent({
      delay: ANIMATION_FRAME_MS,
      loop: true,
      callback: () => {
        if (!this.character.active) {
          return;
        }
        frame += 1;
        if (frame > anim.to) {
          frame = anim.from;
        }
        this.setCharacterFrame(anim.group, frame);
      },
    });
  }

  private setCharacterFrame(group: string, frame: number): void {
    const key = `${group}.${frame}` as OriginalSpriteName;
    if (this.textures.exists(originalSpriteKey(key))) {
      this.character.setTexture(originalSpriteKey(key));
    }
  }

  private stopHandTimer(): void {
    this.handTimer?.remove(false);
    this.handTimer = undefined;
  }

  private setHandFrame(group: string, frame: number): void {
    const key = `${group}.${frame}` as OriginalSpriteName;
    if (this.textures.exists(originalSpriteKey(key))) {
      this.hands.setTexture(originalSpriteKey(key));
    }
  }

  private setIdleHand(mode: HandIdleMode): void {
    this.stopHandTimer();
    this.handIdle = mode;
    const anim = HAND_ANIMS[mode];
    this.setHandFrame(anim.group, anim.from);
  }

  private hideHands(): void {
    this.stopHandTimer();
    this.hands.setTexture(originalSpriteKey('hands.none'));
  }

  private playHandAnimation(mode: keyof typeof HAND_ANIMS, idleAfter: HandIdleMode): void {
    this.stopHandTimer();
    this.handIdle = idleAfter;
    const anim = HAND_ANIMS[mode];
    let frame = anim.from;
    this.setHandFrame(anim.group, frame);
    this.handTimer = this.time.addEvent({
      delay: ANIMATION_FRAME_MS,
      repeat: Math.max(0, anim.to - anim.from),
      callback: () => {
        if (!this.hands.active) {
          return;
        }
        frame += 1;
        if (frame > anim.to) {
          const rest = HAND_ANIMS[this.handIdle];
          this.setHandFrame(rest.group, rest.from);
          this.stopHandTimer();
          return;
        }
        this.setHandFrame(anim.group, frame);
      },
    });
  }

  private attachInput(): void {
    this.keyHandler = (event: KeyboardEvent) => this.handleKeyDown(event);
    this.input.keyboard?.on('keydown', this.keyHandler);
  }

  private attachPauseGuards(): void {
    this.onWindowBlur = () => this.pauseForFocusLoss();
    this.onVisibilityChange = () => {
      if (document.hidden) {
        this.pauseForFocusLoss();
      }
    };
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private pauseForFocusLoss(): void {
    if (this.state !== 'playing' && this.state !== 'countdown') {
      return;
    }
    this.resumeState = this.state;
    this.state = 'paused';
    this.time.paused = true;
    this.tweens.pauseAll();
    this.sound.pauseAll();
    this.pausedOverlay = new PauseOverlay(this, () => this.resumeFromPause());
    this.publishStatus();
  }

  private resumeFromPause(): void {
    if (this.state !== 'paused' || !this.resumeState) {
      return;
    }
    const nextState = this.resumeState;
    this.resumeState = null;
    this.pausedOverlay?.destroy();
    this.pausedOverlay = undefined;
    this.time.paused = false;
    this.tweens.resumeAll();
    this.sound.resumeAll();
    this.state = nextState;
    this.publishStatus();
  }

  private cleanup(): void {
    if (this.onWindowBlur) {
      window.removeEventListener('blur', this.onWindowBlur);
      this.onWindowBlur = undefined;
    }
    if (this.onVisibilityChange) {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      this.onVisibilityChange = undefined;
    }
    if (this.state === 'paused') {
      this.sound.resumeAll();
    }
    this.time.paused = false;
    this.tweens.resumeAll();
    this.pausedOverlay?.destroy();
    this.pausedOverlay = undefined;
    this.resumeState = null;
    if (this.keyHandler) {
      this.input.keyboard?.off('keydown', this.keyHandler);
      this.keyHandler = undefined;
    }
    this.spawnTimer?.remove(false);
    this.spawnTimer = undefined;
    for (const timer of this.countdownTimers) {
      timer.remove(false);
    }
    this.countdownTimers = [];
    this.characterTimer?.remove(false);
    this.characterTimer = undefined;
    this.stopHandTimer();
    this.clearPowerEffects();
    this.books = [];
    this.pendingBonuses = 0;
    this.levelCompleteOverlay?.destroy();
    this.levelCompleteOverlay = undefined;
    this.levelCompleteReady = false;
    this.gameOverOverlay?.destroy();
    this.gameOverOverlay = undefined;
    this.musicRequests.clear();
    this.stopMusicInternal();
  }

  private refreshHud(): void {
    this.hud.setLevel(this.level);
    this.hud.animateScoreTo(this.score, 334);
    const goodTarget = Rules.wordsToLevelUp.valueWithoutDeviation(this.level);
    const badTarget = Rules.wordsToLose.valueWithoutDeviation(this.level);
    this.hud.setProgress(this.correctCount, goodTarget, this.lostCount, badTarget);
  }

  private startCountdown(): void {
    this.state = 'countdown';
    this.countdownText = this.add
      .text(
        STAGE.holderX + WORLD.countdownX,
        STAGE.holderY + WORLD.countdownY,
        '',
        hdTextStyle({
          fontFamily: FONTS.display,
          fontSize: '46px',
          color: CSS.brassBright,
          stroke: CSS.ink,
          strokeThickness: 7,
          shadow: {
            offsetX: 0,
            offsetY: 5,
            color: '#000000',
            blur: 12,
            fill: true,
            stroke: true,
          },
        }),
      )
      .setOrigin(0.5)
      .setDepth(100);

    this.playSfx('a3 2 1 start typing', 0.6);
    const steps = [
      '3',
      '2',
      '1',
      `${this.texts.game.CuentaRegresiva.texto1} ${this.texts.game.CuentaRegresiva.texto2}`,
    ];
    steps.forEach((label, index) => {
      this.countdownTimers.push(
        this.time.delayedCall(index * 700, () => {
          if (this.countdownText) {
            this.countdownText.setText(label);
          }
        }),
      );
    });
    this.countdownTimers.push(
      this.time.delayedCall(3100, () => {
        this.countdownText?.destroy();
        this.countdownText = undefined;
        this.beginPlaying();
      }),
    );
  }

  private beginPlaying(): void {
    this.state = 'playing';
    this.clearMusicRequests();
    this.requestMusic('typing maniac musica', MUSIC_PRIORITY['typing maniac musica']);
    if (import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEBUG_HOOKS === 'true') {
      const params = new URLSearchParams(window.location.search);
      const debugBooks = params.get('debugBooks');
      if (debugBooks) {
        for (const raw of debugBooks.split(',')) {
          const kind = raw.trim().toUpperCase() as BookKind;
          if (kind in BOOK_LABELS) {
            this.addBook(kind);
          }
        }
      }
      const debugFlight = params.get('debugFlight');
      if (debugFlight) {
        const kind = debugFlight.trim().toUpperCase() as BookKind;
        if (kind in BOOK_LABELS) {
          new BonusFlight(this, {
            worldX: 0,
            worldY: 0,
            targetWorldX: BOOK_FLY_TARGET_X,
            targetWorldY: BOOK_FLY_TARGET_Y,
            shouldConvert: () => true,
            onFinished: (converted) => {
              if (converted) {
                this.addBook(kind);
              }
            },
          });
        }
      }
    }
    this.scheduleNextSpawn();
  }

  private scheduleNextSpawn(): void {
    if (this.state !== 'playing') {
      return;
    }
    this.spawnTimer?.remove(false);
    const delay = Rules.spawnInterval.valueWithDeviation(this.level, this.rng);
    this.spawnTimer = this.time.delayedCall(delay, () => {
      this.spawnTimer = undefined;
      if (this.state !== 'playing') {
        return;
      }
      this.spawnWord();
      this.scheduleNextSpawn();
    });
  }

  private spawnWord(): void {
    const targetLength = Rules.wordLength.valueWithDeviation(this.level, this.rng);
    const rawWord = this.dictionary.pickWordForLength(targetLength, this.rng);
    this.wordsGeneratedThisLevel += 1;
    const kind = chooseWordKind(this.level, this.wordsGeneratedThisLevel, this.rng);
    const maxWords = maxWordsOnScreen(this.level, this.rng);
    if (this.words.length >= maxWords) {
      return;
    }

    const x = this.rng.nextIntRange(WORLD.spawnXMin, WORLD.spawnXMax);
    const rect = wordCollisionRect(rawWord.length, x, WORLD.spawnY);
    if (this.words.some((word) => word.isAlive && rectsIntersect(word.collisionRect, rect))) {
      return;
    }

    const durationSeconds = Rules.descentTime.valueWithDeviation(this.level, this.rng);
    const fallingWord = new FallingWord({
      scene: this,
      word: rawWord,
      definition: WORD_TYPES[kind],
      x,
      y: WORLD.spawnY,
      durationSeconds,
      onGround: (word) => this.handleWordGround(word),
    });
    for (let index = 0; index < this.slowUses; index += 1) {
      fallingWord.slowdown();
    }
    this.words.push(fallingWord);
  }

  private isPowerRelaxed(): boolean {
    return this.freezeActive || this.slowUses > 0;
  }

  private updateCharacterMood(): void {
    if (this.state !== 'playing') {
      return;
    }
    if (this.isPowerRelaxed()) {
      this.setCharacterState('relaxed');
      return;
    }
    const close = this.words.some((word) => word.isAlive && word.isAtRedLine);
    this.setCharacterState(close ? 'angry' : 'normal');
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.state === 'paused') {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') {
        event.preventDefault();
        this.resumeFromPause();
      }
      return;
    }

    if (this.state === 'levelComplete') {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!this.levelCompleteReady) {
          this.levelCompleteOverlay?.skip();
          return;
        }
        this.continueAfterLevelComplete();
      }
      return;
    }

    if (this.state === 'gameOver') {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.returnToMenu();
      }
      return;
    }

    if (this.state !== 'playing') {
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.submitTypedWord();
      return;
    }

    if (event.key === 'Backspace') {
      event.preventDefault();
      this.deleteLetter();
      return;
    }

    if (event.key.length !== 1) {
      return;
    }

    let character = event.key.toUpperCase();
    if (character === ';') {
      character = 'Ñ';
    }
    if ((ACTIVE_WORD.validLetters as readonly string[]).includes(character)) {
      event.preventDefault();
      this.addLetter(character);
    }
  }

  private addLetter(letter: string): void {
    if (this.typedLetters.length >= ACTIVE_WORD.maxLetters) {
      this.flashActiveError();
      return;
    }
    this.playSfx('tipea letra');
    this.typedLetters.push(letter);
    this.applyPrefix();
    this.updateActiveDisplay();
    if (this.isPowerRelaxed()) {
      this.playHandAnimation('singleRight', 'singleRight');
    } else if ((ACTIVE_WORD.leftHandKeys as readonly string[]).includes(letter)) {
      this.playHandAnimation('left', 'left');
    } else {
      this.playHandAnimation('right', 'right');
    }
  }

  private deleteLetter(): void {
    if (this.typedLetters.length === 0) {
      return;
    }
    this.playSfx('borra letra', 0.25);
    this.typedLetters.pop();
    this.applyPrefix();
    this.updateActiveDisplay();
    if (this.isPowerRelaxed()) {
      this.playHandAnimation('singleRight', 'singleRight');
    } else {
      this.playHandAnimation('right', 'right');
    }
  }

  private submitTypedWord(): void {
    const typed = this.typedLetters.join('');
    if (typed === '') {
      return;
    }
    this.playSfx('enter b', 0.75);
    if (this.isPowerRelaxed()) {
      this.playHandAnimation('singleEnter', 'singleRight');
    } else {
      this.playHandAnimation('enter', 'right');
    }

    const book = this.books.find((candidate) => candidate.word === typed);
    if (book) {
      this.useBook(book);
      this.clearActiveInput();
      return;
    }

    const match = this.words.find((word) => word.isAlive && word.word === typed);
    if (match) {
      this.handleCorrectWord(match);
    } else {
      this.handleWrongSubmission(typed);
    }
    this.clearActiveInput();
  }

  private clearActiveInput(): void {
    this.typedLetters = [];
    this.applyPrefix();
    this.updateActiveDisplay();
  }

  private applyPrefix(): void {
    const typed = this.typedLetters.join('');
    for (const word of this.words) {
      if (word.isAlive) {
        word.setMatched(typed);
      }
    }
    for (const book of this.books) {
      book.setMatched(typed.length > 0 && book.word.startsWith(typed));
    }
  }

  private updateActiveDisplay(): void {
    const count = Math.min(this.typedLetters.length, 13);
    this.activeKeys.clear();
    for (let index = 0; index < count; index += 1) {
      const centerX = TYPEWRITER_KEY_CENTER_X + (index - (count - 1) / 2) * TYPEWRITER_KEY_SPACING;
      const raised = index === count - 1;
      this.drawActiveKey(centerX, raised ? TYPEWRITER_KEY_RAISED_Y : TYPEWRITER_KEY_BASE_Y, raised);
    }

    for (const [index, letter] of this.activeLetters.entries()) {
      if (index >= count) {
        letter.setVisible(false);
        continue;
      }
      const centerX = TYPEWRITER_KEY_CENTER_X + (index - (count - 1) / 2) * TYPEWRITER_KEY_SPACING;
      const centerY = index === count - 1 ? TYPEWRITER_KEY_RAISED_Y : TYPEWRITER_KEY_BASE_Y;
      letter
        .setText(this.typedLetters[index] ?? '')
        .setPosition(centerX, centerY)
        .setColor(ACTIVE_LETTER_COLOR)
        .setVisible(true);
    }
  }

  private drawActiveKey(centerX: number, centerY: number, raised: boolean): void {
    const half = TYPEWRITER_KEY_SIZE / 2;
    const graphics = this.activeKeys;
    const top = raised ? 0x3f7d89 : 0x274c57;
    const bottom = raised ? 0x1a3f4a : 0x10262f;
    const border = raised ? COLORS.teal : COLORS.brass;

    // Shadow, glass body, gloss, and border for a modern typewriter keycap.
    graphics.fillStyle(0x000000, 0.34);
    graphics.fillRoundedRect(
      centerX - half + 1.5,
      centerY - half + 2.5,
      TYPEWRITER_KEY_SIZE,
      TYPEWRITER_KEY_SIZE,
      6,
    );
    graphics.fillGradientStyle(top, top, bottom, bottom, 1, 1, 1, 1);
    graphics.fillRoundedRect(
      centerX - half,
      centerY - half,
      TYPEWRITER_KEY_SIZE,
      TYPEWRITER_KEY_SIZE,
      6,
    );
    graphics.fillStyle(0xffffff, 0.14);
    graphics.fillRoundedRect(centerX - half + 3, centerY - half + 2, TYPEWRITER_KEY_SIZE - 6, 7, 3);
    graphics.lineStyle(raised ? 1.6 : 1.2, border, raised ? 0.9 : 0.48);
    graphics.strokeRoundedRect(
      centerX - half,
      centerY - half,
      TYPEWRITER_KEY_SIZE,
      TYPEWRITER_KEY_SIZE,
      6,
    );
    graphics.fillStyle(raised ? COLORS.brassBright : COLORS.brass, raised ? 0.65 : 0.25);
    graphics.fillRoundedRect(centerX - 7, centerY + half - 4, 14, 1.5, 0.75);
  }

  private flashActiveError(): void {
    for (const letter of this.activeLetters) {
      letter.setColor('#ff6b5a');
    }
    this.time.delayedCall(170, () => {
      for (const letter of this.activeLetters) {
        letter.setColor(ACTIVE_LETTER_COLOR);
      }
    });
  }

  private handleCorrectWord(word: FallingWord): void {
    if (!word.isAlive) {
      return;
    }
    const popupX = word.x;
    const popupY = word.y;
    const wasFrozen = word.isFrozen;
    const bookKind = word.definition.bookKind;
    if (wasFrozen) {
      this.playSfx('explota palabra congelada a', 0.5);
      playFrameEffect(this, {
        group: 'frostBurst',
        from: 1,
        to: 16,
        worldX: popupX,
        worldY: popupY,
        depth: 11,
      });
    }
    if (word.definition.isBonus && bookKind) {
      let pendingAccounted = this.canAddBonus();
      if (pendingAccounted) {
        this.pendingBonuses += 1;
      }
      const targetWorldX = pendingAccounted ? BOOK_FLY_TARGET_X : BONUS_CRASH_X;
      word.consumeInstant();
      new BonusFlight(this, {
        worldX: popupX,
        worldY: popupY,
        targetWorldX,
        targetWorldY: BOOK_FLY_TARGET_Y,
        shouldConvert: () => {
          if (pendingAccounted) {
            return true;
          }
          if (this.state !== 'gameOver' && this.canAddBonus()) {
            this.pendingBonuses += 1;
            pendingAccounted = true;
            return true;
          }
          return false;
        },
        onFinished: (converted) => {
          if (converted && pendingAccounted) {
            this.pendingBonuses = Math.max(0, this.pendingBonuses - 1);
            if (this.state !== 'gameOver') {
              this.addBook(bookKind);
            }
          }
        },
      });
    } else if (!word.complete()) {
      return;
    }

    this.words = this.words.filter((candidate) => candidate !== word);
    this.correctCount += 1;

    const streakState = this.streak.notifyCorrectWord();
    const gained =
      10 * word.word.length * (GAME_CONFIG.scorePerLetter + streakState.extraPoints) +
      GAME_CONFIG.extraScorePerWordPerLevel * this.level;
    this.score += gained;
    this.playSfx(streakState.sound);
    this.showStreakPopup(popupX, popupY, streakState);
    this.refreshHud();

    const required = wordsToLevelUp(this.level, this.rng);
    if (this.correctCount >= required) {
      this.levelUp();
    } else if (this.state === 'playing' && this.freezeActive && this.words.length === 0) {
      this.endFreeze();
    }
  }

  private handleWrongSubmission(typed: string): void {
    this.wrongSubmitCount += 1;
    this.playSfx('erra palabra b');
    const streakState = this.streak.notifyWrongSubmission();

    const candidates = this.words.filter((word) => word.isAlive && word.word.startsWith(typed));
    for (const candidate of candidates) {
      candidate.speedUpOnError(candidate.definition.errorSpeedFactor);
      this.showStreakPopup(candidate.x, candidate.y, streakState);
    }
  }

  private handleWordGround(word: FallingWord): void {
    const popupX = word.x;
    const popupY = word.y;
    this.words = this.words.filter((candidate) => candidate !== word);
    this.lostCount += 1;

    const streakState = this.streak.notifyWordHitGround();
    if (streakState.sound !== '') {
      this.playSfx(streakState.sound);
    }
    this.showStreakPopup(popupX, popupY, streakState);
    this.refreshHud();

    const limit = wordsToLose(this.level, this.rng);
    if (this.lostCount >= limit) {
      this.gameOver();
    }
  }

  private canAddBonus(): boolean {
    return canAddBook(this.books.length, this.pendingBonuses);
  }

  private addBook(kind: BookKind): void {
    const label = BOOK_LABELS[kind];
    const stackY = bookStackY(this.books.length);
    const book = new BookTag(this, kind, label, BOOK_FLY_TARGET_Y);
    this.books.push(book);
    book.dropTo(stackY, () => {
      this.playSfx('cae libro a biblioteca');
    });
    if (!this.bookHintDismissed) {
      this.powerBookShelf.showHint();
    }
    this.applyPrefix();
  }

  private useBook(book: BookTag): void {
    const index = this.books.indexOf(book);
    if (index < 0) {
      return;
    }
    this.books.splice(index, 1);
    if (!this.bookHintDismissed) {
      this.bookHintDismissed = true;
      this.powerBookShelf.hideHint();
    }
    const removedY = book.y;
    for (const other of this.books) {
      const nextY = bookYAfterRemoval(other.y, removedY);
      if (nextY !== other.y) {
        other.setWorldY(nextY);
      }
    }

    this.playSfx('destello libro antes de abrirse');
    book.playActivation(() => {
      if (this.state === 'playing') {
        this.activateMagic(book.kind);
      }
    });
  }

  private activateMagic(kind: BookKind): void {
    switch (kind) {
      case 'FIRE':
        this.activateFire();
        break;
      case 'ICE':
        this.activateIce();
        break;
      case 'SLOW':
        this.activateSlow();
        break;
      case 'WIND':
        this.activateWind();
        break;
    }
  }

  private activateFire(): void {
    this.playSfx('palabra se quema b');
    this.clearAllWords();
    this.applyPrefix();
    this.playSfx('activa power up fire b');
    if (this.state === 'playing' && this.freezeActive && this.words.length === 0) {
      this.endFreeze();
    }
  }

  private activateIce(): void {
    this.playSfx('activa power up ice b');
    if (this.freezeActive) {
      this.cancelFreezeTimers();
    }
    this.freezeActive = true;
    this.stopSpawnTimer();
    for (const word of this.words) {
      word.freeze();
    }
    const freeze = freezeWindow();
    this.freezeTimers.push(
      this.time.delayedCall(freeze.warningDelayMs, () => {
        this.playSfx('se acaba ice');
      }),
    );
    this.freezeTimers.push(this.time.delayedCall(freeze.endDelayMs, () => this.endFreeze()));
    this.updatePowerState();
  }

  private endFreeze(): void {
    if (!this.freezeActive) {
      return;
    }
    this.freezeActive = false;
    this.cancelFreezeTimers();
    for (const word of this.words) {
      word.unfreeze();
    }
    this.updatePowerState();
    if (this.state === 'playing') {
      this.scheduleNextSpawn();
    }
  }

  private activateSlow(): void {
    this.playSfx('activa power up slow b');
    this.slowUses += 1;
    for (const word of this.words) {
      word.slowdown();
    }
    const slow = slowWindow();
    this.slowTimers.push(
      this.time.delayedCall(slow.warningDelayMs, () => {
        this.playSfx('se acaba slow');
      }),
    );
    this.slowTimers.push(this.time.delayedCall(slow.endDelayMs, () => this.endSlowUse()));
    this.updatePowerState();
  }

  private endSlowUse(): void {
    if (this.slowUses <= 0) {
      return;
    }
    this.slowUses -= 1;
    for (const word of this.words) {
      word.speedUp();
    }
    this.updatePowerState();
  }

  private activateWind(): void {
    this.playSfx('activa power up wind b');
    playFrameEffect(this, {
      group: 'paperFly',
      from: 1,
      to: 25,
      worldX: 0,
      worldY: 28,
      depth: 7,
    });
    this.lostCount = 0;
    this.refreshHud();
  }

  private updatePowerState(): void {
    const relaxed = this.isPowerRelaxed();
    const slowCue = 'typing maniac musica ice_slow';
    if (relaxed) {
      if (this.state === 'playing') {
        this.requestMusic(slowCue, MUSIC_PRIORITY[slowCue]);
      }
    } else {
      this.releaseMusic(slowCue);
    }

    if (this.state === 'playing') {
      if (relaxed) {
        this.setCharacterState('relaxed');
        this.setIdleHand('singleRight');
      } else {
        this.setIdleHand('left');
        this.updateCharacterMood();
      }
    }
  }

  private cancelFreezeTimers(): void {
    for (const timer of this.freezeTimers) {
      timer.remove(false);
    }
    this.freezeTimers = [];
  }

  private cancelSlowTimers(): void {
    for (const timer of this.slowTimers) {
      timer.remove(false);
    }
    this.slowTimers = [];
  }

  private clearPowerEffects(): void {
    this.freezeActive = false;
    this.slowUses = 0;
    this.cancelFreezeTimers();
    this.cancelSlowTimers();
  }

  private stopSpawnTimer(): void {
    this.spawnTimer?.remove(false);
    this.spawnTimer = undefined;
  }

  private showStreakPopup(xWorld: number, yWorld: number, display: StreakDisplay): void {
    if (display.kind === 'none') {
      return;
    }

    let fill = '#00ffff';
    let stroke = '#004f66';
    let fontSize = '24px';
    if (display.kind === 'normal') {
      switch (display.name) {
        case 'GOOD':
          fill = '#00ffff';
          stroke = '#004f66';
          break;
        case 'GREAT':
          fill = '#96f23c';
          stroke = '#1e5c13';
          break;
        case 'PERFECT':
          fill = '#a479ff';
          stroke = '#3e1191';
          break;
        default:
          fill = '#ff3399';
          stroke = '#7a004f';
          break;
      }
    } else if (display.kind === 'inRow') {
      fill = '#00ffff';
      stroke = '#005f80';
      fontSize = '21px';
    } else if (display.kind === 'bad') {
      fill = '#fe2828';
      stroke = '#6b0b08';
    } else if (display.kind === 'miss') {
      fill = '#fe0098';
      stroke = '#66002a';
    }

    const popup = this.add
      .text(
        STAGE.holderX + xWorld,
        STAGE.holderY + yWorld - 6,
        display.label,
        hdTextStyle({
          fontFamily: 'Arial Black, Arial, Helvetica, sans-serif',
          fontSize,
          fontStyle: 'bold',
          color: fill,
          stroke,
          strokeThickness: 5,
        }),
      )
      .setOrigin(0.5)
      .setDepth(40)
      .setAlpha(0)
      .setScale(0.45);

    this.tweens.add({
      targets: popup,
      alpha: 1,
      scale: 1.05,
      duration: 130,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: popup,
          y: popup.y - 24,
          duration: 900,
          ease: 'Quad.easeOut',
        });
        this.tweens.add({
          targets: popup,
          alpha: 0,
          delay: 620,
          duration: 330,
          ease: 'Quad.easeIn',
          onComplete: () => popup.destroy(),
        });
      },
    });
  }

  private levelUp(): void {
    this.state = 'levelComplete';
    this.stopSpawnTimer();
    this.clearPowerEffects();
    this.clearAllWords();
    this.clearActiveInput();
    this.setCharacterState('celebrate');
    this.hideHands();
    this.clearMusicRequests();
    this.playSfx('pasa de nivel', 0.4);

    const goodTarget = Rules.wordsToLevelUp.valueWithoutDeviation(this.level);
    const badTarget = Rules.wordsToLose.valueWithoutDeviation(this.level);
    this.hud.setProgress(goodTarget, goodTarget, 0, badTarget);
    this.hud.stopBlinking();

    const summary = computeLevelSummary({
      correctCount: this.correctCount,
      wrongSubmitCount: this.wrongSubmitCount,
      lostCount: this.lostCount,
      level: this.level,
      wordLengthMean: Rules.wordLength.valueWithoutDeviation(this.level),
      wordsToLevelUp: Rules.wordsToLevelUp.valueWithDeviation(this.level, this.rng),
    });
    this.pendingLevelBonus = summary.total;
    this.showLevelCompleteOverlay(summary);
  }

  private clearAllWords(): void {
    for (const word of [...this.words]) {
      if (!word.isAlive) {
        continue;
      }
      const frozen = word.isFrozen;
      const { x, y } = word;
      playFrameEffect(this, {
        group: 'fireBurst',
        from: 1,
        to: 25,
        worldX: x,
        worldY: y,
        depth: 15,
      });
      if (frozen) {
        playFrameEffect(this, {
          group: 'thawEffect',
          from: 1,
          to: 33,
          worldX: x,
          worldY: y,
          depth: 16,
        });
      }
      word.remove(true);
    }
    this.words = [];
  }

  private showLevelCompleteOverlay(summary: LevelSummary): void {
    this.levelCompleteReady = false;
    this.levelCompleteOverlay = new LevelCompleteOverlay(this, summary, {
      onReady: () => {
        this.levelCompleteReady = true;
      },
      onTick: () => this.playSfx('suma puntos a', 0.4),
      onFace: (happy) => this.playSfx(happy ? 'carita feliz' : 'carita triste b', 0.4),
    });
  }

  private continueAfterLevelComplete(): void {
    if (this.state !== 'levelComplete') {
      return;
    }
    this.levelCompleteOverlay?.destroy();
    this.levelCompleteOverlay = undefined;
    this.levelCompleteReady = false;

    this.score += this.pendingLevelBonus;
    this.pendingLevelBonus = 0;
    this.level += 1;
    this.correctCount = 0;
    this.wrongSubmitCount = 0;
    this.lostCount = 0;
    this.wordsGeneratedThisLevel = 0;
    // Original next-level transition: level label wiggles, score counts up
    // over 10 frames, and paper towers/percent badges retract over 800ms.
    this.hud.announceLevel(this.level);
    this.hud.animateScoreTo(this.score, 334);
    this.hud.resetProgressAnimated(800);
    this.playSfx('baja fila libros', 0.3);
    this.setCharacterState('normal');
    this.setIdleHand('left');

    this.state = 'playing';
    const track = this.musicForLevel(this.level);
    this.clearMusicRequests();
    this.requestMusic(track, MUSIC_PRIORITY[track as keyof typeof MUSIC_PRIORITY] ?? 1);
    this.scheduleNextSpawn();
  }

  private musicForLevel(level: number): string {
    const cycle = level % 7;
    if (cycle < 3) {
      return 'typing maniac musica';
    }
    if (cycle < 5) {
      return 'typing maniac musica nivel 2';
    }
    return 'typing maniac musica nivel 3';
  }

  private gameOver(): void {
    this.state = 'gameOver';
    this.stopSpawnTimer();
    this.clearPowerEffects();
    this.clearAllWords();
    this.clearActiveInput();
    const lossDelayMs = this.playGameOverCharacterAnimation();
    this.hideHands();

    const goodTarget = Rules.wordsToLevelUp.valueWithoutDeviation(this.level);
    const badTarget = Rules.wordsToLose.valueWithoutDeviation(this.level);
    this.hud.setProgress(this.correctCount, goodTarget, badTarget, badTarget);
    this.hud.stopBlinking();

    this.clearMusicRequests();
    this.requestMusic('musica perdes', MUSIC_PRIORITY['musica perdes']);
    this.playSfx('cae cartel perdes');

    const previousRecords = loadGameRecords();
    const updated = updateGameRecords(previousRecords, this.score, this.level);
    if (updated.isNewBestScore || updated.isNewBestLevel) {
      saveGameRecords(updated.records);
    }

    this.gameOverOverlay?.destroy();
    this.gameOverOverlay = new GameOverOverlay(
      this,
      this.texts,
      this.level,
      this.score,
      updated.isNewBestScore,
      lossDelayMs,
    );
  }

  /**
   * Plays one of the original two loss animations (`pierde` bend-down or
   * `pierde2` paper-throw) and returns its duration so the game-over panel
   * drops in after the character animation has been seen.
   */
  private playGameOverCharacterAnimation(): number {
    const variant = this.rng.nextIntRange(0, 1);
    if (variant === 0) {
      this.playCharacterFrameSequence([
        {
          group: 'characterLoseBend',
          from: 20,
          to: 50,
          onStart: () => this.playSfx('perdes animacion1 el tipo se agacha'),
        },
      ]);
      return (50 - 20) * ANIMATION_FRAME_MS;
    }
    this.playCharacterFrameSequence([
      { group: 'characterLoseThrow', from: 272, to: 296 },
      {
        group: 'characterLoseThrowPapers',
        from: 297,
        to: 322,
        onStart: () => this.playSfx('perdes animacion2 el tipo tira papeles'),
      },
    ]);
    return (296 - 272 + (322 - 297)) * ANIMATION_FRAME_MS;
  }

  private playCharacterFrameSequence(steps: readonly CharacterFrameStep[]): void {
    this.characterTimer?.remove(false);
    this.characterTimer = undefined;
    let stepIndex = 0;

    const runStep = (): void => {
      if (!this.character.active) {
        return;
      }
      const step = steps[stepIndex];
      if (!step) {
        return;
      }
      step.onStart?.();
      let frame = step.from;
      this.setCharacterFrame(step.group, frame);
      if (step.to <= step.from) {
        stepIndex += 1;
        runStep();
        return;
      }
      const ticks = step.to - step.from;
      this.characterTimer = this.time.addEvent({
        delay: ANIMATION_FRAME_MS,
        repeat: ticks - 1,
        callback: () => {
          if (!this.character.active) {
            return;
          }
          frame += 1;
          this.setCharacterFrame(step.group, frame);
          if (frame >= step.to) {
            stepIndex += 1;
            if (stepIndex < steps.length) {
              runStep();
            }
          }
        },
      });
    };
    runStep();
  }

  private returnToMenu(): void {
    this.clearMusicRequests();
    this.scene.start('MenuScene');
  }

  private handleBadAlarmChange(active: boolean): void {
    const cue = 'typing maniac musica estas por perder';
    if (active) {
      if (this.state === 'playing') {
        this.requestMusic(cue, MUSIC_PRIORITY[cue]);
      }
    } else {
      this.releaseMusic(cue);
    }
  }

  private requestMusic(cue: string, priority: number): void {
    this.musicRequests.set(cue, priority);
    this.refreshMusic();
  }

  private releaseMusic(cue: string): void {
    if (this.musicRequests.delete(cue)) {
      this.refreshMusic();
    }
  }

  private clearMusicRequests(): void {
    this.musicRequests.clear();
    this.refreshMusic();
  }

  private refreshMusic(): void {
    let bestCue: string | null = null;
    let bestPriority = -1;
    for (const [cue, priority] of this.musicRequests) {
      if (priority > bestPriority) {
        bestCue = cue;
        bestPriority = priority;
      }
    }
    const activeCue = isMusicEnabled() ? bestCue : null;
    if (activeCue === this.currentMusicCue) {
      return;
    }

    this.stopMusicInternal();
    this.currentMusicCue = activeCue;
    if (activeCue === null) {
      return;
    }
    const key = originalSoundKey(activeCue);
    if (!this.cache.audio.exists(key)) {
      return;
    }
    this.music = this.sound.add(key, { loop: true, volume: 0.2 });
    this.music.play();
  }

  private stopMusicInternal(): void {
    if (this.music) {
      this.music.stop();
      this.music.destroy();
      this.music = undefined;
    }
  }

  private playSfx(cue: string, volume = 1): void {
    if (!isEffectsEnabled()) {
      return;
    }
    const key = originalSoundKey(cue);
    if (!this.cache.audio.exists(key)) {
      return;
    }
    this.sound.play(key, { volume });
  }
}
