import { create } from "zustand";
import { persist } from "zustand/middleware";

const authBackendOrigin = new URL(
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:50090/api/v1",
).origin;
const authStorageKey = `toolmart-admin-auth:${authBackendOrigin}`;

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      hasHydrated: false,
      sessionExpired: false,
      setAuth: ({ user, accessToken }) =>
        set({
          user,
          accessToken,
          isAuthenticated: true,
          sessionExpired: false,
        }),
      updateUser: (updates) =>
        set((state) => ({ user: { ...state.user, ...updates } })),
      logout: ({ sessionExpired = false } = {}) =>
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
          sessionExpired,
        }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: authStorageKey,
      skipHydration: true,
      partialize: ({ user, accessToken, isAuthenticated }) => ({
        user,
        accessToken,
        isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);
