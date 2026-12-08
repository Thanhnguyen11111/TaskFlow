import { apiClient } from '../lib/api-client';
import {
  CreateTaskInput,
  QueryTaskParams,
  Subtask,
  Task,
  TaskActivity,
  TaskListResponse,
  TaskStatus,
  UpdateTaskInput,
} from '../types';

export const TASKS_CHANGED = 'taskflow:tasks-changed';

function taskParams(params: QueryTaskParams) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== ''));
}

function tasksChanged() {
  window.dispatchEvent(new Event(TASKS_CHANGED));
}

export const taskService = {
  async getTasks(params: QueryTaskParams = {}): Promise<TaskListResponse> {
    const res = await apiClient.get<TaskListResponse>('/tasks', {
      params: taskParams(params),
    });
    return res.data;
  },

  async exportTasks(params: QueryTaskParams = {}): Promise<Task[]> {
    const { data } = await apiClient.get<Task[]>('/tasks/export', { params: taskParams(params) });
    return data;
  },

  async getActivity(id: string): Promise<TaskActivity[]> {
    const { data } = await apiClient.get<TaskActivity[]>(`/tasks/${id}/activity`);
    return data;
  },

  async addNote(id: string, message: string): Promise<TaskActivity> {
    const { data } = await apiClient.post<TaskActivity>(`/tasks/${id}/notes`, { message });
    return data;
  },

  async bulkStatus(ids: string[], status: TaskStatus, projectId?: string) {
    await apiClient.patch('/tasks/bulk/status', { ids, status, projectId });
    tasksChanged();
  },

  async bulkDelete(ids: string[], projectId?: string) {
    await apiClient.post('/tasks/bulk/delete', { ids, projectId });
    tasksChanged();
  },

  async getTaskById(id: string): Promise<Task> {
    const res = await apiClient.get<Task>(`/tasks/${id}`);
    return res.data;
  },

  async createTask(input: CreateTaskInput): Promise<Task> {
    const res = await apiClient.post<Task>('/tasks', input);
    tasksChanged();
    return res.data;
  },

  async updateTask(id: string, input: UpdateTaskInput): Promise<Task> {
    const res = await apiClient.patch<Task>(`/tasks/${id}`, input);
    tasksChanged();
    return res.data;
  },

  async updateStatus(id: string, status: TaskStatus): Promise<Task> {
    const res = await apiClient.patch<Task>(`/tasks/${id}/status`, { status });
    tasksChanged();
    return res.data;
  },

  async deleteTask(id: string): Promise<{ message: string; id: string }> {
    const res = await apiClient.delete<{ message: string; id: string }>(
      `/tasks/${id}`,
    );
    tasksChanged();
    return res.data;
  },

  async addSubtask(taskId: string, title: string): Promise<Subtask> {
    const res = await apiClient.post<Subtask>(`/tasks/${taskId}/subtasks`, {
      title,
    });
    return res.data;
  },

  async updateSubtask(
    taskId: string,
    subtaskId: string,
    payload: { title?: string; isCompleted?: boolean },
  ): Promise<Subtask> {
    const res = await apiClient.patch<Subtask>(
      `/tasks/${taskId}/subtasks/${subtaskId}`,
      payload,
    );
    return res.data;
  },

  async deleteSubtask(
    taskId: string,
    subtaskId: string,
  ): Promise<{ message: string; id: string }> {
    const res = await apiClient.delete<{ message: string; id: string }>(
      `/tasks/${taskId}/subtasks/${subtaskId}`,
    );
    return res.data;
  },
};
