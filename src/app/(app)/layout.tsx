'use client';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { Spinner } from '@/components/ui';
import { demoSession } from '@/lib/mock/api';

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Demo "session": pick a persona on the sign-in screen first.
    // The Features page is public: open it as the manager persona when nobody is signed in.
    if (!demoSession.current() && pathname.startsWith('/features')) demoSession.signIn('u_noura');
    if (!demoSession.current()) router.replace('/login');
    else setReady(true);
  }, [router, pathname]);
  if (!ready) return <Spinner />;
  return (
    <AppShell>
      <Suspense fallback={<Spinner />}>{children}</Suspense>
    </AppShell>
  );
}
