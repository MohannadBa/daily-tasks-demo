'use client';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { CurrentUser } from '@/types';
import { api } from '@/lib/api';
import { I18nProvider, useT, type Locale } from '@/lib/i18n';
import { FeedbackProvider } from './feedback';

export function Providers({ children, locale }: { children: ReactNode; locale: Locale }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15_000, retry: (count, err) => count < 2 && !(err as { status?: number }).status },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <I18nProvider initialLocale={locale}>
        <RefetchOnLocale />
        <FeedbackProvider>{children}</FeedbackProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

/** Demo data is localised by the mock API: refetch everything when the language changes. */
function RefetchOnLocale() {
  const qc = useQueryClient();
  const { locale } = useT();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void qc.invalidateQueries();
  }, [locale, qc]);
  return null;
}

const MeContext = createContext<CurrentUser | null>(null);

export function MeProvider({ children, fallback }: { children: (me: CurrentUser) => ReactNode; fallback: ReactNode }) {
  const { data } = useQuery({ queryKey: ['me'], queryFn: () => api.auth.me(), staleTime: 60_000 });
  if (!data) return <>{fallback}</>;
  return <MeContext.Provider value={data}>{children(data)}</MeContext.Provider>;
}

export function useMe(): CurrentUser {
  const me = useContext(MeContext);
  if (!me) throw new Error('useMe must be used inside MeProvider');
  return me;
}

/** True for admins and users who manage at least one project. */
export function useIsManager() {
  const me = useMe();
  return me.role === 'ADMIN' || me.managedProjectIds.length > 0;
}
