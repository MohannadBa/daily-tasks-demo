'use client';
/**
 * Demo build: Web Push is simulated. No browser permission is requested and nothing is sent to a
 * push service; "enabling" only flips a flag in the local demo database.
 */
import { api } from './api';
import { detectPlatform, type Platform } from './pwa';

export type PermissionState = NotificationPermission | 'unsupported';

export interface PushSupport {
  platform: Platform;
  standalone: boolean;
  secureContext: boolean;
  serviceWorker: boolean;
  pushManager: boolean;
  notifications: boolean;
  supported: boolean;
  iosNeedsInstall: boolean;
}

const KEY = 'dailytasks-demo:push';
const on = () => typeof window !== 'undefined' && window.localStorage.getItem(KEY) === '1';

export function getPushSupport(): PushSupport {
  const platform = detectPlatform(navigator.userAgent, navigator.maxTouchPoints);
  return { platform, standalone: false, secureContext: true, serviceWorker: true, pushManager: true, notifications: true, supported: true, iosNeedsInstall: false };
}

export function getPermission(): PermissionState {
  return on() ? 'granted' : 'default';
}

export async function getBrowserSubscription(): Promise<PushSubscription | null> {
  return on() ? ({ endpoint: 'demo' } as PushSubscription) : null;
}

export async function endpointHash(_endpoint: string): Promise<string> {
  return 'demo';
}

export class PushSetupError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function enablePush(): Promise<{ id: string; endpointHash: string }> {
  window.localStorage.setItem(KEY, '1');
  return api.push.subscribe({ endpoint: 'demo', keys: { p256dh: 'demo', auth: 'demo' } });
}

export async function disablePush(): Promise<void> {
  window.localStorage.removeItem(KEY);
  await api.push.unsubscribe({ id: 'push_demo' });
}

export async function syncPushSubscription(): Promise<void> {}
export async function removePushOnSignOut(): Promise<void> {}
