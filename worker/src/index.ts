import { samePassword, signToken, verifyToken } from './auth';
import { loadImage, saveImage } from './images';
import { MAX_PUSH, pullSince, pushRecords, validRecord } from './sync';

export interface Env {
  DB: D1Database;
  APP_PASSWORD: string;
}

const ORIGINS = new Set(['https://c-mac99.github.io', 'http://localhost:5173', 'http://localhost:4173']);
const MAX_BODY = 5 * 1024 * 1024;
const WINDOW = 15 * 60 * 1000;
const MAX_FAILS = 5;

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  if (!ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } });

async function authed(req: Request, env: Env) {
  const h = req.headers.get('Authorization') ?? '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  return !!token && !!env.APP_PASSWORD && verifyToken(token, env.APP_PASSWORD, Date.now());
}

async function login(req: Request, env: Env) {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  const now = Date.now();
  await env.DB.prepare('DELETE FROM login_attempts WHERE at < ?').bind(now - WINDOW).run();
  const fails = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ?').bind(ip).first<{ n: number }>();
  if ((fails?.n ?? 0) >= MAX_FAILS) return json(req, { error: 'Demasiados intentos. Espera 15 minutos.' }, 429);
  let password = '';
  try { password = String(((await req.json()) as { password?: unknown }).password ?? ''); } catch { /* cuerpo inválido */ }
  if (!env.APP_PASSWORD || !password || !(await samePassword(password, env.APP_PASSWORD))) {
    await env.DB.prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)').bind(ip, now).run();
    return json(req, { error: 'Clave incorrecta' }, 401);
  }
  return json(req, { token: await signToken(env.APP_PASSWORD, now) });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });

    try {
      if (req.method === 'GET' && path.startsWith('/img/')) {
        const img = await loadImage(env.DB, path.slice(5));
        if (!img) return new Response('No encontrada', { status: 404 });
        const bytes = img.bytes instanceof ArrayBuffer ? img.bytes : new Uint8Array(img.bytes);
        return new Response(bytes, { headers: { 'Content-Type': img.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*' } });
      }
      if (req.method === 'POST' && path === '/login') return login(req, env);
      if (path === '/') return json(req, { ok: true, app: 'mi-anime-api' });

      if (!(await authed(req, env))) return json(req, { error: 'Sesión inválida' }, 401);
      const size = Number(req.headers.get('Content-Length') ?? 0);
      if (size > MAX_BODY) return json(req, { error: 'Demasiado grande' }, 413);

      if (req.method === 'GET' && path === '/sync') {
        const since = Math.max(0, Number(url.searchParams.get('since') ?? 0) || 0);
        return json(req, await pullSince(env.DB, since));
      }
      if (req.method === 'POST' && path === '/sync') {
        const body = (await req.json().catch(() => null)) as { records?: unknown } | null;
        if (!body || !Array.isArray(body.records) || body.records.length > MAX_PUSH) return json(req, { error: 'Formato inválido' }, 400);
        const bad = body.records.find((r) => !validRecord(r));
        if (bad) return json(req, { error: 'Registro inválido' }, 400);
        return json(req, await pushRecords(env.DB, body.records as never));
      }
      if (req.method === 'POST' && path === '/images') {
        const type = (req.headers.get('Content-Type') ?? '').split(';')[0].trim();
        const res = await saveImage(env.DB, type, await req.arrayBuffer());
        if (typeof res !== 'string') return json(req, { error: res.error }, res.status);
        return json(req, { url: `${url.origin}/img/${res}` });
      }
      return json(req, { error: 'No existe' }, 404);
    } catch (e) {
      console.error(e);
      return json(req, { error: 'Error del servidor' }, 500);
    }
  },
};
