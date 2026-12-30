import Phaser from 'phaser';

import type { OriginalTexts } from '../assets/data';
import {
  modernAssetKey,
  ORIGINAL_SPRITE_DISPLAY_SCALE,
  ORIGINAL_SPRITE_FRAMES,
  originalSpriteTexture,
} from '../assets/manifest';
import { needsGameAssetLoad, preloadGameAssets } from '../assets/phaserLoader';
import { GameAudio, MUSIC_PRIORITY, musicCueForLevel } from '../audio/GameAudio';
import { ACTIVE_WORD, STAGE, WORLD } from '../config/constants';
import { maxWordsOnScreen, Rules, wordsToLevelUp, wordsToLose } from '../config/levelRules';
import type { WordDictionary } from '../core/dictionary';
import { isReducedMotion } from '../core/displaySettings';
import { loadGameRecords, saveGameRecords, updateGameRecords } from '../core/records';
import { ParkMillerRng } from '../core/rng';
import { loadGameStats, saveGameStats, updateGameStats } from '../core/stats';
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
import { computeWordScore } from '../scoring/wordScore';
import { CharacterView } from '../ui/CharacterView';
import { createStageChrome } from '../ui/chrome';
import { GameLoadingOverlay } from '../ui/GameLoadingOverlay';
import { GameOverOverlay } from '../ui/GameOverOverlay';
import { HelpOverlay } from '../ui/HelpOverlay';
import { OriginalHud } from '../ui/Hud';
import { LevelCompleteOverlay } from '../ui/LevelCompleteOverlay';
import { PauseOverlay } from '../ui/PauseOverlay';
import { PowerBookShelf } from '../ui/PowerBookShelf';
import { SettingsPanel } from '../ui/SettingsPanel';
import { configureStageCamera } from '../ui/stage';
import { publishGameStatus } from '../ui/status';
import { CSS, FONTS, hdTextStyle } from '../ui/theme';
import { chooseWordKind } from '../words/weightedPicker';
import { BOOK_LABELS, type BookKind, WORD_TYPES } from '../words/wordTypes';
import { REGISTRY_DICTIONARY, REGISTRY_TEXTS } from './BootScene';

