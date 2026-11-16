import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import type { BadgeVariant } from '@shared/components/badge/badge.component';
import { IconComponent } from '@shared/components/icon/icon.component';
import type { IconName } from '@shared/components/icon/icon-registry';
import { SkeletonComponent } from '@shared/components/skeleton/skeleton.component';

export interface NotificationMenuEntry {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly relativeTime: string;
  readonly tone: BadgeVariant;
  readonly read: boolean;
}

const COUNTER_LIMIT = 9;
const SKELETON_ROWS = [0, 1, 2];

const TONE_ICONS: Readonly<Record<string, IconName>> = {
  success: 'check-circle',
  warning: 'alert',
  danger: 'alert',
  info: 'bell',
};

@Component({
  selector: 'sg-notifications-menu',
  standalone: true,
  imports: [IconComponent, RouterLink, SkeletonComponent],
  templateUrl: './notifications-menu.component.html',
  styleUrl: './notifications-menu.component.scss',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'close()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationsMenuComponent {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly entries = input<readonly NotificationMenuEntry[]>([]);
  readonly loading = input(false);
  readonly panelTitle = input('Notificaciones');
  readonly emptyLabel = input('No tienes notificaciones por ahora.');
  readonly viewAllRoute = input<string | undefined>();

  readonly opened = output<boolean>();
  readonly itemSelected = output<NotificationMenuEntry>();
  readonly markedAllRead = output<void>();

  readonly isOpen = signal(false);
  readonly isExiting = signal(false);

  private previousCount = 0;
  private exitTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly lastNonZeroCounter = signal('1');

  protected readonly skeletonRows = SKELETON_ROWS;

  protected readonly rows = computed(() =>
    this.entries().map((entry) => ({
      entry,
      icon: TONE_ICONS[entry.tone] ?? 'bell',
    })),
  );

  protected readonly unreadCount = computed(
    () => this.entries().filter((entry) => !entry.read).length,
  );
  protected readonly hasUnread = computed(() => this.unreadCount() > 0);
  protected readonly counter = computed(() =>
    this.unreadCount() > COUNTER_LIMIT ? `${COUNTER_LIMIT}+` : String(this.unreadCount()),
  );
  protected readonly displayedCounter = computed(() =>
    this.hasUnread() ? this.counter() : this.lastNonZeroCounter(),
  );
  protected readonly triggerLabel = computed(() =>
    this.hasUnread()
      ? `Notificaciones: ${this.unreadCount()} sin leer`
      : 'Notificaciones: sin novedades',
  );

  constructor() {
    effect(() => {
      const count = this.unreadCount();
      const currentCounter = this.counter();

      if (count > 0) {
        this.lastNonZeroCounter.set(currentCounter);
        if (this.exitTimer) {
          clearTimeout(this.exitTimer);
          this.exitTimer = null;
        }
        this.isExiting.set(false);
      } else if (this.previousCount > 0 && count === 0) {
        // Trigger the pop-out exit animation
        this.isExiting.set(true);
        if (this.exitTimer) {
          clearTimeout(this.exitTimer);
        }
        this.exitTimer = setTimeout(() => {
          this.isExiting.set(false);
          this.exitTimer = null;
        }, 400);
      }

      this.previousCount = count;
    });

    effect(() => {
      const open = this.isOpen();
      if (typeof window !== 'undefined') {
        const isMobile = window.innerWidth <= 768;
        if (open && isMobile) {
          document.body.style.overflow = 'hidden';
        } else {
          document.body.style.overflow = '';
        }
      }
    });
  }

  toggleOpen(): void {
    const next = !this.isOpen();
    this.isOpen.set(next);
    this.opened.emit(next);
  }

  close(): void {
    if (this.isOpen()) {
      this.isOpen.set(false);
      this.opened.emit(false);
      if (typeof window !== 'undefined') {
        document.body.style.overflow = '';
      }
    }
  }

  handleItemClick(entry: NotificationMenuEntry): void {
    this.itemSelected.emit(entry);
    this.close();
  }

  handleMarkAllRead(): void {
    this.markedAllRead.emit();
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen()) return;
    const target = event.target as Node;
    if (!this.hostRef.nativeElement.contains(target)) {
      this.close();
    }
  }
}
