import { Pipe, type PipeTransform } from '@angular/core';

import { formatProjectDate } from '../utils/project-dates.util';

/** Muestra una fecha ISO de proyecto como `02 Octubre, 2026`. */
@Pipe({ name: 'sgProjectDate', standalone: true })
export class ProjectDatePipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    return formatProjectDate(iso);
  }
}
