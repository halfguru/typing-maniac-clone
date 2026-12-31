import { describe, expect, it } from 'vitest';

import { signal } from '../../src/game/core/events';
import { StateMachine } from '../../src/game/core/stateMachine';

describe('Signal', () => {
  it('subscribes, emits, and unsubscribes listeners', () => {
    const changed = signal<number>();
    const received: number[] = [];
    const unsubscribe = changed.subscribe((value) => received.push(value));

    changed.emit(1);
    changed.emit(2);
    unsubscribe();
    changed.emit(3);

    expect(received).toEqual([1, 2]);
    expect(changed.size).toBe(0);
  });

  it('allows listeners to unsubscribe during notification', () => {
    const changed = signal<void>();
    let calls = 0;
    const listener = () => {
      calls += 1;
      changed.unsubscribe(listener);
    };
    changed.subscribe(listener);
    changed.emit(undefined);
    changed.emit(undefined);
    expect(calls).toBe(1);
  });

  it('reports subscription state and clears listeners', () => {
    const changed = signal<number>();
    const listener = () => undefined;
    expect(changed.size).toBe(0);
    changed.subscribe(listener);
    expect(changed.has(listener)).toBe(true);
    expect(changed.size).toBe(1);
    changed.clear();
    expect(changed.has(listener)).toBe(false);
    expect(changed.size).toBe(0);
  });
});

describe('StateMachine', () => {
  it('runs exit/enter hooks and rejects unknown states', () => {
    const transitions: string[] = [];
    const context = { value: 1 };
    const machine = new StateMachine(context)
      .addState('menu', {
        enter: () => transitions.push('enter:menu'),
        exit: () => transitions.push('exit:menu'),
      })
      .addState('playing', {
        enter: (ctx) => transitions.push(`enter:playing:${ctx.value}`),
      })
      .setInitial('menu');

    expect(machine.is('menu')).toBe(true);
    expect(machine.transition('menu')).toBe(false);
    expect(machine.transition('playing')).toBe(true);
    expect(machine.current).toBe('playing');
    expect(transitions).toEqual(['exit:menu', 'enter:playing:1']);
    expect(() => machine.transition('missing')).toThrow(/Unknown state/);
  });
});
