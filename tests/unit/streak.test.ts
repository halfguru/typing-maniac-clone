import { describe, expect, it } from 'vitest';

import { StreakModel } from '../../src/game/scoring/streak';

describe('StreakModel', () => {
  it('progresses GOOD → GREAT → PERFECT → FANTASTIC with original boundaries', () => {
    const model = new StreakModel();
    const states: string[] = [];
    for (let index = 1; index <= 60; index += 1) {
      const display = model.notifyCorrectWord();
      states.push(display.kind === 'normal' ? display.name : `${display.kind}:${index}`);
    }

    expect(states[0]).toBe('GOOD'); // success 1
    expect(states[7]).toBe('GOOD'); // success 8
    expect(states[8]).toBe('GREAT'); // success 9
    expect(states[16]).toBe('GREAT'); // success 17
    expect(states[17]).toBe('PERFECT'); // success 18
    expect(states[25]).toBe('PERFECT'); // success 26
    expect(states[26]).toBe('FANTASTIC'); // success 27
    expect(states[36]).toBe('FANTASTIC'); // success 37
    expect(states[37]).toBe('FANTASTIC2'); // success 38
    expect(states[47]).toBe('FANTASTIC2'); // success 48
    expect(states[48]).toBe('FANTASTIC3'); // success 49
  });

  it('awards extra points per letter from the normal state index', () => {
    const model = new StreakModel();
    for (let index = 1; index <= 8; index += 1) {
      expect(model.notifyCorrectWord().extraPoints).toBe(0);
    }
    expect(model.notifyCorrectWord().extraPoints).toBe(2); // success 9 → GREAT
    for (let index = 10; index <= 17; index += 1) {
      expect(model.notifyCorrectWord().extraPoints).toBe(2);
    }
    expect(model.notifyCorrectWord().extraPoints).toBe(4); // success 18 → PERFECT
    for (let index = 19; index <= 26; index += 1) {
      expect(model.notifyCorrectWord().extraPoints).toBe(4);
    }
    expect(model.notifyCorrectWord().extraPoints).toBe(6); // success 27 → FANTASTIC
  });

  it('shows IN A ROW at original streak checkpoints while keeping normal extra points', () => {
    const model = new StreakModel();
    for (let index = 1; index <= 9; index += 1) {
      model.notifyCorrectWord();
    }
    const tenth = model.notifyCorrectWord();
    expect(tenth.kind).toBe('inRow');
    if (tenth.kind === 'inRow') {
      expect(tenth.count).toBe(10);
      expect(tenth.label).toBe('10 IN A ROW');
      expect(tenth.extraPoints).toBe(2); // normal state is GREAT
      expect(tenth.sound).toBe('in a row c');
    }

    for (let index = 11; index < 30; index += 1) {
      model.notifyCorrectWord();
    }
    const thirtieth = model.notifyCorrectWord();
    expect(thirtieth.kind).toBe('inRow');
    if (thirtieth.kind === 'inRow') {
      expect(thirtieth.count).toBe(30);
      expect(thirtieth.extraPoints).toBe(6); // normal state is FANTASTIC
    }
    expect(model.extraPointsPerLetter).toBe(6);
  });

  it('resets on wrong submissions and floor hits', () => {
    const model = new StreakModel();
    for (let index = 0; index < 9; index += 1) {
      model.notifyCorrectWord();
    }
    expect(model.streak).toBe(9);
    expect(model.extraPointsPerLetter).toBe(2);

    const wrong = model.notifyWrongSubmission();
    expect(wrong).toEqual({ kind: 'bad', label: 'BAD!', sound: '', extraPoints: 0 });
    expect(model.streak).toBe(0);
    expect(model.extraPointsPerLetter).toBe(0);

    const next = model.notifyCorrectWord();
    expect(next.kind).toBe('normal');
    if (next.kind === 'normal') {
      expect(next.name).toBe('GOOD');
    }

    const ground = model.notifyWordHitGround();
    expect(ground).toEqual({ kind: 'miss', label: 'MISS', sound: 'sonido miss', extraPoints: 0 });
    expect(model.streak).toBe(0);
  });
});
