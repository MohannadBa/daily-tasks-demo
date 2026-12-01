'use client';
import { createContext, useContext, type ReactNode } from 'react';
import type { RealtimeStatus } from '@/lib/realtime';

/** Demo build: everything runs in this browser, so "live updates" are always connected. */
const StatusContext = createContext<RealtimeStatus>('open');
export const useRealtimeStatus = () => useContext(StatusContext);

export function RealtimeConnector({ children }: { url?: string; children: ReactNode }) {
  return <StatusContext.Provider value="open">{children}</StatusContext.Provider>;
}
