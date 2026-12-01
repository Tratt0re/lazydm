import { computed, Injectable, signal } from '@angular/core';

import {
  clampModifier,
  diceSum,
  rollDie,
  TUMBLE_STEPS,
  tumbleDelayMs,
  tumbleValues,
  type DiceRoll,
} from '@/config/dice.config';

/** A roll that is still tumbling: the number the total shows for now, and the roll it will land on. */
interface Tumble {
  readonly roll: DiceRoll;
  readonly shown: number;
}

/**
 * The dice roller's state: the rolls so far and the modifier. It lives for the session (not in the vault, not on
 * disk), so closing and opening the sheet again shows the same rolls until *Reset* or a restart.
 *
 * A roll is decided the moment a die is pressed, but it *lands* only after a short tumble in which the total runs
 * through other numbers of the same die; only then is it added to the list of rolls.
 */
@Injectable({ providedIn: 'root' })
export class DiceRollerService {
  private readonly rollsSignal = signal<readonly DiceRoll[]>([]);
  private readonly modifierSignal = signal(0);
  private readonly tumbleSignal = signal<Tumble | null>(null);
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** Every roll that has landed, in the order it was made. */
  readonly rolls = this.rollsSignal.asReadonly();
  /** The same rolls, the newest first: what the list shows. */
  readonly newestFirst = computed(() => [...this.rollsSignal()].reverse());
  readonly modifier = this.modifierSignal.asReadonly();
  /** A die is tumbling: the total is not final yet. */
  readonly isTumbling = computed(() => this.tumbleSignal() !== null);
  /** The dice without the modifier; while a die tumbles, the number it is passing through counts. */
  readonly sum = computed(() => diceSum(this.rollsSignal()) + (this.tumbleSignal()?.shown ?? 0));
  /** The dice and the modifier; changing the modifier updates it without rolling again. */
  readonly total = computed(() => this.sum() + this.modifierSignal());

  /** Rolls one die. The result is final at once; the total shows it after the tumble. */
  roll(faces: number): DiceRoll {
    // A second press while the first still tumbles: the first lands now, so no result is ever lost.
    this.land();

    const roll: DiceRoll = { faces, value: rollDie(faces, Math.random) };
    if (this.prefersReducedMotion()) {
      this.rollsSignal.update((rolls) => [...rolls, roll]);
      return roll;
    }

    // The numbers it passes through, and last the real one.
    const values = [...tumbleValues(faces, TUMBLE_STEPS - 1, Math.random), roll.value];
    this.step(roll, values, 0);
    return roll;
  }

  setModifier(value: unknown): void {
    this.modifierSignal.set(clampModifier(value));
  }

  /** Back to zero: no rolls and no modifier; a tumble in progress is dropped. */
  reset(): void {
    this.cancelTimer();
    this.tumbleSignal.set(null);
    this.rollsSignal.set([]);
    this.modifierSignal.set(0);
  }

  private step(roll: DiceRoll, values: readonly number[], index: number): void {
    this.tumbleSignal.set({ roll, shown: values[index] });
    this.timer = setTimeout(() => {
      this.timer = null;
      if (index + 1 < values.length) {
        this.step(roll, values, index + 1);
      } else {
        this.land();
      }
    }, tumbleDelayMs(index));
  }

  /** Puts the tumbling roll in the list and ends the tumble. */
  private land(): void {
    this.cancelTimer();
    const tumble = this.tumbleSignal();
    if (tumble) {
      this.rollsSignal.update((rolls) => [...rolls, tumble.roll]);
      this.tumbleSignal.set(null);
    }
  }

  private cancelTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );
  }
}
