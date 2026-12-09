'use client';

import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { apiClient } from '../lib/api-client';

export interface TaskChange {
  projectId: string | null;
  taskIds: string[];
}

interface Callbacks {
  onReady?: () => void;
  onTasks?: (event: TaskChange) => void;
  onWorkspace?: (event: { projectMetadataChanged: boolean }) => void;
  onRevoked?: () => void;
}

export function useWorkspaceRealtime(workspaceId: string | undefined, callbacks: Callbacks, enabled = true) {
  const [connected, setConnected] = useState(false);
  const listeners = useRef(callbacks);
  listeners.current = callbacks;

  useEffect(() => {
    if (!enabled) return;
    const api = new URL(apiClient.defaults.baseURL ?? '/api', window.location.origin);
    const socket = io(api.origin, {
      path: `${api.pathname.replace(/\/$/, '')}/socket.io`,
      transports: ['websocket'],
      withCredentials: true,
      auth: { workspaceId },
      autoConnect: false,
    });
    let active = true;
    let recoveredSession = false;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const reconnect = () => {
      clearTimeout(retry);
      retry = setTimeout(() => { if (active) socket.connect(); }, 1000);
    };

    socket.on('ready', () => {
      recoveredSession = false;
      setConnected(true);
      listeners.current.onReady?.();
    });
    socket.on('tasks:changed', (event: TaskChange) => listeners.current.onTasks?.(event));
    socket.on('workspace:changed', (event) => listeners.current.onWorkspace?.(event));
    socket.on('workspace:revoked', () => {
      socket.disconnect();
      listeners.current.onRevoked?.();
    });
    socket.on('disconnect', (reason) => {
      setConnected(false);
      if (reason === 'io server disconnect') reconnect();
    });
    socket.on('connect_error', async (error) => {
      setConnected(false);
      const code = (error as Error & { data?: { code?: string } }).data?.code;
      if (code === 'WORKSPACE_UNAVAILABLE') listeners.current.onRevoked?.();
      if (code === 'TRY_AGAIN') reconnect();
      if (code !== 'AUTH_REQUIRED' || recoveredSession) return;
      recoveredSession = true;
      try {
        await apiClient.get('/auth/profile');
        if (active) socket.connect();
      } catch {
        // The API client handles an expired login.
      }
    });
    setConnected(false);
    socket.connect();
    return () => {
      active = false;
      clearTimeout(retry);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [workspaceId, enabled]);

  return connected;
}
