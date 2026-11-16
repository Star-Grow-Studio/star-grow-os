import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { initialsFrom } from '@shared/utils/text.util';

/** Tamaños soportados por el avatar. */
export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

/**
 * Avatar de usuario.
 *
 * Si el perfil no aporta fotografía muestra las iniciales sobre el color de
 * marca suavizado, así que la identidad del usuario nunca depende de una
 * imagen externa. Cuando acompaña a un texto visible se marca como decorativo
 * (`label` vacío) para no duplicar información en lectores de pantalla.
 */
@Component({
  selector: 'sg-avatar',
  template: `
    @if (src(); as image) {
      <img class="avatar__image" [src]="image" [alt]="altText()" />
    } @else {
      <span class="avatar__initials" aria-hidden="true">{{ initials() }}</span>
    }
  `,
  host: {
    '[class]': 'hostClass()',
    '[attr.aria-hidden]': "label() ? null : 'true'",
  },
  styles: `
    :host {
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      width: 2.25rem;
      height: 2.25rem;
      border-radius: var(--radius-full);
      background-color: var(--color-primary-soft);
      color: var(--color-primary);
      font-size: var(--font-size-sm);
      font-weight: 700;
      letter-spacing: 0.02em;
      user-select: none;
    }

    :host(.sg-avatar--sm) {
      width: 1.75rem;
      height: 1.75rem;
      font-size: var(--font-size-xs);
    }

    :host(.sg-avatar--lg) {
      width: 2.75rem;
      height: 2.75rem;
      font-size: var(--font-size-lg);
    }

    :host(.sg-avatar--xl) {
      width: 4.375rem;
      height: 4.375rem;
      font-size: var(--font-size-xl);
      border-radius: var(--radius-lg);
    }

    .avatar__image {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarComponent {
  readonly name = input.required<string>();
  readonly src = input<string | undefined>();
  readonly size = input<AvatarSize>('md');
  /** Nombre accesible: si se omite, el avatar es decorativo. */
  readonly label = input<string | undefined>();

  protected readonly initials = computed(() => initialsFrom(this.name()));
  protected readonly altText = computed(() => this.label() ?? '');
  protected readonly hostClass = computed(() => `sg-avatar sg-avatar--${this.size()}`);
}
