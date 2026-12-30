/**
 * Publishes a small accessible status mirror to the DOM (`#game-status`).
 * Used for screen readers and reliable end-to-end assertions without exposing
 * internal game objects.
 */

export type GamePhase =
  'loading' | 'menu' | 'countdown' | 'playing' | 'paused' | 'levelComplete' | 'gameOver';

export type GameOverlay = 'settings' | 'help';

export interface GameStatusSnapshot {
  readonly phase: GamePhase;
  readonly overlay?: GameOverlay;
  readonly level?: number;
  readonly score?: number;
  readonly streak?: number;
  readonly streakState?: string;
  readonly books?: number;
  readonly activeWords?: number;
  readonly activeWordList?: readonly string[];
  readonly frozen?: boolean;
  readonly slowed?: boolean;
  readonly levelCompleteReady?: boolean;
}

function setData(element: HTMLElement, key: string, value: string | undefined): void {
  if (value === undefined || value === '') {
    delete element.dataset[key];
  } else {
    element.dataset[key] = value;
  }
}

export function publishGameStatus(snapshot: GameStatusSnapshot): void {
  if (typeof document === 'undefined') {
    return;
  }
  const element = document.getElementById('game-status');
  if (!element) {
    return;
  }

  setData(element, 'phase', snapshot.phase);
  setData(element, 'overlay', snapshot.overlay);
  setData(element, 'level', snapshot.level === undefined ? undefined : String(snapshot.level));
  setData(element, 'score', snapshot.score === undefined ? undefined : String(snapshot.score));
  setData(element, 'streak', snapshot.streak === undefined ? undefined : String(snapshot.streak));
  setData(element, 'streakState', snapshot.streakState);
  setData(element, 'books', snapshot.books === undefined ? undefined : String(snapshot.books));
  setData(
    element,
    'activeWords',
    snapshot.activeWords === undefined ? undefined : String(snapshot.activeWords),
  );
  setData(
    element,
    'activeWordList',
    snapshot.activeWordList && snapshot.activeWordList.length > 0
      ? snapshot.activeWordList.join(' ')
      : undefined,
  );
  setData(element, 'frozen', snapshot.frozen === undefined ? undefined : String(snapshot.frozen));
  setData(element, 'slowed', snapshot.slowed === undefined ? undefined : String(snapshot.slowed));
  setData(
    element,
    'levelCompleteReady',
    snapshot.levelCompleteReady === undefined ? undefined : String(snapshot.levelCompleteReady),
  );

  const parts: string[] = [];
  if (snapshot.phase === 'paused') {
    parts.push('Paused');
  }
  if (snapshot.overlay === 'settings') {
    parts.push('Settings open');
  } else if (snapshot.overlay === 'help') {
    parts.push('How to Play open');
  }
  if (
    snapshot.phase === 'playing' ||
    snapshot.phase === 'levelComplete' ||
    snapshot.phase === 'gameOver'
  ) {
    if (snapshot.level !== undefined) parts.push(`Level ${snapshot.level}`);
    if (snapshot.score !== undefined) parts.push(`Score ${snapshot.score}`);
    if (snapshot.streakState) parts.push(snapshot.streakState);
    if (snapshot.books !== undefined) parts.push(`${snapshot.books} books`);
    if (snapshot.phase === 'levelComplete' && snapshot.levelCompleteReady) {
      parts.push('Press Enter to continue');
    }
  }
  element.textContent = parts.join(', ');
}
