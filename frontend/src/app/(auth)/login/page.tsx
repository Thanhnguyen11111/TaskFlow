'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAuth } from '../../../hooks/use-auth';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { useToast } from '../../../components/ui/toast';
import { getErrorMessage } from '../../../lib/api-client';
import { useWorkspaceInviteCode, workspaceInviteAuthPath } from '../../../hooks/use-workspace-invite-code';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const inviteCode = useWorkspaceInviteCode();
  const toast = useToast();
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    try {
      setIsLoading(true);
      await login(data, inviteCode);
      toast.success('Welcome back!');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
          Sign in to your account
        </h3>
        <p className="text-xs text-[var(--ink-3)] mt-1">
          Enter your credentials below to access your tasks.
        </p>
      </div>

      <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Email address"
          type="email"
          placeholder="name@example.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button
          type="submit"
          variant="accent"
          className="w-full mt-2"
          disabled={inviteCode === undefined}
          isLoading={isLoading}
        >
          Sign In
        </Button>
      </form>

      <div className="pt-4 border-t border-[var(--edge)] text-center text-xs text-[var(--ink-3)]">
        Don&apos;t have an account?{' '}
        <Link
          href={workspaceInviteAuthPath('/register', inviteCode)}
          className="font-bold text-[var(--yellow)] hover:underline"
        >
          Create one now
        </Link>
      </div>
    </div>
  );
}
