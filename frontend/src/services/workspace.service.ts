import { apiClient } from '../lib/api-client';
import { ProjectDetail, ProjectProgressData, ProjectSummary, WorkspaceDetail, WorkspaceSummary } from '../types';

export interface WorkspaceInvitation {
  email: string;
  code: string;
  expiresAt: string;
  link: string;
  delivery: 'sent' | 'not-configured' | 'failed';
}

export const workspaceService = {
  async list() {
    const { data } = await apiClient.get<WorkspaceSummary[]>('/workspaces');
    return data;
  },

  async create(name: string) {
    const { data } = await apiClient.post<Pick<WorkspaceSummary, 'id' | 'name'>>('/workspaces', { name });
    return data;
  },

  async join(code: string) {
    const { data } = await apiClient.post<{ workspaceId: string }>('/workspaces/join', { code });
    return data;
  },

  async get(id: string) {
    const { data } = await apiClient.get<WorkspaceDetail>(`/workspaces/${id}`);
    return data;
  },

  async createProject(id: string, name: string, description: string) {
    const { data } = await apiClient.post<ProjectSummary>(`/workspaces/${id}/projects`, { name, description });
    return data;
  },

  async getProject(id: string, projectId: string) {
    const { data } = await apiClient.get<ProjectDetail>(`/workspaces/${id}/projects/${projectId}`);
    return data;
  },

  async getProjectProgress(id: string, projectId: string) {
    const { data } = await apiClient.get<ProjectProgressData>(`/workspaces/${id}/projects/${projectId}/progress`);
    return data;
  },

  async invite(id: string, email: string) {
    const { data } = await apiClient.post<WorkspaceInvitation>(`/workspaces/${id}/invitations`, { email });
    return data;
  },

  async removeMember(id: string, memberId: string) {
    await apiClient.delete(`/workspaces/${id}/members/${memberId}`);
  },
};
