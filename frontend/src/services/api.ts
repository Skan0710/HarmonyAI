import { API_CONFIG } from '../config/api';

export interface ApiResponse<T = unknown> {
  data?: T;
  error?: string;
  code?: string;
  status: number;
}

export const apiClient = async <T = unknown>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> => {
  const url = `${API_CONFIG.baseURL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const token = typeof window !== 'undefined' ? localStorage.getItem('harmonyai_token') : null;

  try {
    const response = await fetch(url, {
      ...options,
      credentials: 'include',
      headers: {
        ...API_CONFIG.headers,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      if (response.status === 401 && typeof window !== 'undefined' && endpoint === '/users/me') {
        localStorage.removeItem('harmonyai_token');
      }

      let errorMessage = data?.message || "That didn't work. Try again.";
      if (response.status === 401) {
        errorMessage = data?.message || "You've been signed out. Sign in again.";
      } else if (response.status === 403) {
        errorMessage = data?.message || "You don't have access to this.";
      } else if (response.status >= 500) {
        errorMessage = "Something went wrong on our end. Try again in a minute.";
      }

      return {
        error: errorMessage,
        code: data?.code,
        status: response.status,
      };
    }

    return {
      data: data as T,
      status: response.status,
    };
  } catch {
    return {
      // The browser's own text ("Failed to fetch") means nothing to a listener.
      error: "Can't reach HarmonyAI. Check your connection and try again.",
      status: 500,
    };
  }
};
