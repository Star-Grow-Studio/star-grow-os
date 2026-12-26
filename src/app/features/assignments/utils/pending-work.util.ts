import type { OutboxItem } from '@core/offline/outbox.service';

import type { Assignment, Evidence, FeedbackCategory, FeedbackPost } from '../services/assignments-api.service';
import { distanceMeters } from './geo.util';

/** Lo que hizo el colaborador y el servidor aún no refleja, puesto encima de lo último consultado. */
const pendingOf = (items: readonly OutboxItem[], id: string) =>
  items.filter((item) => item.scope === id && !item.error);

const isoOf = (item: OutboxItem) => new Date(item.at).toISOString();

export function withPendingWork(assignment: Assignment, items: readonly OutboxItem[]): Assignment {
  let next = assignment;
  for (const item of pendingOf(items, assignment.id)) {
    if (item.kind === 'start' && next.status === 'pending') {
      next = { ...next, status: 'in_progress', startedAt: isoOf(item) };
    } else if (item.kind === 'task' && next.status === 'in_progress') {
      const completed = item.body['completed'] === true;
      const tasks = next.tasks.map((task) => (task.id === item.target ? { ...task, completed } : task));
      const done = tasks.filter((task) => task.completed).length;
      next = { ...next, tasks, progress: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
    } else if (item.kind === 'evidence' && !item.sent) {
      next = { ...next, evidencesCount: next.evidencesCount + 1 };
    } else if (item.kind === 'complete' && next.status === 'in_progress') {
      next = {
        ...next,
        status: 'completed',
        completedAt: isoOf(item),
        progress: 100,
        overdue: false,
        hasNonCompliance: false,
      };
    }
  }
  return next;
}

export function withPendingEvidences<T extends Evidence>(
  evidences: readonly T[],
  site: Assignment | null,
  items: readonly OutboxItem[],
  urlOf: (item: OutboxItem) => string,
): readonly (T | (Evidence & { latitude: number; longitude: number }))[] {
  if (!site) return evidences;
  const pending = pendingOf(items, site.id)
    .filter((item) => item.kind === 'evidence' && !evidences.some((e) => e.metadata['operationId'] === item.id))
    .map((item) => {
      const latitude = Number(item.body['latitude']);
      const longitude = Number(item.body['longitude']);
      const distance = distanceMeters(site.latitude ?? latitude, site.longitude ?? longitude, latitude, longitude);
      return {
        id: item.id,
        url: urlOf(item),
        fileName: 'Foto por enviar',
        sizeBytes: item.photo?.size ?? 0,
        createdAt: isoOf(item),
        metadata: { distanceMeters: String(Math.round(distance)) },
        latitude,
        longitude,
        pending: true,
      };
    });
  return pending.length ? [...evidences, ...pending] : evidences;
}

export function withPendingFeedback(
  posts: readonly FeedbackPost[],
  assignmentId: string,
  items: readonly OutboxItem[],
  authorName: string,
): readonly FeedbackPost[] {
  return pendingOf(items, assignmentId).reduce<readonly FeedbackPost[]>((all, item) => {
    const entry = {
      id: item.id,
      comment: String(item.body['comment'] ?? ''),
      createdAt: isoOf(item),
      authorName,
      authorRole: null,
      pending: true,
    };
    if (item.kind === 'reply') {
      return all.map((post) =>
        post.id === item.target && !post.replies.some((reply) => reply.id === item.id)
          ? { ...post, replies: [...post.replies, entry] }
          : post,
      );
    }
    if ((item.kind !== 'feedback' && item.kind !== 'complete') || all.some((post) => post.id === item.id)) return all;
    const category = item.kind === 'complete' ? 'finalizacion' : (item.body['category'] as FeedbackCategory);
    return [{ ...entry, category, replies: [] }, ...all];
  }, posts);
}
