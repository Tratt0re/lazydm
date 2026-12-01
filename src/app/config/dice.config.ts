/** The dice the roller offers, by number of faces: 2 is a coin (heads or tails, 1 or 2). */
export const DICE_FACES = [2, 4, 6, 8, 10, 12, 20, 100] as const;
export type DieFaces = (typeof DICE_FACES)[number];

/** The modifier is a whole number kept inside this range. */
export const MODIFIER_MIN = -99;
export const MODIFIER_MAX = 99;

/** One die that was rolled: how many faces it has and what it showed. */
export interface DiceRoll {
  readonly faces: number;
  readonly value: number;
}

/** A natural 20 or a natural 1 on a d20; no other die is marked. */
export type NaturalRoll = 'nat20' | 'nat1';

/**
 * One roll of a die with `faces` faces, from 1 to `faces`. The random source is a parameter (`Math.random` in the app)
 * so a test can give it fixed values; a source that returns exactly 1 is kept inside the range.
 */
export function rollDie(faces: number, random: () => number): number {
  return Math.min(faces, Math.floor(random() * faces) + 1);
}

/** The modifier as a whole number inside its range; anything that is not a number is 0. */
export function clampModifier(value: unknown): number {
  const number =
    typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
  if (!Number.isFinite(number)) {
    return 0;
  }

  return Math.max(MODIFIER_MIN, Math.min(MODIFIER_MAX, Math.trunc(number)));
}

/** What the dice showed, without the modifier. */
export function diceSum(rolls: readonly DiceRoll[]): number {
  return rolls.reduce((sum, roll) => sum + roll.value, 0);
}

/** The dice and the modifier together: the number the table is waiting for. */
export function diceTotal(rolls: readonly DiceRoll[], modifier: number): number {
  return diceSum(rolls) + modifier;
}

export function naturalOf(roll: DiceRoll): NaturalRoll | null {
  if (roll.faces !== 20) {
    return null;
  }

  return roll.value === 20 ? 'nat20' : roll.value === 1 ? 'nat1' : null;
}