type GameState = 'countdown' | 'playing' | 'paused' | 'levelComplete' | 'gameOver';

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
  private runWordsTyped = 0;
  private runWrongSubmits = 0;
  private runBestStreak = 0;

  private streak = new StreakModel();

  private books: BookTag[] = [];
  private pendingBonuses = 0;
  private freezeActive = false;
  private freezeTimers: Phaser.Time.TimerEvent[] = [];
  private slowUses = 0;
  private slowTimers: Phaser.Time.TimerEvent[] = [];

  private spawnTimer?: Phaser.Time.TimerEvent;
  private countdownTimers: Phaser.Time.TimerEvent[] = [];
  private audio!: GameAudio;
  private characterView!: CharacterView;
  private hud!: OriginalHud;
  private countdownText?: Phaser.GameObjects.Text;

  private gameOverOverlay?: GameOverOverlay;
  private levelCompleteOverlay?: LevelCompleteOverlay;
  private levelCompleteReady = false;
  private powerBookShelf!: PowerBookShelf;
  private bookHintDismissed = false;
  private pausedOverlay?: PauseOverlay;
  private resumeState: 'playing' | 'countdown' | null = null;
  private settingsPanel?: SettingsPanel;
  private helpOverlay?: HelpOverlay;
  private activeOverlay?: 'settings' | 'help';
  private debugFast = false;
  private loadingOverlay?: GameLoadingOverlay;
  private keyHandler?: (event: KeyboardEvent) => void;
  private onWindowBlur?: () => void;
  private onVisibilityChange?: () => void;

  constructor() {
    super('GameScene');
  }

  preload(): void {
    if (needsGameAssetLoad(this)) {
      configureStageCamera(this);
      this.cameras.main.setBackgroundColor('#071014');
      publishGameStatus({ phase: 'loading' });
      this.loadingOverlay = new GameLoadingOverlay(this);
      const overlay = this.loadingOverlay;
      this.load.on('progress', (value: number) => overlay.setProgress(value));
    }
    preloadGameAssets(this);
  }

  create(): void {
    this.loadingOverlay?.destroy();
    this.loadingOverlay = undefined;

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
    this.runWordsTyped = 0;
    this.runWrongSubmits = 0;
    this.runBestStreak = 0;
    this.streak = new StreakModel();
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
    this.settingsPanel = undefined;
    this.helpOverlay = undefined;
    this.activeOverlay = undefined;
    this.resumeState = null;
    this.time.paused = false;
    this.tweens.resumeAll();
    this.debugFast = this.readDebugFlag('debugFast');
    this.rng = new ParkMillerRng(this.readSeed());

    configureStageCamera(this);
    this.cameras.main.setBackgroundColor('#071014');
    this.audio = new GameAudio(this);
    this.createWorld();
    this.powerBookShelf = new PowerBookShelf(this);
    this.hud = new OriginalHud(this, this.texts, {
      onBadAlarmChange: (active) => this.handleBadAlarmChange(active),
    });
    createStageChrome(this, {
      showAbort: true,
      showPause: true,
      onAbort: () => this.returnToMenu(),
      onPause: () => this.pauseGame(false),
      onMusicToggle: () => this.audio.refreshMusic(),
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
      overlay: this.activeOverlay,
      level: this.level,
      score: this.score,
      streak: this.streak.streak,
      streakState,
      books: this.books.length,
      activeWords: this.words.length,
      activeWordList: this.words.filter((word) => word.isAlive).map((word) => word.word),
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

  private readDebugFlag(name: string): boolean {
    if (!(import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEBUG_HOOKS === 'true')) {
      return false;
    }
    return new URLSearchParams(window.location.search).get(name) === '1';
  }

  private createWorld(): void {
    this.add
      .image(0, 0, modernAssetKey('modern.gameBackground'))
      .setOrigin(0, 0)
      .setDisplaySize(STAGE.width, STAGE.height)
      .setDepth(0);

    const desk = ORIGINAL_SPRITE_FRAMES['world.desk'];
    const deskTexture = originalSpriteTexture('world.desk');
    this.add
      .image(
        STAGE.holderX + WORLD.deskX + desk.offsetX,
        STAGE.holderY + WORLD.deskY + desk.offsetY,
        deskTexture.key,
        deskTexture.frame,
      )
      .setOrigin(0, 0)
      .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)
      .setDepth(1);

    const typewriter = ORIGINAL_SPRITE_FRAMES['world.typewriter'];
    const typewriterTexture = originalSpriteTexture('world.typewriter');
    this.add
      .image(
        STAGE.holderX + WORLD.typewriterX + typewriter.offsetX,
        STAGE.holderY + WORLD.typewriterY + typewriter.offsetY,
        typewriterTexture.key,
        typewriterTexture.frame,
      )
      .setOrigin(0, 0)
      .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)
      .setDepth(1);

    this.characterView = new CharacterView(this);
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
    this.pauseGame(true);
  }

  private pauseGame(autoPaused: boolean): void {
    if (this.state !== 'playing' && this.state !== 'countdown') {
      return;
    }
    this.resumeState = this.state;
    this.state = 'paused';
    this.time.paused = true;
    this.tweens.pauseAll();
    this.sound.pauseAll();
    this.pausedOverlay?.destroy();
    this.pausedOverlay = new PauseOverlay(this, {
      autoPaused,
      onResume: () => this.resumeFromPause(),
      onRestart: () => this.restartGame(),
      onQuit: () => this.returnToMenu(),
      onSettings: () => this.openPauseSettings(),
      onHelp: () => this.openPauseHelp(),
    });
    this.publishStatus();
  }

  private resumeFromPause(): void {
    if (this.state !== 'paused' || !this.resumeState) {
      return;
    }
    this.closeSettingsPanels();
    this.closeHelpOverlays();
    this.activeOverlay = undefined;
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

  private restartGame(): void {
    this.closeSettingsPanels();
    this.closeHelpOverlays();
    this.scene.restart();
  }

  private openPauseSettings(): void {
    if (this.state !== 'paused' || !this.pausedOverlay || this.activeOverlay) {
      return;
    }
    this.settingsPanel = new SettingsPanel(this, {
      onChange: () => this.applySettingsChange(),
      onClose: () => {
        this.settingsPanel = undefined;
        this.activeOverlay = undefined;
        this.publishStatus();
      },
    });
    this.activeOverlay = 'settings';
    this.publishStatus();
  }

  private openPauseHelp(): void {
    if (this.state !== 'paused' || !this.pausedOverlay || this.activeOverlay) {
      return;
    }
    this.helpOverlay = new HelpOverlay(this, {
      onClose: () => {
        this.helpOverlay = undefined;
        this.activeOverlay = undefined;
        this.publishStatus();
      },
    });
    this.activeOverlay = 'help';
    this.publishStatus();
  }

  private applySettingsChange(): void {
    this.audio.refreshMusic();
    this.hud.refreshTheme();
    for (const book of this.books) {
      book.refreshTheme();
    }
    for (const word of this.words) {
      word.refreshTheme();
    }
  }

  private closeSettingsPanels(): void {
    this.settingsPanel?.destroy();
    this.settingsPanel = undefined;
  }

  private closeHelpOverlays(): void {
    this.helpOverlay?.destroy();
    this.helpOverlay = undefined;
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
    this.closeSettingsPanels();
    this.closeHelpOverlays();
    this.activeOverlay = undefined;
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
    this.characterView?.destroy();
    this.clearPowerEffects();
    this.books = [];
    this.pendingBonuses = 0;
    this.levelCompleteOverlay?.destroy();
    this.levelCompleteOverlay = undefined;
    this.levelCompleteReady = false;
    this.gameOverOverlay?.destroy();
    this.gameOverOverlay = undefined;
    this.audio?.destroy();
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

    this.audio.playSfx('a3 2 1 start typing', 0.6);
    const stepMs = this.debugFast ? 80 : 700;
    const totalMs = this.debugFast ? 480 : 3100;
    const steps = [
      '3',
      '2',
      '1',
      `${this.texts.game.CuentaRegresiva.texto1} ${this.texts.game.CuentaRegresiva.texto2}`,
    ];
    steps.forEach((label, index) => {
      this.countdownTimers.push(
        this.time.delayedCall(index * stepMs, () => {
          if (this.countdownText) {
            this.countdownText.setText(label);
          }
        }),
      );
    });
    this.countdownTimers.push(
      this.time.delayedCall(totalMs, () => {
        this.countdownText?.destroy();
        this.countdownText = undefined;
        this.beginPlaying();
      }),
    );
  }

  private beginPlaying(): void {
    this.state = 'playing';
    this.audio.clearRequests();
    this.audio.requestMusic('typing maniac musica', MUSIC_PRIORITY['typing maniac musica']);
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
    const rawDelay = Rules.spawnInterval.valueWithDeviation(this.level, this.rng);
    const delay = this.debugFast ? Math.min(rawDelay, 900) : rawDelay;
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

    const rawDuration = Rules.descentTime.valueWithDeviation(this.level, this.rng);
    const durationSeconds = this.debugFast ? Math.min(rawDuration, 3) : rawDuration;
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
      this.characterView.updateMood(true, false);
      return;
    }
    const close = this.words.some((word) => word.isAlive && word.isAtRedLine);
    this.characterView.updateMood(false, close);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.activeOverlay) {
      return;
    }

    if (this.state === 'paused') {
      if (event.key === '?' || event.key === 'F1') {
        event.preventDefault();
        this.openPauseHelp();
        return;
      }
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
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        this.restartGame();
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.returnToMenu();
      }
      return;
    }

    if (this.state === 'countdown') {
      if (!(event.ctrlKey || event.metaKey || event.altKey) && event.key === 'Escape') {
        event.preventDefault();
        this.pauseGame(false);
      }
      return;
    }

    if (this.state !== 'playing') {
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    // Escape pauses; letter keys must stay reserved for typing words.
    if (event.key === 'Escape') {
      event.preventDefault();
      this.pauseGame(false);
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
      this.characterView.flashActiveError();
      return;
    }
    this.audio.playSfx('tipea letra');
    this.typedLetters.push(letter);
    this.applyPrefix();
    this.characterView.updateActiveDisplay(this.typedLetters);
    if (this.isPowerRelaxed()) {
      this.characterView.playHandAnimation('singleRight', 'singleRight');
    } else if ((ACTIVE_WORD.leftHandKeys as readonly string[]).includes(letter)) {
      this.characterView.playHandAnimation('left', 'left');
    } else {
      this.characterView.playHandAnimation('right', 'right');
    }
  }

  private deleteLetter(): void {
    if (this.typedLetters.length === 0) {
      return;
    }
    this.audio.playSfx('borra letra', 0.25);
    this.typedLetters.pop();
    this.applyPrefix();
    this.characterView.updateActiveDisplay(this.typedLetters);
    if (this.isPowerRelaxed()) {
      this.characterView.playHandAnimation('singleRight', 'singleRight');
    } else {
      this.characterView.playHandAnimation('right', 'right');
    }
  }

  private submitTypedWord(): void {
    const typed = this.typedLetters.join('');
    if (typed === '') {
      return;
    }
    this.audio.playSfx('enter b', 0.75);
    if (this.isPowerRelaxed()) {
      this.characterView.playHandAnimation('singleEnter', 'singleRight');
    } else {
      this.characterView.playHandAnimation('enter', 'right');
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
    this.characterView.updateActiveDisplay(this.typedLetters);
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

  private handleCorrectWord(word: FallingWord): void {
    if (!word.isAlive) {
      return;
    }
    const popupX = word.x;
    const popupY = word.y;
    const wasFrozen = word.isFrozen;
    const bookKind = word.definition.bookKind;
    if (wasFrozen) {
      this.audio.playSfx('explota palabra congelada a', 0.5);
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
    this.runWordsTyped += 1;

    const streakState = this.streak.notifyCorrectWord();
    this.runBestStreak = Math.max(this.runBestStreak, this.streak.streak);
    const gained = computeWordScore(this.level, word.word.length, streakState.extraPoints);
    this.score += gained;
    this.audio.playSfx(streakState.sound);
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
    this.runWrongSubmits += 1;
    this.audio.playSfx('erra palabra b');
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
      this.audio.playSfx(streakState.sound);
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
      this.audio.playSfx('cae libro a biblioteca');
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

    this.audio.playSfx('destello libro antes de abrirse');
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
    this.audio.playSfx('palabra se quema b');
    this.clearAllWords();
    this.applyPrefix();
    this.audio.playSfx('activa power up fire b');
    if (this.state === 'playing' && this.freezeActive && this.words.length === 0) {
      this.endFreeze();
    }
  }

  private activateIce(): void {
    this.audio.playSfx('activa power up ice b');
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
        this.audio.playSfx('se acaba ice');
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
    this.audio.playSfx('activa power up slow b');
    this.slowUses += 1;
    for (const word of this.words) {
      word.slowdown();
    }
    const slow = slowWindow();
    this.slowTimers.push(
      this.time.delayedCall(slow.warningDelayMs, () => {
        this.audio.playSfx('se acaba slow');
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
    this.audio.playSfx('activa power up wind b');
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
        this.audio.requestMusic(slowCue, MUSIC_PRIORITY[slowCue]);
      }
    } else {
      this.audio.releaseMusic(slowCue);
    }

    if (this.state === 'playing') {
      if (relaxed) {
        this.characterView.setState('relaxed');
        this.characterView.setIdleHand('singleRight');
      } else {
        this.characterView.setIdleHand('left');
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
    this.characterView.setState('celebrate');
    this.characterView.hideHands();
    this.audio.clearRequests();
    this.audio.playSfx('pasa de nivel', 0.4);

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
      onTick: () => this.audio.playSfx('suma puntos a', 0.4),
      onFace: (happy) => this.audio.playSfx(happy ? 'carita feliz' : 'carita triste b', 0.4),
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
    this.audio.playSfx('baja fila libros', 0.3);
    this.characterView.setState('normal');
    this.characterView.setIdleHand('left');

    this.state = 'playing';
    const track = musicCueForLevel(this.level);
    this.audio.clearRequests();
    this.audio.requestMusic(track, MUSIC_PRIORITY[track as keyof typeof MUSIC_PRIORITY] ?? 1);
    this.scheduleNextSpawn();
  }

  private gameOver(): void {
    this.state = 'gameOver';
    this.stopSpawnTimer();
    this.clearPowerEffects();
    this.clearAllWords();
    this.clearActiveInput();
    const lossDelayMs = isReducedMotion()
      ? 0
      : this.characterView.playLossAnimation(this.rng.nextIntRange(0, 1), (cue) =>
          this.audio.playSfx(cue),
        );
    this.characterView.hideHands();

    const goodTarget = Rules.wordsToLevelUp.valueWithoutDeviation(this.level);
    const badTarget = Rules.wordsToLose.valueWithoutDeviation(this.level);
    this.hud.setProgress(this.correctCount, goodTarget, badTarget, badTarget);
    this.hud.stopBlinking();

    this.audio.clearRequests();
    this.audio.requestMusic('musica perdes', MUSIC_PRIORITY['musica perdes']);
    this.audio.playSfx('cae cartel perdes');

    const previousRecords = loadGameRecords();
    const updated = updateGameRecords(previousRecords, this.score, this.level);
    if (updated.isNewBestScore || updated.isNewBestLevel) {
      saveGameRecords(updated.records);
    }

    const accuracy =
      this.runWordsTyped + this.runWrongSubmits > 0
        ? Math.round((this.runWordsTyped / (this.runWordsTyped + this.runWrongSubmits)) * 100)
        : 0;
    const previousStats = loadGameStats();
    const updatedStats = updateGameStats(previousStats, {
      score: this.score,
      wordsTyped: this.runWordsTyped,
      bestStreak: this.runBestStreak,
      accuracy,
    });
    saveGameStats(updatedStats);
    const scoreDelta =
      previousRecords.bestScore > 0 && this.score > previousRecords.bestScore
        ? this.score - previousRecords.bestScore
        : 0;

    this.gameOverOverlay?.destroy();
    this.gameOverOverlay = new GameOverOverlay(
      this,
      this.texts,
      this.level,
      this.score,
      updated.isNewBestScore,
      lossDelayMs,
      {
        scoreDelta,
        wordsTyped: this.runWordsTyped,
        bestStreak: this.runBestStreak,
        accuracy,
      },
    );
  }

  private returnToMenu(): void {
    this.audio.clearRequests();
    this.scene.start('MenuScene');
  }

  private handleBadAlarmChange(active: boolean): void {
    const cue = 'typing maniac musica estas por perder';
    if (active) {
      if (this.state === 'playing') {
        this.audio.requestMusic(cue, MUSIC_PRIORITY[cue]);
      }
    } else {
      this.audio.releaseMusic(cue);
    }
  }
}
