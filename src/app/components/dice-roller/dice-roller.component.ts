import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import {
  DICE_FACES,
  MODIFIER_MAX,
  MODIFIER_MIN,
  naturalOf,
  type DiceRoll,
  type DieFaces,
} from '@/config/dice.config';
import { DiceRollerService } from '@/services/dice-roller.service';
import { ArcTechButtonComponent } from '@/shared/components/button';
import { ArcTechIconComponent } from '@/shared/components/icon';
import { ArcTechTooltipImports } from '@/shared/components/tooltip';

/** The outline of each die, in a 48 × 48 box: the face shows only the number. A coin (2) is round, the others have corners. */
const DIE_POINTS: Readonly<Record<DieFaces, string | null>> = {
  2: null,
  4: '24,5 44,41 4,41',
  6: '6,6 42,6 42,42 6,42',
  8: '24,2 44,24 24,46 4,24',
  10: '24,2 43,19 24,46 5,19',
  12: '24,3 44,18 36,42 12,42 4,18',
  20: '24,2 43,13 43,35 24,46 5,35 5,13',
  100: '16,3 32,3 45,16 45,32 32,45 16,45 3,32 3,16',
};

/** Nudges the number so it sits in the middle of the shape's visual mass (a triangle's is low, a kite's is high). */
const DIE_NUMBER_OFFSET: Readonly<Partial<Record<DieFaces, string>>> = {
  4: '6px',
  10: '-4px',
  12: '1px',
};

/**
 * The dice roller, in the right-side sheet: the total with its modifier on top, the dice sum under it, one button per
 * die (pressing one rolls it and adds the result; there is no roll button) and the list of single rolls.
 */
