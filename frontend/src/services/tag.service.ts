import { apiClient } from '../lib/api-client';
import { Tag } from '../types';

export interface CreateTagPayload {
  name: string;
  color?: string;
}

export const tagService = {
  async getTags(): Promise<Tag[]> {
    const res = await apiClient.get<Tag[]>('/tags');
    return res.data;
  },

  async createTag(payload: CreateTagPayload): Promise<Tag> {
    const res = await apiClient.post<Tag>('/tags', payload);
    return res.data;
  },

  async deleteTag(id: string): Promise<{ message: string; id: string }> {
    const res = await apiClient.delete<{ message: string; id: string }>(
      `/tags/${id}`,
    );
    return res.data;
  },

  async updateTag(id: string, payload: CreateTagPayload): Promise<Tag> {
    const { data } = await apiClient.patch<Tag>(`/tags/${id}`, payload);
    return data;
  },
};
