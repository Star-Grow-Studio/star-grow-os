import { ProjectDatePipe } from '../../pipes/project-date.pipe';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '@shared/components/icon/icon.component';
import { ProjectItem } from '../../models/project.model';

@Component({
  selector: 'sg-project-overview-card',
  standalone: true,
  imports: [ProjectDatePipe, IconComponent],
  templateUrl: './project-overview-card.component.html',
  styleUrl: './project-overview-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectOverviewCardComponent {
  readonly project = input.required<ProjectItem>();
}
