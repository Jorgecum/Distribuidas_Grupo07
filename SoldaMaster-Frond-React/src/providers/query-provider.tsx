import { useEffect, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { selectIsAuthenticated, useAuthStore } from '@/store/useAuthStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const REALTIME_EVENTS = new Set([
  'VENTA_CREADA',
  'STOCK_ACTUALIZADO',
  'COMPRA_REGISTRADA',
  'PAGO_REGISTRADO',
  'CLIENTE_ACTUALIZADO',
]);

function useRealtimeSse(enabled: boolean) {
  useEffect(() => {
    const rawBaseUrl = process.env.EXPO_PUBLIC_API_URL;
    if (!enabled || !rawBaseUrl) return;

    const streamUrl = `${rawBaseUrl.replace(/\/$/, '')}/eventos/stream`;
    let active = true;
    let xhr: XMLHttpRequest | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (!active) return;
      let cursor = 0;
      xhr = new XMLHttpRequest();
      xhr.open('GET', streamUrl, true);
      xhr.setRequestHeader('Accept', 'text/event-stream');

      xhr.onprogress = () => {
        if (!active || !xhr) return;
        const chunk = xhr.responseText.slice(cursor);
        cursor = xhr.responseText.length;
        for (const line of chunk.split(/\r?\n/)) {
          if (line.startsWith('data:')) {
            const eventName = line.slice(5).trim();
            if (REALTIME_EVENTS.has(eventName)) {
              void queryClient.invalidateQueries();
            }
          }
        }
      };

      const scheduleReconnect = () => {
        if (!active) return;
        retryTimer = setTimeout(connect, 3000);
      };

      xhr.onerror = scheduleReconnect;
      xhr.onloadend = scheduleReconnect;
      xhr.send();
    };

    connect();

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      if (xhr) {
        xhr.onprogress = null;
        xhr.onerror = null;
        xhr.onloadend = null;
        xhr.abort();
      }
    };
  }, [enabled]);
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const isAuthenticated = useAuthStore(selectIsAuthenticated);
  useRealtimeSse(isAuthenticated);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
