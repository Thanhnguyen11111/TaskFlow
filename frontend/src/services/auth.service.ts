import { apiClient } from '../lib/api-client';
import { User } from '../types';

export interface AuthResponse {
  user: User;
}

export interface RegisterPayload {
  email: string;
  password: string;
  name: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/register', payload);
    return res.data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/login', payload);
    return res.data;
  },

  async refresh(): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/refresh');
    return res.data;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  async getProfile(): Promise<User> {
    const res = await apiClient.get<User>('/auth/profile');
    return res.data;
  },

  async updateProfile(name: string): Promise<User> {
    const { data } = await apiClient.patch<User>('/auth/profile', { name });
    return data;
  },

  async changePassword(currentPassword: string, newPassword: string) {
    await apiClient.patch('/auth/password', { currentPassword, newPassword });
  },
};
