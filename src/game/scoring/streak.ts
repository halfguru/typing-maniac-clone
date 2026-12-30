/**
 * Original streak/accuracy-state model (`ModeloEstadoAcertado` + `EstadoAcertado`).
 * See docs/ORIGINAL_SPEC.md §9.
 */

import { GAME_CONFIG, IN_A_ROW_VALUES } from '../config/constants';

export type StreakStateName =
  | 'GOOD'
  | 'GREAT'
  | 'PERFECT'
  | 'FANTASTIC'
  | 'FANTASTIC2'
  | 'FANTASTIC3'
  | 'FANTASTIC4'
  | 'FANTASTIC5'
  | 'FANTASTIC6'
  | 'FANTASTIC7'
  | 'FANTASTIC8'
  | 'FANTASTIC9';

interface StreakStateDefinition {
  readonly name: StreakStateName;
  readonly label: string;
  readonly sound: string;
  /** Inclusive max `actual` count before moving to the next state. */
  readonly max: number;
}

const STREAK_STATES: readonly StreakStateDefinition[] = [
  { name: 'GOOD', label: 'GOOD', sound: 'acierta palabra b', max: 8 },
  { name: 'GREAT', label: 'GREAT', sound: 'acierta palabra b great', max: 8 },
  { name: 'PERFECT', label: 'PERFECT', sound: 'acierta palabra b perfect', max: 8 },
  { name: 'FANTASTIC', label: 'FANTASTIC', sound: 'acierta palabra b fantastic', max: 10 },
  { name: 'FANTASTIC2', label: 'FANTASTIC', sound: 'acierta palabra b fantastic', max: 10 },
  { name: 'FANTASTIC3', label: 'FANTASTIC', sound: 'acierta palabra b fantastic', max: 10 },
  { name: 'FANTASTIC4', label: 'FANTASTIC', sound: 'acierta palabra b fantastic', max: 10 },
  { name: 'FANTASTIC5', label: 'FANTASTIC', sound: 'acierta palabra b fantastic', max: 10 },
  { name: 'FANTASTIC6', label: 'FANTASTIC', sound: 'acierta palabra b fantastic', max: 10 },
  { name: 'FANTASTIC7', label: 'FANTASTIC', sound: 'acierta palabra b fantastic', max: 10 },
  { name: 'FANTASTIC8', label: 'FANTASTIC', sound: 'acierta palabra b fantastic', max: 10 },
  { name: 'FANTASTIC9', label: 'FANTASTIC', sound: 'acierta palabra b fantastic', max: 5000 },
];

export type StreakDisplay =
  | { readonly kind: 'none'; readonly label: ''; readonly sound: ''; readonly extraPoints: 0 }
  | {
      readonly kind: 'normal';
      readonly name: StreakStateName;
      readonly label: string;
      readonly sound: string;
      readonly extraPoints: number;
    }
  | {
      readonly kind: 'inRow';
      readonly count: number;
      readonly label: string;
      readonly sound: string;
      readonly extraPoints: number;
    }
  | { readonly kind: 'bad'; readonly label: 'BAD!'; readonly sound: ''; readonly extraPoints: 0 }
  | {
      readonly kind: 'miss';
      readonly label: 'MISS';
      readonly sound: 'sonido miss';
      readonly extraPoints: 0;
    };

const IN_ROW_SET = new Set<number>(IN_A_ROW_VALUES);

export class StreakModel {
  private consecutive = 0;
  private normalIndex: number | null = null;
  private stateStep = 0;
  private currentDisplay: StreakDisplay = {
    kind: 'none',
    label: '',
    sound: '',
    extraPoints: 0,
  };

  get streak(): number {
    return this.consecutive;
  }

  get current(): StreakDisplay {
    return this.currentDisplay;
  }

  /** Extra points per letter from the current normal (non-IN-A-ROW) state. */
  get extraPointsPerLetter(): number {
    if (this.normalIndex === null) {
      return 0;
    }
    return this.normalIndex * GAME_CONFIG.extraScorePerLetterInStreak;
  }

  /** Mirrors `NotificarPlabraBien`: increments streak, updates state, returns display state. */
  notifyCorrectWord(): StreakDisplay {
    this.consecutive += 1;
    this.advanceNormalState();

    if (IN_ROW_SET.has(this.consecutive)) {
      const extraPoints = this.extraPointsPerLetter;
      this.currentDisplay = {
        kind: 'inRow',
        count: this.consecutive,
        label: `${this.consecutive} IN A ROW`,
        sound: 'in a row c',
        extraPoints,
      };
    } else {
      const state = STREAK_STATES[this.normalIndex ?? 0] ?? STREAK_STATES[0]!;
      this.currentDisplay = {
        kind: 'normal',
        name: state.name,
        label: state.label,
        sound: state.sound,
        extraPoints: this.extraPointsPerLetter,
      };
    }
    return this.currentDisplay;
  }

  /** Mirrors `NotificarPalabraErrada`: resets streak and shows BAD. */
  notifyWrongSubmission(): StreakDisplay {
    this.resetStreak();
    this.currentDisplay = { kind: 'bad', label: 'BAD!', sound: '', extraPoints: 0 };
    return this.currentDisplay;
  }

  /** Mirrors `NotificarPalabraAlSuelo`: resets streak and shows MISS. */
  notifyWordHitGround(): StreakDisplay {
    this.resetStreak();
    this.currentDisplay = { kind: 'miss', label: 'MISS', sound: 'sonido miss', extraPoints: 0 };
    return this.currentDisplay;
  }

  private resetStreak(): void {
    this.consecutive = 0;
    this.normalIndex = null;
    this.stateStep = 0;
  }

  private advanceNormalState(): void {
    if (this.normalIndex === null) {
      // GOOD state is initialized to 0 then incremented to 1.
      this.normalIndex = 0;
      this.stateStep = 1;
      return;
    }

    this.stateStep += 1;
    const currentState = STREAK_STATES[this.normalIndex] ?? STREAK_STATES[0]!;
    if (this.stateStep > currentState.max) {
      if (this.normalIndex < STREAK_STATES.length - 1) {
        this.normalIndex += 1;
        this.stateStep = 0;
      } else {
        this.stateStep = currentState.max;
      }
    }
  }
}
