'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  authService,
  LoginPayload,
  RegisterPayload,
} from '../services/auth.service';
import { User } from '../types';
import { workspaceInviteAuthPath, workspaceInviteDestination } from './use-workspace-invite-code';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload, inviteCode?: string | null) => Promise<void>;
  register: (payload: RegisterPayload, inviteCode?: string | null) => Promise<void>;
  logout: (inviteCode?: string | null) => Promise<void>;
  updateName: (name: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;

    const initSession = async () => {
      try {
        localStorage.removeItem('taskflow_token');
        localStorage.removeItem('taskflow_user');

        const profile = await authService.getProfile();
        if (isMounted) {
          setUser(profile);
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    initSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (payload: LoginPayload, inviteCode?: string | null) => {
    const data = await authService.login(payload);
    setUser(data.user);
    router.push(workspaceInviteDestination(inviteCode));
  };

  const register = async (payload: RegisterPayload, inviteCode?: string | null) => {
    const data = await authService.register(payload);
    setUser(data.user);
    router.push(workspaceInviteDestination(inviteCode));
  };

  const logout = async (inviteCode?: string | null) => {
    try {
      await authService.logout();
    } catch {
    } finally {
      setUser(null);
      router.push(workspaceInviteAuthPath('/login', inviteCode));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        updateName: async (name) => setUser(await authService.updateProfile(name)),
        changePassword: async (currentPassword, newPassword) => {
          await authService.changePassword(currentPassword, newPassword);
          setUser(null);
          router.replace('/login');
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
