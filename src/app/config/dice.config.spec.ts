import { describe, expect, it } from 'vitest';

import {
  clampModifier,
  DICE_FACES,
  diceSum,
  diceTotal,
  MODIFIER_MAX,
  MODIFIER_MIN,
  naturalOf,
  rollDie,
} from './dice.config';

describe('DICE_FACES', () => {
  it('lists the coin first and the d100 last', () => {
    expect(DICE_FACES).toEqual([2, 4, 6, 8, 10, 12, 20, 100]);
  });
});

describe('rollDie', () => {
  it('gives 1 for the lowest random value and the face count for the highest', () => {
    for (const faces of DICE_FACES) {
      expect(rollDie(faces, () => 0)).toBe(1);
      expect(rollDie(faces, () => 0.999999)).toBe(faces);
    }
  });

  it('covers every face of a die, none outside', () => {
    for (const faces of DICE_FACES) {
      const seen = new Set<number>();
      for (let step = 0; step < faces; step += 1) {
        seen.add(rollDie(faces, () => (step + 0.5) / faces));
      }

      expect([...seen].sort((a, b) => a - b)).toEqual(
        Array.from({ length: faces }, (_, index) => index + 1),
      );
    }
  });

  it('is a coin for 2 faces: only 1 or 2', () => {
    expect(rollDie(2, () => 0.49)).toBe(1);
    expect(rollDie(2, () => 0.5)).toBe(2);
  });

  it('never leaves its range even when the random source returns 1', () => {
    expect(rollDie(20, () => 1)).toBe(20);
  });
});

describe('clampModifier', () => {
  it('keeps whole numbers inside the range', () => {
    expect(clampModifier(3)).toBe(3);
    expect(clampModifier(MODIFIER_MAX + 50)).toBe(MODIFIER_MAX);
    expect(clampModifier(MODIFIER_MIN - 50)).toBe(MODIFIER_MIN);
  });

  it('drops decimals towards zero and reads text', () => {
    expect(clampModifier(2.9)).toBe(2);
    expect(clampModifier(-2.9)).toBe(-2);
    expect(clampModifier('7')).toBe(7);
  });

  it('turns anything that is not a number into 0', () => {
    expect(clampModifier('')).toBe(0);
    expect(clampModifier('abc')).toBe(0);
    expect(clampModifier(Number.NaN)).toBe(0);
    expect(clampModifier(null)).toBe(0);
    expect(clampModifier(undefined)).toBe(0);
    expect(clampModifier(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('diceSum and diceTotal', () => {
  const rolls = [
    { faces: 20, value: 14 },
    { faces: 6, value: 3 },
    { faces: 6, value: 5 },
  ];

  it('sums the dice without the modifier', () => {
    expect(diceSum(rolls)).toBe(22);
    expect(diceSum([])).toBe(0);
  });

  it('adds the modifier to the dice, and follows it without rolling again', () => {
    expect(diceTotal(rolls, 0)).toBe(22);
    expect(diceTotal(rolls, 3)).toBe(25);
    expect(diceTotal(rolls, -4)).toBe(18);
  });

  it('shows the modifier alone when nothing was rolled', () => {
    expect(diceTotal([], 5)).toBe(5);
    expect(diceTotal([], 0)).toBe(0);
  });
});

describe('naturalOf', () => {
  it('marks a natural 20 and a natural 1 on a d20 only', () => {
    expect(naturalOf({ faces: 20, value: 20 })).toBe('nat20');
    expect(naturalOf({ faces: 20, value: 1 })).toBe('nat1');
  });

  it('leaves every other roll unmarked', () => {
    expect(naturalOf({ faces: 20, value: 19 })).toBeNull();
    expect(naturalOf({ faces: 6, value: 6 })).toBeNull();
    expect(naturalOf({ faces: 6, value: 1 })).toBeNull();
    expect(naturalOf({ faces: 100, value: 100 })).toBeNull();
    expect(naturalOf({ faces: 2, value: 1 })).toBeNull();
  });
});
