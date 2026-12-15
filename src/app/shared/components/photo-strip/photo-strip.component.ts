import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface StripPhoto {
  readonly id: string;
  readonly name: string;
  readonly url: string;
}

/** Miniaturas a la vista; al pulsar una se abre en tamaño completo. */
@Component({
  selector: 'sg-photo-strip',
  template: `
    @for (photo of photos(); track photo.id) {
      <a class="photo" [href]="photo.url" target="_blank" rel="noopener" [title]="photo.name">
        <img [src]="photo.url" [alt]="photo.name" loading="lazy" />
      </a>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
      gap: var(--space-3);
    }

    .photo {
      display: block;
      overflow: hidden;
      aspect-ratio: 4 / 3;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-base);
      background: var(--color-surface-muted);
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoStripComponent {
  readonly photos = input.required<readonly StripPhoto[]>();
}
