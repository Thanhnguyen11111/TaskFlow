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

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters long'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
});

type RegisterFormData = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const inviteCode = useWorkspaceInviteCode();
  const toast = useToast();
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterFormData) => {
    try {
      setIsLoading(true);
      await registerUser(data, inviteCode);
      toast.success('Account created successfully!');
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
          Create an account
        </h3>
        <p className="text-xs text-[var(--ink-3)] mt-1">
          Start managing your tasks efficiently today.
        </p>
      </div>

      <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Full Name"
          type="text"
          placeholder="Alex Morgan"
          error={errors.name?.message}
          {...register('name')}
        />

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
          placeholder="Minimum 6 characters"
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
          Create Account
        </Button>
      </form>

      <div className="pt-4 border-t border-[var(--edge)] text-center text-xs text-[var(--ink-3)]">
        Already have an account?{' '}
        <Link
          href={workspaceInviteAuthPath('/login', inviteCode)}
          className="font-bold text-[var(--yellow)] hover:underline"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
