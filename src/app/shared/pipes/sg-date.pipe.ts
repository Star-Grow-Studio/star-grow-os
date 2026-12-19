import { Pipe, inject, type PipeTransform } from '@angular/core';

import { DateFormatService } from '@core/preferences/date-format.service';

/** Impuro para que un cambio de preferencias se vea sin recargar. */
@Pipe({ name: 'sgDate', pure: false })
export class SgDatePipe implements PipeTransform {
  private readonly dates = inject(DateFormatService);

  transform(value: string | Date | null | undefined, style: 'date' | 'time' | 'dateTime' = 'dateTime'): string {
    return this.dates[style](value);
  }
}
