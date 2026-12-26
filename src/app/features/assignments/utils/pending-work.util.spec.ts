import { describe, expect, it } from 'vitest';

import type { OutboxItem } from '@core/offline/outbox.service';

import type { Assignment, Evidence, FeedbackPost } from '../services/assignments-api.service';
import { withPendingEvidences, withPendingFeedback, withPendingWork } from './pending-work.util';

const AT = Date.parse('2026-12-26T15:00:00Z');
const item = (kind: string, more: Partial<OutboxItem> = {}): OutboxItem => ({
  scope: 'a1', kind, label: kind, method: 'POST', path: '', body: {}, refresh: [],
  owner: 'ana:demo', id: `op-${kind}`, at: AT, attempts: 0, ...more,
});
const ASSIGNMENT = {
  id: 'a1', status: 'pending', startedAt: null, completedAt: null, progress: 0, overdue: true, evidencesCount: 0,
  latitude: 4.6, longitude: -74.08,
  tasks: [{ id: 't1', title: 'Limpiar', completed: false }, { id: 't2', title: 'Pintar', completed: false }],
} as unknown as Assignment;
const done = (target: string) => item('task', { target, body: { completed: true } });

describe('trabajo por enviar', () => {
  it('muestra el recorrido completo hecho sin red', () => {
    const queue = [item('start'), done('t1'), item('evidence')];
    expect(withPendingWork(ASSIGNMENT, queue)).toMatchObject({
      status: 'in_progress', startedAt: '2026-12-26T15:00:00.000Z', progress: 50, evidencesCount: 1,
    });
    expect(withPendingWork(ASSIGNMENT, [...queue, done('t2'), item('complete')])).toMatchObject({
      status: 'completed', progress: 100, overdue: false, completedAt: '2026-12-26T15:00:00.000Z',
    });
  });

  it('no cuenta lo rechazado ni lo de otra asignación, y respeta lo que diga el servidor', () => {
    expect(withPendingWork(ASSIGNMENT, [item('start', { error: 'no' }), item('start', { scope: 'b2' })])).toEqual(ASSIGNMENT);
    const cancelled = { ...ASSIGNMENT, status: 'cancelled' } as Assignment;
    expect(withPendingWork(cancelled, [item('start'), item('complete')]).status).toBe('cancelled');
  });

  it('una foto o una observación que ya llegó no se ve dos veces', () => {
    const photo = item('evidence', { body: { latitude: 4.6, longitude: -74.08, accuracy: 5 } });
    const show = (list: Evidence[]) => withPendingEvidences(list, ASSIGNMENT, [photo], () => 'blob:x');
    expect(show([])).toMatchObject([{ id: photo.id, url: 'blob:x', pending: true, metadata: { distanceMeters: '0' } }]);
    expect(show([{ id: 'f1', metadata: { operationId: photo.id } } as unknown as Evidence])).toHaveLength(1);

    const note = item('feedback', { body: { category: 'acceso', comment: 'Cerrado' } });
    const reply = item('reply', { target: note.id, body: { comment: 'Ya abrieron' } });
    const posts = withPendingFeedback([], 'a1', [note, reply], 'Ana');
    expect(posts).toMatchObject([{ comment: 'Cerrado', pending: true, replies: [{ comment: 'Ya abrieron' }] }]);
    expect(withPendingFeedback(posts as FeedbackPost[], 'a1', [note, reply], 'Ana')).toEqual(posts);
  });
});
