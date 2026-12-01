'use client';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight, ShieldCheck, Sparkles, UserRound, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { AuthLayout } from '@/components/auth-layout';
import { Button, ErrorBox, Field, Input } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { demoSession } from '@/lib/mock/api';
import { getDb } from '@/lib/mock/db';

/** Demo accounts (fictional). Any password works — nothing is sent anywhere. */
const PERSONAS = [
  { id: 'u_noura', role: 'Project manager', hint: 'Assigns work, approves submissions and rates results', icon: UsersRound },
  { id: 'u_abdullah', role: 'Employee', hint: 'Receives tasks, replies, submits work and requests extensions', icon: UserRound },
  { id: 'u_admin', role: 'Admin', hint: 'Manages users, departments and projects', icon: ShieldCheck },
] as const;

export default function LoginPage() {
  const { t, locale } = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const [email, setEmail] = useState('manager@dailytasks.demo');
  const [password, setPassword] = useState('demo');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    const db = getDb();
    setNames(Object.fromEntries(PERSONAS.map((p) => {
      const u = db.users.find((x) => x.id === p.id)!;
      return [p.id, typeof u.name === 'string' ? u.name : u.name[locale]];
    })));
  }, [locale]);

  const enter = (userId: string) => {
    setLoading(true);
    demoSession.signIn(userId);
    qc.clear();
    router.replace('/');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const user = getDb().users.find((u) => u.email === email.trim().toLowerCase() && u.isActive);
    if (!user) return setError(t('Use one of the demo accounts above.'));
    enter(user.id);
  };

  return (
    <AuthLayout title={t('Sign in to Daily Tasks')} subtitle={t('Interactive demo — choose an account to explore')}>
      <div className="space-y-3">
        {PERSONAS.map(({ id, role, hint, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => enter(id)}
            disabled={loading}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-start transition hover:border-brand-300 hover:bg-brand-50 active:bg-brand-100 disabled:opacity-60"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900">
                {t(role)}
                {names[id] && <span className="font-normal text-slate-600"> · {names[id]}</span>}
              </span>
              <span className="block text-xs text-slate-500">{t(hint)}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 rtl:-scale-x-100" aria-hidden />
          </button>
        ))}
      </div>

      <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        {t('or sign in with e-mail')}
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <form onSubmit={submit} className="space-y-4">
        {error && <ErrorBox error={error} />}
        <Field label={t('Email')}>
          <Input type="email" dir="ltr" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label={t('Password')} hint={t('Any password works in the demo.')}>
          <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" loading={loading} className="min-h-12 w-full text-base sm:text-sm">
          {t('Sign in')}
        </Button>
      </form>

      <Link href="/features" className="mt-4 flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800">
        <Sparkles className="h-4 w-4" aria-hidden /> {t('See the features first')}
      </Link>
    </AuthLayout>
  );
}
