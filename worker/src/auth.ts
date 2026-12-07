const YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const enc = new TextEncoder();

async function keyFor(password: string): Promise<CryptoKey> {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('mi-anime:' + password));
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function unb64url(s: string): Uint8Array | null {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/** Sesión `"<vence>.<firma>"`, válida 365 días. */
export async function signToken(password: string, now: number): Promise<string> {
  const exp = String(now + YEAR_MS);
  const sig = await crypto.subtle.sign('HMAC', await keyFor(password), enc.encode(exp));
  return `${exp}.${b64url(sig)}`;
}

export async function verifyToken(token: string, password: string, now: number): Promise<boolean> {
  const [exp, sig, extra] = token.split('.');
  if (!exp || !sig || extra !== undefined || !/^\d+$/.test(exp) || Number(exp) < now) return false;
  const bytes = unb64url(sig);
  if (!bytes) return false;
  return crypto.subtle.verify('HMAC', await keyFor(password), bytes, enc.encode(exp));
}

/** Comparación de la clave sin atajos por longitud de prefijo. */
export async function samePassword(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(b))]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
