import { apiClient } from '../lib/api-client';
import { ProjectDetail, ProjectProgressData, ProjectSummary, WorkspaceDetail, WorkspaceSummary } from '../types';

export interface WorkspaceInvitation {
  email: string;
  code: string;
  expiresAt: string;
  link: string;
  delivery: 'sent' | 'not-configured' | 'failed';
}

export interface WorkspaceAuditEntry {
  id: string;
  action: keyof typeof workspaceAuditLabels;
  subjectId: string | null;
  subject: string;
  details: {
    changes?: { field: string; from?: string | null; to?: string | null }[];
    step?: string;
    completed?: boolean;
    note?: string;
  } | null;
  createdAt: string;
  actor: { name: string } | null;
}

export const workspaceAuditLabels = {
  WORKSPACE_CREATED: 'Created workspace', PROJECT_CREATED: 'Created project', MEMBER_INVITED: 'Invited member',
  MEMBER_JOINED: 'Joined workspace', MEMBER_REMOVED: 'Removed member', TAG_CREATED: 'Created tag',
  TASK_CREATED: 'Created task', TASK_UPDATED: 'Updated task', TASK_DELETED: 'Deleted task',
  COMMENT_ADDED: 'Added comment', SUBTASK_CREATED: 'Added checklist step',
  SUBTASK_UPDATED: 'Updated checklist step', SUBTASK_DELETED: 'Deleted checklist step',
};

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

  async getAudit(id: string, cursor?: string) {
    const { data } = await apiClient.get<{ entries: WorkspaceAuditEntry[]; nextCursor: string | null }>(
      `/workspaces/${id}/audit`, { params: { cursor } },
    );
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
