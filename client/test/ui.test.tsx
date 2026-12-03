import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { Briefcase } from 'lucide-react';
import { useThemeStore } from '../src/store/useThemeStore';
import { useAuthStore } from '../src/store/useAuthStore';
import { MetricCard } from '../src/components/MetricCard';
import { StatusPill } from '../src/components/StatusPill';
import { LandingPage } from '../src/pages/LandingPage';
import { LoginPage } from '../src/pages/LoginPage';
import { RegisterPage } from '../src/pages/RegisterPage';
import { BillingPage } from '../src/pages/BillingPage';

describe('Frontend Stores, Components & UI Screens', () => {
  beforeEach(() => {
    useThemeStore.getState().setTheme('dark');
    useAuthStore.getState().logout();
  });

  it('toggles theme mode cleanly between dark and light in useThemeStore', () => {
    expect(useThemeStore.getState().theme).toBe('dark');
    useThemeStore.getState().toggleTheme();
    expect(useThemeStore.getState().theme).toBe('light');
    useThemeStore.getState().toggleTheme();
    expect(useThemeStore.getState().theme).toBe('dark');
  });

  it('sets and clears authenticated user session in useAuthStore', () => {
    useAuthStore.getState().setAuth(
      {
        id: 'user-1',
        fullName: 'Alex Rivera',
        email: 'alex@example.com',
        role: 'candidate',
        subscriptionTier: 'pro',
      },
      'jwt-token-123'
    );

    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.email).toBe('alex@example.com');

    useAuthStore.getState().logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('renders MetricCard and StatusPill including manual_handoff state', () => {
    const cardHtml = renderToString(
      <MetricCard
        label="Verified Submissions"
        value={42}
        subtext="Last 30 days"
        icon={Briefcase}
        color="emerald"
      />
    );
    expect(cardHtml).toContain('Verified Submissions');
    expect(cardHtml).toContain('42');

    const handoffHtml = renderToString(<StatusPill status="manual_handoff" />);
    expect(handoffHtml).toContain('manual handoff');
  });

  it('renders Landing, Login, Register, and Billing pages cleanly without runtime errors', () => {
    const landingHtml = renderToString(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(landingHtml).toContain('AutoApply AI');

    const loginHtml = renderToString(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
    expect(loginHtml).toContain('Sign In');

    const registerHtml = renderToString(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );
    expect(registerHtml).toContain('Create Account');

    const billingHtml = renderToString(
      <MemoryRouter>
        <BillingPage />
      </MemoryRouter>
    );
    expect(billingHtml).toContain('Starter Candidate');
    expect(billingHtml).toContain('Pro Autonomous Hunter');
  });
});
