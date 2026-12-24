// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../../apps/dashboard/src/features/authentication/LoginPage';
import { AuthProvider } from '../../apps/dashboard/src/stores/auth-store';

describe('Dashboard workflows', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders login form and submits credentials', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const urlStr = String(url);
      if (urlStr.endsWith('/auth/me')) {
        return new Response(JSON.stringify({ error: { message: 'Unauthorized' } }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (urlStr.endsWith('/auth/login')) {
        return new Response(
          JSON.stringify({
            user: {
              id: 'u1',
              email: 'owner@barbergo.local',
              name: 'Owner',
              accountId: 'a1',
              accountName: 'Acme',
              createdAt: new Date().toISOString(),
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Sign in to BarberGo')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'owner@barbergo.local' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'BarberGoDev!2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login'),
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
