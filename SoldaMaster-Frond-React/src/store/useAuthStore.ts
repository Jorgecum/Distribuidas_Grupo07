import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { EntidadResponse, LoginResponse } from '@/types/api';
import { normalizeRole } from '@/constants/roles';

interface AuthState {
  idUsuario: number | null;
  entidad: EntidadResponse | null;
  nombreRol: string | null;
  /** JWT entregado por POST /auth/login. */
  token: string | null;
  /** Bloquea el render hasta que AsyncStorage termina de rehidratar. */
  hydrated: boolean;
  setSession: (session: LoginResponse) => void;
  clearSession: () => void;
  hasRole: (...roles: string[]) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      idUsuario: null,
      entidad: null,
      nombreRol: null,
      token: null,
      hydrated: false,

      setSession: ({ idUsuario, entidad, nombreRol, token }) =>
        set({ idUsuario, entidad, nombreRol, token }),

      clearSession: () =>
        set({
          idUsuario: null,
          entidad: null,
          nombreRol: null,
          token: null,
        }),

      hasRole: (...roles) => {
        const role = normalizeRole(get().nombreRol);
        return role !== null && roles.includes(role);
      },
    }),
    {
      name: 'solda_auth',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        idUsuario: state.idUsuario,
        entidad: state.entidad,
        nombreRol: state.nombreRol,
        token: state.token,
      }),
      onRehydrateStorage: () => (state, error) => {
        // Sesiones guardadas por la app anterior no tienen token: se descartan.
        if (error || !state?.token || state.idUsuario === null) {
          useAuthStore.setState({
            idUsuario: null,
            entidad: null,
            nombreRol: null,
            token: null,
            hydrated: true,
          });
          return;
        }
        useAuthStore.setState({ hydrated: true });
      },
    },
  ),
);

export const selectIsAuthenticated = (state: AuthState) =>
  state.idUsuario !== null && state.token !== null;
