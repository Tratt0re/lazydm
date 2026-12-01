import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TUMBLE_STEPS, tumbleDelayMs } from '@/config/dice.config';

import { DiceRollerService } from './dice-roller.service';

const WHOLE_TUMBLE_MS = Array.from({ length: TUMBLE_STEPS }, (_, step) => tumbleDelayMs(step)).reduce(
  (sum, delay) => sum + delay,
  0,
);

describe('DiceRollerService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('adds the roll to the list only when the tumble has landed', () => {
    const dice = new DiceRollerService();
    dice.roll(20);

    expect(dice.isTumbling()).toBe(true);
    expect(dice.rolls()).toHaveLength(0);

    vi.advanceTimersByTime(WHOLE_TUMBLE_MS + 5);

    expect(dice.isTumbling()).toBe(false);
    expect(dice.rolls()).toHaveLength(1);
  });

  it('shows only numbers the die can give while it tumbles, and lands on the real total', () => {
    const dice = new DiceRollerService();
    dice.setModifier(3);
    const roll = dice.roll(20);

    const seen: number[] = [];
    for (let step = 0; step < TUMBLE_STEPS; step += 1) {
      seen.push(dice.total() - 3);
      vi.advanceTimersByTime(tumbleDelayMs(step));
    }

    for (const shown of seen) {
      expect(shown).toBeGreaterThanOrEqual(1);
      expect(shown).toBeLessThanOrEqual(20);
    }

    expect(new Set(seen).size).toBeGreaterThan(1);
    expect(dice.total()).toBe(roll.value + 3);
    expect(dice.sum()).toBe(roll.value);
  });

  it('keeps the earlier dice in the total while the new one tumbles', () => {
    const dice = new DiceRollerService();
    dice.roll(6);
    vi.advanceTimersByTime(WHOLE_TUMBLE_MS + 5);
    const first = dice.sum();

    dice.roll(6);
    expect(dice.sum()).toBeGreaterThanOrEqual(first + 1);
    expect(dice.sum()).toBeLessThanOrEqual(first + 6);
  });

  it('lands the roll in progress at once when another die is pressed', () => {
    const dice = new DiceRollerService();
    dice.roll(20);
    dice.roll(6);

    expect(dice.rolls()).toHaveLength(1);
    expect(dice.rolls()[0].faces).toBe(20);

    vi.advanceTimersByTime(WHOLE_TUMBLE_MS + 5);
    expect(dice.rolls().map((roll) => roll.faces)).toEqual([20, 6]);
  });

  it('lists the newest roll first', () => {
    const dice = new DiceRollerService();
    dice.roll(4);
    vi.advanceTimersByTime(WHOLE_TUMBLE_MS + 5);
    dice.roll(8);
    vi.advanceTimersByTime(WHOLE_TUMBLE_MS + 5);
    dice.roll(12);
    vi.advanceTimersByTime(WHOLE_TUMBLE_MS + 5);

    expect(dice.newestFirst().map((roll) => roll.faces)).toEqual([12, 8, 4]);
  });

  it('drops a tumble in progress on reset, and nothing lands afterwards', () => {
    const dice = new DiceRollerService();
    dice.roll(20);
    dice.reset();

    expect(dice.isTumbling()).toBe(false);
    expect(dice.total()).toBe(0);

    vi.advanceTimersByTime(WHOLE_TUMBLE_MS * 2);
    expect(dice.rolls()).toHaveLength(0);
    expect(dice.total()).toBe(0);
  });

  it('lands at once, with no tumble, when the user asked for reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const dice = new DiceRollerService();
    const roll = dice.roll(20);

    expect(dice.isTumbling()).toBe(false);
    expect(dice.rolls()).toEqual([roll]);
    expect(dice.total()).toBe(roll.value);
  });

  it('never rolls outside the faces of the die, over many rolls', () => {
    const dice = new DiceRollerService();
    for (let index = 0; index < 200; index += 1) {
      const roll = dice.roll(2);
      expect(roll.value === 1 || roll.value === 2).toBe(true);
    }
  });
});
