import React from 'react';
import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';
import { AuthProvider } from '../hooks/use-auth';
import { ThemeProvider } from '../hooks/use-theme';
import { ToastProvider } from '../components/ui/toast';

export const metadata: Metadata = {
  title: 'TaskFlow – Smart Task Management',
  description:
    'Full-stack task management web application built with Next.js, NestJS, and Prisma',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
    >
      <body className="font-sans">
        <ThemeProvider>
          <AuthProvider>
            <ToastProvider>{children}</ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
