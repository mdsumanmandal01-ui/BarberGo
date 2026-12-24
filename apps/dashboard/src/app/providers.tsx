import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../stores/auth-store';

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <BrowserRouter>
      <AuthProvider>{children}</AuthProvider>
    </BrowserRouter>
  );
}
