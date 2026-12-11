import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '@/lib/api';

interface User {
  id: string;
  email: string;
  fullName: string;
  role: string;
  phone?: string;
  avatar?: string;
  sipExtension?: string;
  isActive?: boolean;
  salary?: number;
  kpiSettings?: { bonusPerLead?: number; [key: string]: any };
  createdAt?: string;
  updatedAt?: string;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  userPanelLogin: (login: string, password: string) => Promise<void>;
  logout: () => void;
  checkAuth: () => Promise<void>;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: true,

      login: async (email: string, password: string) => {
        try {
          const response = await authApi.login({ email, password });
          const { accessToken, refreshToken, user } = response.data;

          localStorage.setItem('access_token', accessToken);
          localStorage.setItem('refresh_token', refreshToken);

          set({ user, isAuthenticated: true, isLoading: false });
        } catch (error: any) {
          const message =
            error.response?.data?.message || "Email yoki parol noto'g'ri";
          throw new Error(message);
        }
      },

      userPanelLogin: async (login: string, password: string) => {
        try {
          const response = await authApi.userPanelLogin({ login, password });
          const { accessToken, refreshToken, user } = response.data;

          localStorage.setItem('access_token', accessToken);
          localStorage.setItem('refresh_token', refreshToken);

          set({ user, isAuthenticated: true, isLoading: false });
        } catch (error: any) {
          const message =
            error.response?.data?.message || "Login yoki parol noto'g'ri";
          throw new Error(message);
        }
      },

      logout: () => {
        const isImpersonate = sessionStorage.getItem('is_impersonate');
        if (isImpersonate) {
          sessionStorage.removeItem('access_token');
          sessionStorage.removeItem('refresh_token');
          sessionStorage.removeItem('is_impersonate');
        } else {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
        }
        set({ user: null, isAuthenticated: false, isLoading: false });
      },

      checkAuth: async () => {
        const isImpersonate = sessionStorage.getItem('is_impersonate');
        const token = isImpersonate
          ? sessionStorage.getItem('access_token')
          : localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
        if (!token) {
          set({ isAuthenticated: false, isLoading: false });
          return;
        }

        try {
          const response = await authApi.getProfile();
          set({ user: response.data, isAuthenticated: true, isLoading: false });
        } catch {
          if (isImpersonate) {
            sessionStorage.removeItem('access_token');
            sessionStorage.removeItem('refresh_token');
            sessionStorage.removeItem('is_impersonate');
          } else {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
          }
          set({ user: null, isAuthenticated: false, isLoading: false });
        }
      },
      setUser: (user: User) => {
        set({ user });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => {
        // Don't persist impersonated session to localStorage
        if (typeof window !== 'undefined' && sessionStorage.getItem('is_impersonate')) {
          return {};
        }
        return {
          user: state.user,
          isAuthenticated: state.isAuthenticated,
        };
      },
    },
  ),
);

interface ThemeState {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: 'dark',

      toggleTheme: () => {
        const newTheme = get().theme === 'light' ? 'dark' : 'light';
        set({ theme: newTheme });
      },

      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'theme-storage',
    },
  ),
);

interface SidebarState {
  isOpen: boolean;
  isCollapsed: boolean;
  toggle: () => void;
  open: () => void;
  close: () => void;
  toggleCollapse: () => void;
}

export const useSidebarStore = create<SidebarState>()(
  persist(
    (set, get) => ({
      isOpen: false,
      isCollapsed: false,

      toggle: () => set({ isOpen: !get().isOpen }),
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      toggleCollapse: () => set({ isCollapsed: !get().isCollapsed }),
    }),
    {
      name: 'sidebar-storage',
      partialize: (state) => ({ isCollapsed: state.isCollapsed }),
    },
  ),
);
