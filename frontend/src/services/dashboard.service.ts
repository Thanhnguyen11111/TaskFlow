import { apiClient } from '../lib/api-client';
import { DashboardAnalytics, DashboardStats } from '../types';

export const dashboardService = {
  async getStats(): Promise<DashboardStats> {
    const res = await apiClient.get<DashboardStats>('/dashboard/stats');
    return res.data;
  },
  async getAnalytics(): Promise<DashboardAnalytics> {
    const { data } = await apiClient.get<DashboardAnalytics>('/dashboard/analytics', {
      params: { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    });
    return data;
  },
};
