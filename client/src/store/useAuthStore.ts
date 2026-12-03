import { create } from 'zustand';
import { api } from '../lib/api';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: string;
  subscriptionTier: string;
  organizationId?: string;
  avatarUrl?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

const safeGetStorage = (key: string): string | null =>
  typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;

export const useAuthStore = create<AuthState>((set) => ({
  user: JSON.parse(safeGetStorage('autoapply_user') || 'null'),
  token: safeGetStorage('autoapply_token') || null,
  isAuthenticated: !!safeGetStorage('autoapply_token'),
  isLoading: true,

  setAuth: (user, token) => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('autoapply_user', JSON.stringify(user));
      localStorage.setItem('autoapply_token', token);
    }
    set({ user, token, isAuthenticated: true, isLoading: false });
  },

  logout: () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('autoapply_user');
      localStorage.removeItem('autoapply_token');
    }
    set({ user: null, token: null, isAuthenticated: false, isLoading: false });
  },

  checkAuth: async () => {
    const token = safeGetStorage('autoapply_token');
    if (!token) {
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
      return;
    }

    try {
      const res = await api.get('/auth/me');
      set({ user: res.data.user, isAuthenticated: true, isLoading: false });
    } catch {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('autoapply_user');
        localStorage.removeItem('autoapply_token');
      }
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
    }
  },
}));

