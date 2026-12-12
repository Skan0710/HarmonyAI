import { create } from 'zustand';
import { apiClient } from '../services/api';

export interface User {
  id: string;
  name: string;
  email: string;
  profilePicture?: string;
  role?: string;
  createdAt: string;
}

interface AuthResponseData {
  success: boolean;
  data: {
    user?: User;
    token?: string;
    requiresVerification?: boolean;
    email?: string;
  };
}

interface UserProfileResponseData {
  success: boolean;
  data: {
    id: string;
    name: string;
    email: string;
    profilePicture?: string;
    role?: string;
    createdAt: string;
  };
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitializing: boolean;
  error: string | null;
  pendingVerificationEmail: string | null;
  login: (credentials: { email: string; password?: string }) => Promise<boolean>;
  register: (userData: { name: string; email: string; password?: string }) => Promise<boolean>;
  verifyEmail: (email: string, code: string) => Promise<boolean>;
  resendVerification: (email: string) => Promise<boolean>;
  forgotPassword: (email: string) => Promise<boolean>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  deleteAccount: (password?: string) => Promise<{ ok: boolean; error?: string }>;
  clearPendingVerification: () => void;
  logout: () => Promise<void>;
  fetchCurrentUser: () => Promise<void>;
  updateUser: (partial: Partial<User>) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isInitializing: true,
  error: null,
  pendingVerificationEmail: null,

  login: async (credentials) => {
    set({ isLoading: true, error: null });
    const response = await apiClient<AuthResponseData>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    if (response.error || !response.data?.data?.user) {
      const needsVerification = response.status === 403 && response.code === 'EMAIL_NOT_VERIFIED';
      set({
        isLoading: false,
        error: response.error || "Couldn't sign you in. Check your email and password.",
        isAuthenticated: false,
        pendingVerificationEmail: needsVerification ? credentials.email.trim().toLowerCase() : null,
      });
      return false;
    }

    const { user, token } = response.data.data;
    if (token) {
      localStorage.setItem('harmonyai_token', token);
    }

    set({
      user,
      isAuthenticated: true,
      isLoading: false,
      isInitializing: false,
      error: null,
      pendingVerificationEmail: null,
    });
    return true;
  },

  register: async (userData) => {
    set({ isLoading: true, error: null });
    const response = await apiClient<AuthResponseData>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });

    if (response.error || !response.data?.data) {
      set({
        isLoading: false,
        error: response.error || "Couldn't create your account. Try again.",
        isAuthenticated: false,
      });
      return false;
    }

    if (response.data.data.requiresVerification) {
      set({
        isLoading: false,
        error: null,
        isAuthenticated: false,
        pendingVerificationEmail: response.data.data.email || userData.email.trim().toLowerCase(),
      });
      return true;
    }

    const { user, token } = response.data.data;
    if (token) {
      localStorage.setItem('harmonyai_token', token);
    }

    set({
      user: user || null,
      isAuthenticated: Boolean(user),
      isLoading: false,
      isInitializing: false,
      error: null,
      pendingVerificationEmail: null,
    });
    return true;
  },

  verifyEmail: async (email, code) => {
    set({ isLoading: true, error: null });
    const response = await apiClient<AuthResponseData>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });

    if (response.error || !response.data?.data?.user) {
      set({
        isLoading: false,
        error: response.error || "Couldn't verify that code. Try again.",
      });
      return false;
    }

    const { user, token } = response.data.data;
    if (token) {
      localStorage.setItem('harmonyai_token', token);
    }

    set({
      user,
      isAuthenticated: true,
      isLoading: false,
      isInitializing: false,
      error: null,
      pendingVerificationEmail: null,
    });
    return true;
  },

  resendVerification: async (email) => {
    set({ isLoading: true, error: null });
    const response = await apiClient<{ success: boolean; message?: string }>('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });

    if (response.error) {
      set({
        isLoading: false,
        error: response.error || "Couldn't resend verification code. Try again.",
      });
      return false;
    }

    set({ isLoading: false, error: null });
    return true;
  },

  forgotPassword: async (email) => {
    set({ isLoading: true, error: null });
    const response = await apiClient<{ success: boolean; message?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });

    if (response.error) {
      set({
        isLoading: false,
        error: response.error || "Couldn't send reset code. Try again.",
      });
      return false;
    }

    set({ isLoading: false, error: null });
    return true;
  },

  resetPassword: async (email, code, newPassword) => {
    set({ isLoading: true, error: null });
    const response = await apiClient<{ success: boolean; message?: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
    });

    if (response.error) {
      set({
        isLoading: false,
        error: response.error || "Couldn't reset password. Try again.",
      });
      return false;
    }

    set({ isLoading: false, error: null });
    return true;
  },

  changePassword: async (currentPassword, newPassword) => {
    const response = await apiClient<{ success: boolean; message?: string }>('/users/me/password', {
      method: 'PUT',
      body: JSON.stringify({
        ...(currentPassword ? { currentPassword } : {}),
        newPassword,
      }),
    });

    if (response.error) {
      return { ok: false, error: response.error };
    }

    return { ok: true };
  },

  deleteAccount: async (password) => {
    const response = await apiClient<{ success: boolean; message?: string }>('/users/me', {
      method: 'DELETE',
      body: JSON.stringify(password ? { password } : {}),
    });

    if (response.error) {
      return { ok: false, error: response.error };
    }

    localStorage.removeItem('harmonyai_token');
    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isInitializing: false,
      error: null,
      pendingVerificationEmail: null,
    });
    return { ok: true };
  },

  clearPendingVerification: () => set({ pendingVerificationEmail: null, error: null }),

  logout: async () => {
    localStorage.removeItem('harmonyai_token');
    await apiClient('/auth/logout', { method: 'POST' });
    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isInitializing: false,
      error: null,
    });
  },

  fetchCurrentUser: async () => {
    set({ isLoading: true });
    const response = await apiClient<UserProfileResponseData>('/users/me');

    if (response.error || !response.data?.data) {
      if (response.status === 401) {
        localStorage.removeItem('harmonyai_token');
      }
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        isInitializing: false,
      });
    } else {
      set({
        user: response.data.data,
        isAuthenticated: true,
        isLoading: false,
        isInitializing: false,
      });
    }
  },

  updateUser: (partial) => {
    const current = get().user;
    if (current) {
      set({ user: { ...current, ...partial } });
    }
  },

  clearError: () => set({ error: null }),
}));
