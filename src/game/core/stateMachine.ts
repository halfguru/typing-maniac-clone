/**
 * Minimal finite state machine for the original game's state-driven flow.
 * States are keyed by name so callers can mirror the original string/state names.
 */

export interface State<TContext> {
  enter?(context: TContext): void;
  exit?(context: TContext): void;
}

export class StateMachine<TContext> {
  private readonly states = new Map<string, State<TContext>>();
  private readonly context: TContext;
  private currentName: string | null = null;

  constructor(context: TContext) {
    this.context = context;
  }

  addState(name: string, state: State<TContext> = {}): this {
    this.states.set(name, state);
    return this;
  }

  setInitial(name: string): this {
    this.assertState(name);
    this.currentName = name;
    return this;
  }

  get current(): string | null {
    return this.currentName;
  }

  is(name: string): boolean {
    return this.currentName === name;
  }

  transition(name: string): boolean {
    this.assertState(name);
    if (this.currentName === name) {
      return false;
    }

    if (this.currentName !== null) {
      this.states.get(this.currentName)?.exit?.(this.context);
    }
    this.currentName = name;
    this.states.get(name)?.enter?.(this.context);
    return true;
  }

  private assertState(name: string): void {
    if (!this.states.has(name)) {
      throw new Error(`Unknown state: ${name}`);
    }
  }
}
