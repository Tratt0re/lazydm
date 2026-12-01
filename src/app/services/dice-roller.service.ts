import { computed, Injectable, signal } from '@angular/core';

import { clampModifier, diceSum, diceTotal, rollDie, type DiceRoll } from '@/config/dice.config';

/**
 * The dice roller's state: the rolls so far and the modifier. It lives for the session (not in the vault, not on
 * disk), so closing and opening the sheet again shows the same rolls until *Reset* or a restart.
 */
@Injectable({ providedIn: 'root' })
export class DiceRollerService {
  private readonly rollsSignal = signal<readonly DiceRoll[]>([]);
  private readonly modifierSignal = signal(0);

  /** Every roll in the order it was made. */
  readonly rolls = this.rollsSignal.asReadonly();
  readonly modifier = this.modifierSignal.asReadonly();
  /** The dice without the modifier. */
  readonly sum = computed(() => diceSum(this.rollsSignal()));
  /** The dice and the modifier; changing the modifier updates it without rolling again. */
  readonly total = computed(() => diceTotal(this.rollsSignal(), this.modifierSignal()));

  /** Rolls one die and adds it to the total. */
  roll(faces: number): DiceRoll {
    const roll: DiceRoll = { faces, value: rollDie(faces, Math.random) };
    this.rollsSignal.update((rolls) => [...rolls, roll]);
    return roll;
  }

  setModifier(value: unknown): void {
    this.modifierSignal.set(clampModifier(value));
  }

  /** Back to zero: no rolls and no modifier. */
  reset(): void {
    this.rollsSignal.set([]);
    this.modifierSignal.set(0);
  }
}
