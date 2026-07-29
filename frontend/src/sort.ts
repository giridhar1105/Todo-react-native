// Smart sort algorithm: mix of completion, priority and deadline.
import { Task } from './api';

const PRIORITY_WEIGHT: Record<string, number> = { high: 3, medium: 2, low: 1 };

export function smartSort(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    // 1. Incomplete tasks first
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    // 2. Higher priority first
    const pa = PRIORITY_WEIGHT[a.priority] ?? 0;
    const pb = PRIORITY_WEIGHT[b.priority] ?? 0;
    if (pa !== pb) return pb - pa;
    // 3. Nearer deadline first (tasks without deadline go to bottom)
    const da = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
    const db = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
    if (da !== db) return da - db;
    // 4. Fallback: most recently created first
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}
