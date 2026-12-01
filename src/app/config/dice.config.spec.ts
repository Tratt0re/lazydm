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
  TUMBLE_STEPS,
  tumbleDelayMs,
  tumbleValues,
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

/** A small repeatable random source, so a test can run many rolls and always get the same ones. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe('tumbleValues', () => {
  it('gives one value per step, every one a face of the die', () => {
    for (const faces of DICE_FACES) {
      const random = seeded(faces);
      for (let run = 0; run < 50; run += 1) {
        const values = tumbleValues(faces, TUMBLE_STEPS, random);
        expect(values).toHaveLength(TUMBLE_STEPS);
        for (const value of values) {
          expect(Number.isInteger(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(1);
          expect(value).toBeLessThanOrEqual(faces);
        }
      }
    }
  });

  it('never shows the same number twice in a row, so every step visibly changes', () => {
    for (const faces of DICE_FACES) {
      const random = seeded(100 + faces);
      for (let run = 0; run < 50; run += 1) {
        const values = tumbleValues(faces, TUMBLE_STEPS, random);
        values.slice(1).forEach((value, index) => expect(value).not.toBe(values[index]));
      }
    }
  });

  it('flips a coin back and forth between 1 and 2', () => {
    expect(tumbleValues(2, 4, () => 0)).toEqual([1, 2, 1, 2]);
  });

  it('is empty for no steps', () => {
    expect(tumbleValues(20, 0, Math.random)).toEqual([]);
  });
});

describe('tumbleDelayMs', () => {
  it('slows down towards the landing, like a die losing speed', () => {
    for (let step = 1; step < TUMBLE_STEPS; step += 1) {
      expect(tumbleDelayMs(step)).toBeGreaterThan(tumbleDelayMs(step - 1));
    }
  });

  it('keeps the whole tumble short enough to wait for at the table', () => {
    const total = Array.from({ length: TUMBLE_STEPS }, (_, step) => tumbleDelayMs(step)).reduce(
      (sum, delay) => sum + delay,
      0,
    );
    expect(total).toBeGreaterThan(300);
    expect(total).toBeLessThan(800);
  });
});
