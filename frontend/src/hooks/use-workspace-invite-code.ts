'use client';

import { useEffect, useState } from 'react';

function inviteFragment(code?: string | null) {
  return typeof code === 'string' && /^[A-Za-z0-9_-]{43}$/.test(code) ? `#invite=${code}` : '';
}

export function workspaceInviteDestination(code?: string | null) {
  const fragment = inviteFragment(code);
  return fragment ? `/accept-invite${fragment}` : '/dashboard';
}

export function workspaceInviteAuthPath(route: '/login' | '/register', code?: string | null) {
  return route + inviteFragment(code);
}

export function useWorkspaceInviteCode() {
  const [code, setCode] = useState<string | null>();
  useEffect(() => {
    const readFragment = () => {
      const value = new URLSearchParams(window.location.hash.slice(1)).get('invite');
      setCode(inviteFragment(value) ? value : null);
    };
    readFragment();
    window.addEventListener('hashchange', readFragment);
    return () => window.removeEventListener('hashchange', readFragment);
  }, []);
  return code;
}
