import { apiClient } from '../lib/api-client';
import { NotificationPage } from '../types';

export const notificationService = {
  async list(page: number) {
    const { data } = await apiClient.get<NotificationPage>('/notifications', { params: { page } });
    return data;
  },

  async setRead(id: string, read: boolean) {
    await apiClient.patch(`/notifications/${id}`, { read });
  },

  async markAllRead() {
    await apiClient.patch('/notifications/read-all');
  },
};
