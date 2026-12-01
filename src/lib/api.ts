'use client';
/** Demo build: the API client is an in-browser mock (no network, no backend). */
import { demoSession } from './mock/api';
import { withBase } from './base-path';
export { api, ApiError, type ApiClient } from './mock/api';
export * from '@/types';

export async function logout() {
  demoSession.signOut();
  window.location.href = withBase('/login/');
}
