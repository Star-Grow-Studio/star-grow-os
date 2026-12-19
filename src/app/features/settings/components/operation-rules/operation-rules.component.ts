import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';

import { ButtonComponent } from '@shared/components/button/button.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import { NumberFieldComponent } from '@shared/components/number-field/number-field.component';
import { SwitchComponent } from '@shared/components/switch/switch.component';
import { FormsModule } from '@angular/forms';

import type { OperationRules } from '../../models/settings.model';

/** Edición de las reglas de operación, con el efecto que tendrán descrito en palabras. */
@Component({
  selector: 'sg-operation-rules',
  imports: [ButtonComponent, FormsModule, IconComponent, NumberFieldComponent, SwitchComponent],
  templateUrl: './operation-rules.component.html',
  styleUrl: './operation-rules.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OperationRulesComponent {
  readonly rules = input.required<OperationRules>();
  readonly canEdit = input(false);
  readonly save = output<OperationRules>();

  /** Copia editable; vuelve a lo guardado cuando el servidor responde. */
  readonly draft = linkedSignal<OperationRules>(() => ({ ...this.rules() }));

  readonly dirty = computed(() => {
    const saved = this.rules();
    const draft = this.draft();
    return (Object.keys(draft) as (keyof OperationRules)[]).some((key) => draft[key] !== saved[key]);
  });

  readonly invalid = computed(() => this.draft().minEvidences > this.draft().maxEvidences);

  /** Una casilla por foto admitida; las primeras son las obligatorias. */
  protected readonly slots = computed(() =>
    Array.from({ length: this.draft().maxEvidences }, (_, i) => i < this.draft().minEvidences),
  );

  protected readonly precision = computed(() => {
    const meters = this.draft().maxGpsErrorM;
    if (meters <= 50) return { label: 'Estricta', tone: 'warning', hint: 'Puede fallar bajo techo.' };
    if (meters <= 200) return { label: 'Equilibrada', tone: 'success', hint: 'Recomendada para obra.' };
    return { label: 'Permisiva', tone: 'neutral', hint: 'Acepta lecturas poco precisas.' };
  });

  protected readonly steps = computed(() => {
    const r = this.draft();
    const anywhere = 'Desde cualquier lugar.';
    const onSite = 'Solo estando dentro del radio del proyecto.';
    const photos =
      r.minEvidences === 0
        ? `Fotos opcionales, hasta ${r.maxEvidences}.`
        : `Entre ${r.minEvidences} y ${r.maxEvidences} fotos.`;
    return [
      { title: 'Toma la asignación', detail: r.requireLocationToStart ? onSite : anywhere },
      { title: 'Registra evidencias', detail: `${photos} Siempre dentro del radio del proyecto.` },
      {
        title: 'Completa',
        detail: `${r.requireLocationToComplete ? onSite : anywhere} ${
          r.autoApproveEvidence ? 'Las fotos quedan aprobadas.' : 'Las fotos esperan tu revisión.'
        }`,
      },
      {
        title: 'La novedad',
        detail: r.autoResolveRequest ? 'Queda resuelta automáticamente.' : 'Sigue abierta hasta cerrarla a mano.',
      },
    ];
  });

  set<K extends keyof OperationRules>(key: K, value: OperationRules[K]): void {
    this.draft.update((draft) => ({ ...draft, [key]: value }));
  }

  reset(): void {
    this.draft.set({ ...this.rules() });
  }

  submit(): void {
    if (this.canEdit() && this.dirty() && !this.invalid()) this.save.emit(this.draft());
  }
}
