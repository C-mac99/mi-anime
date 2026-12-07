import { API_URL } from './config';
import type { RemoteRecord } from './records';

export class AuthError extends Error {}
export class RateLimitError extends Error {}

async function call<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(API_URL + path, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) throw new AuthError(body.error || 'Sesión inválida');
  if (res.status === 429) throw new RateLimitError(body.error || 'Demasiados intentos');
  if (!res.ok) throw new Error(body.error || `Error ${res.status}`);
  return body as T;
}

export async function login(password: string): Promise<string> {
  const r = await call<{ token: string }>('/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
  return r.token;
}

export function pull(token: string, since: number): Promise<{ records: RemoteRecord[]; rev: number; more?: boolean }> {
  return call(`/sync?since=${since}`, {}, token);
}

export function push(token: string, records: RemoteRecord[]): Promise<{ rev: number }> {
  return call('/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ records }) }, token);
}

export async function uploadImage(token: string, dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  const r = await call<{ url: string }>('/images', { method: 'POST', headers: { 'Content-Type': blob.type || 'image/jpeg' }, body: blob }, token);
  return r.url;
}

export interface Api { login: typeof login; pull: typeof pull; push: typeof push; uploadImage: typeof uploadImage }
export const api: Api = { login, pull, push, uploadImage };