@Component({
  selector: 'app-dice-roller',
  imports: [TranslatePipe, ArcTechButtonComponent, ArcTechIconComponent, ArcTechTooltipImports],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'flex flex-col gap-5 px-6 pt-2 pb-6' },
  styles: `
    /* A die button: down while it is pressed, back up when it is released (a small spring on the way up). */
    app-dice-roller .dice-button {
      transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    app-dice-roller .dice-button:active {
      transform: scale(0.88);
      transition-duration: 70ms;
      transition-timing-function: ease-out;
    }

    /* The total while a die tumbles: the number changes each step, so it needs to look like it is moving. */
    app-dice-roller .dice-tumbling {
      animation: dice-tick 90ms ease-out infinite;
    }

    @keyframes dice-tick {
      0% {
        transform: translateY(-5px);
        opacity: 0.55;
      }

      100% {
        transform: translateY(0);
        opacity: 1;
      }
    }

    /* The newest roll settles into the top of the list. */
    app-dice-roller .dice-roll-in {
      animation: dice-roll-in 260ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    @keyframes dice-roll-in {
      from {
        transform: translateY(-8px);
        opacity: 0;
      }

      to {
        transform: translateY(0);
        opacity: 1;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      app-dice-roller .dice-button,
      app-dice-roller .dice-button:active {
        transition: none;
        transform: none;
      }

      app-dice-roller .dice-tumbling,
      app-dice-roller .dice-roll-in {
        animation: none;
      }
    }
  `,
  template: `
    <div class="border-b border-border-subtle pb-3">
      <div class="mb-2 flex items-center justify-between gap-3">
        <label
          for="dice-modifier"
          class="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase"
        >
          {{ 'dice.modifier' | translate }}
        </label>
        <div class="flex items-stretch border border-input bg-recessed">
          <button
            type="button"
            class="grid size-8 cursor-pointer place-items-center text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40"
            [attr.aria-label]="'dice.modifierDecrease' | translate"
            [disabled]="dice.modifier() <= minModifier"
            (click)="dice.setModifier(dice.modifier() - 1)"
          >
            <arc-icon arcType="minus" />
          </button>
          <input
            id="dice-modifier"
            type="number"
            inputmode="numeric"
            class="h-8 w-[52px] [appearance:textfield] border-x border-border-subtle bg-transparent text-center font-mono text-sm font-medium tabular-nums outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            [min]="minModifier"
            [max]="maxModifier"
            [value]="dice.modifier()"
            (input)="dice.setModifier($any($event.target).value)"
            (blur)="$any($event.target).value = dice.modifier()"
          />
          <button
            type="button"
            class="grid size-8 cursor-pointer place-items-center text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40"
            [attr.aria-label]="'dice.modifierIncrease' | translate"
            [disabled]="dice.modifier() >= maxModifier"
            (click)="dice.setModifier(dice.modifier() + 1)"
          >
            <arc-icon arcType="plus" />
          </button>
        </div>
      </div>

      <div class="flex items-end justify-between gap-3" aria-live="polite">
        <span class="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
          {{ 'dice.total' | translate }}
        </span>
        <span class="flex items-end gap-3">
          <button
            type="button"
            arc-button
            arcType="ghost"
            arcSize="sm"
            class="size-8"
            [attr.aria-label]="'dice.reset' | translate"
            [arcTooltip]="'dice.reset' | translate"
            (click)="dice.reset()"
          >
            <arc-icon arcType="rotate-ccw" />
          </button>
          <span
            class="font-display text-[96px] leading-[0.9] font-bold tracking-[0.01em] tabular-nums"
            [class]="
              dice.rolls().length === 0 && dice.modifier() === 0 && !dice.isTumbling()
                ? 'text-muted-foreground'
                : 'text-foreground-strong'
            "
            [class.dice-tumbling]="dice.isTumbling()"
          >
            {{ dice.total() }}
          </span>
        </span>
      </div>

      <!-- Only worth a line when a modifier makes the total differ from the dice. -->
      @if (dice.modifier() !== 0) {
        <div class="mt-2 flex justify-between font-mono text-[13px] tabular-nums">
          <span class="text-muted-foreground">{{ 'dice.sumWithoutModifier' | translate }}</span>
          <b class="font-medium text-foreground-strong">{{ dice.sum() }}</b>
        </div>
      }
    </div>

    <div
      class="grid grid-cols-4 gap-2"
      role="group"
      [attr.aria-label]="'dice.rollGroup' | translate"
    >
      @for (faces of faceList; track faces) {
        <button
          type="button"
          class="dice-button group relative grid h-[68px] cursor-pointer place-items-center text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring active:text-primary-foreground"
          [attr.aria-label]="label(faces)"
          [arcTooltip]="label(faces)"
          (click)="dice.roll(faces)"
        >
          <svg
            class="absolute inset-0 size-full overflow-visible"
            viewBox="0 0 48 48"
            aria-hidden="true"
          >
            @if (points[faces]; as outline) {
              <polygon
                class="fill-card stroke-primary group-hover:fill-accent group-active:fill-primary"
                [attr.points]="outline"
                stroke-width="1.6"
                stroke-linejoin="miter"
                vector-effect="non-scaling-stroke"
              />
            } @else {
              <circle
                class="fill-card stroke-primary group-hover:fill-accent group-active:fill-primary"
                cx="24"
                cy="24"
                r="20"
                stroke-width="1.6"
                vector-effect="non-scaling-stroke"
              />
            }
          </svg>
          <span
            class="relative font-mono text-[15px] leading-none font-medium tabular-nums"
            [class.text-[13px]]="faces === 100"
            [style.transform]="'translateY(' + (offsets[faces] ?? '0px') + ')'"
          >
            {{ faces }}
          </span>
        </button>
      }
    </div>

    <div>
      <div
        class="mb-1.5 flex justify-between border-t border-border-subtle pt-2.5 font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase"
      >
        <span>{{ 'dice.rolls' | translate }}</span>
        <span>{{ dice.rolls().length }}</span>
      </div>
      @if (dice.rolls().length === 0) {
        <p class="py-0.5 text-[13px] text-muted-foreground">{{ 'dice.empty' | translate }}</p>
      } @else {
        <ul class="flex max-h-[190px] flex-col gap-0.5 overflow-auto">
          @for (roll of dice.newestFirst(); track roll; let first = $first) {
            @let natural = naturalOf(roll);
            <li
              class="flex items-center gap-2 py-[3px] font-mono text-[13px] tabular-nums"
              [class.dice-roll-in]="first"
            >
              <span class="w-11 text-muted-foreground">d{{ roll.faces }}</span>
              <span
                class="font-medium"
                [class]="
                  natural === 'nat20'
                    ? 'text-success'
                    : natural === 'nat1'
                      ? 'text-destructive'
                      : 'text-foreground'
                "
              >
                {{ roll.value }}
              </span>
              @if (natural) {
                <span
                  class="ml-auto border border-current px-1.5 text-[10px] font-medium tracking-[0.06em] uppercase"
                  [class]="natural === 'nat20' ? 'text-success' : 'text-destructive'"
                >
                  {{ (natural === 'nat20' ? 'dice.nat20' : 'dice.nat1') | translate }}
                </span>
              }
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class AppDiceRollerComponent {
  protected readonly dice = inject(DiceRollerService);
  protected readonly faceList = DICE_FACES;
  protected readonly points = DIE_POINTS;
  protected readonly offsets = DIE_NUMBER_OFFSET;
  protected readonly minModifier = MODIFIER_MIN;
  protected readonly maxModifier = MODIFIER_MAX;
  protected readonly naturalOf = (roll: DiceRoll) => naturalOf(roll);

  private readonly translate = inject(TranslateService);

  /** Name of a die button for the tooltip and the screen reader: its face shows only the number. */
  protected label(faces: number): string {
    return faces === 2
      ? this.translate.instant('dice.flipCoin')
      : this.translate.instant('dice.rollDie', { faces });
  }
}
