import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PushNotificationsService } from '@features/assignments/services/push-notifications.service';

import type { ReportOptions } from '../../models/settings.model';
import { ReportOptionsComponent } from './report-options.component';

const OPTIONS: ReportOptions = {
  header: 'Control operativo',
  footer: '',
  showLogo: true,
  signatures: ['Elaboró'],
  photosPerAssignment: 4,
  onlyApprovedEvidence: false,
  sections: {
    weekly_progress: ['summary'],
    monthly_executive: ['summary'],
    quality_audit: ['summary'],
    evidence_summary: ['summary', 'evidences'],
  },
  schedules: {
    weekly_progress: { frequency: 'off', day: 1, format: 'PDF', perProject: false },
    monthly_executive: { frequency: 'off', day: 1, format: 'PDF', perProject: false },
    quality_audit: { frequency: 'off', day: 1, format: 'PDF', perProject: false },
    evidence_summary: { frequency: 'off', day: 1, format: 'PDF', perProject: false },
  },
};

describe('ReportOptionsComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: PushNotificationsService, useValue: { state: () => 'off', enable: vi.fn() } }],
    });
  });

  it('guarda los cambios y nunca deja un informe sin secciones', async () => {
    const fixture = TestBed.createComponent(ReportOptionsComponent);
    fixture.componentRef.setInput('options', OPTIONS);
    fixture.componentRef.setInput('canEdit', true);
    await fixture.whenStable();
    const component = fixture.componentInstance;
    const save = vi.fn();
    component.save.subscribe(save);
    const weekly = { key: 'weekly_progress' as const, label: '', sections: ['summary', 'evidences'] };

    component.toggle(weekly, 'summary');
    expect(component.dirty()).toBe(false);

    component.toggle(weekly, 'evidences');
    component.submit();
    expect(save.mock.calls[0][0].sections.weekly_progress).toEqual(['summary', 'evidences']);
  });

  it('programa un informe y ajusta el día al cambiar de frecuencia', async () => {
    const fixture = TestBed.createComponent(ReportOptionsComponent);
    fixture.componentRef.setInput('options', OPTIONS);
    await fixture.whenStable();
    const component = fixture.componentInstance;

    component.schedule('quality_audit', { frequency: 'monthly', day: 15 });
    component.schedule('quality_audit', { frequency: 'weekly' });
    expect(component.draft().schedules.quality_audit).toMatchObject({ frequency: 'weekly', day: 1 });
    expect(component.covers(component.draft().schedules.quality_audit)).toContain('lunes');
  });
});
