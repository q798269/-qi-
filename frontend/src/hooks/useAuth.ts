import { create } from "zustand";
import { persist } from "zustand/middleware";
import { authApi } from "@/api";
import { setToken } from "@/api/client";
import type { AuthMe } from "@/api/types";

type AuthState = {
  user: AuthMe | null;
  hydrating: boolean;
  setSession: (token: string, user: AuthMe) => void;
  logout: () => void;
  refresh: () => Promise<void>;
};

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      hydrating: true,
      setSession: (token, user) => {
        setToken(token);
        set({ user, hydrating: false });
      },
      logout: () => {
        setToken(null);
        set({ user: null });
      },
      refresh: async () => {
        try {
          const me = await authApi.me();
          set({ user: me, hydrating: false });
        } catch {
          setToken(null);
          set({ user: null, hydrating: false });
        }
      },
    }),
    { name: "vs-auth", partialize: (s) => ({ user: s.user }) },
  ),
);
