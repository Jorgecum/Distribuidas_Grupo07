import axios, { AxiosError, AxiosInstance } from 'axios';

import { useAuthStore } from '@/store/useAuthStore';

const RAW_BASE_URL = process.env.EXPO_PUBLIC_API_URL;

if (!RAW_BASE_URL) {
  throw new Error(
    'EXPO_PUBLIC_API_URL no está definida. Copia .env.example a .env y reinicia Expo.',
  );
}

const BASE_URL = RAW_BASE_URL.replace(/\/$/, '');

/** La API nueva exige JWT en todas las rutas salvo /auth/login. */
export const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  const isLogin = config.url?.includes('/auth/login') ?? false;

  if (token && !isLogin) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly path?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * El backend nuevo enmascara muchos errores de negocio como 403 porque el
 * error dispatch vuelve a pasar por Spring Security. Para no cerrar sesión por
 * un error de validación, comprobamos el token contra un endpoint autenticado.
 */
async function tokenStillValid(token: string | null): Promise<boolean> {
  if (!token) return false;
  try {
    const response = await fetch(`${BASE_URL}/categoria`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.status !== 401 && response.status !== 403;
  } catch {
    return false;
  }
}

/**
 * La API nueva protege todo con Spring Security y responde 403 cuando falta el
 * token, expiró o las credenciales son incorrectas.
 */
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const path = error.config?.url;
    const status = error.response?.status ?? 0;
    const isLogin = path?.includes('/auth/login') ?? false;

    if (status === 401 || status === 403) {
      if (!isLogin) {
        const valid = await tokenStillValid(useAuthStore.getState().token);

        if (!valid) {
          // Token ausente/expirado: cerramos la sesión local para que
          // Stack.Protected devuelva al login.
          useAuthStore.getState().clearSession();
          return Promise.reject(
            new ApiError(
              'Tu sesión expiró o no es válida. Inicia sesión de nuevo.',
              status,
              path,
            ),
          );
        }

        // 403 con token válido: el backend enmascaró un error de negocio.
        return Promise.reject(
          new ApiError(
            'No se pudo completar la operación. Revisa los datos e inténtalo de nuevo.',
            status,
            path,
          ),
        );
      }

      return Promise.reject(
        new ApiError('Usuario o contraseña incorrectos.', status, path),
      );
    }

    if (status >= 500) {
      return Promise.reject(
        new ApiError(
          'El servidor no pudo completar la operación. Inténtalo de nuevo.',
          status,
          path,
        ),
      );
    }

    if (status > 0) {
      return Promise.reject(
        new ApiError('Revisa los datos enviados e inténtalo de nuevo.', status, path),
      );
    }

    if (error.code === 'ECONNABORTED') {
      return Promise.reject(
        new ApiError('Tiempo de espera agotado. Comprueba la conexión con el servidor.', 0, path),
      );
    }

    return Promise.reject(
      new ApiError(
        'No se pudo conectar con el servidor. Verifica la URL y la red.',
        0,
        path,
      ),
    );
  },
);
