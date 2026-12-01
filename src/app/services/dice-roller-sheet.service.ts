import { inject, Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

import { AppDiceRollerComponent } from '@/components/dice-roller/dice-roller.component';
import { ArcTechSheetService, type ArcTechSheetRef } from '@/shared/components/sheet';

/** Opens the dice roller in the right-side sheet (the title-bar button next to the search). */
@Injectable({ providedIn: 'root' })
export class DiceRollerSheetService {
  private readonly sheetService = inject(ArcTechSheetService);
  private readonly translateService = inject(TranslateService);
  private sheetRef: ArcTechSheetRef<AppDiceRollerComponent> | null = null;

  /** Opens the roller; asked again while open, it closes. */
  toggle(): void {
    // The sheet closes itself (Esc, a click outside) without telling: the page shows whether it is still open.
    if (this.sheetRef && document.querySelector('app-dice-roller')) {
      this.sheetRef.close();
      this.sheetRef = null;
      return;
    }

    this.sheetRef = this.sheetService.create<AppDiceRollerComponent, void>({
      arcTitle: this.translateService.instant('dice.title'),
      arcContent: AppDiceRollerComponent,
      arcSide: 'right',
      arcWidth: '520px',
      arcHideFooter: true,
    });
  }
}
