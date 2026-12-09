import { apiClient } from '../lib/api-client';

export interface TaskSuggestion {
  subtasks: string[];
  dueDate: string;
  deadlineReason: string;
}

export async function suggestTask(title: string, description: string, signal: AbortSignal) {
  const { data } = await apiClient.post<TaskSuggestion>('/task-assistant/suggest', {
    title,
    description,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }, { signal });
  return data;
}
