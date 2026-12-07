import { describe, expect, it } from 'vitest';
import { signToken, verifyToken } from '../src/auth';

const DAY = 24 * 60 * 60 * 1000;
const now = 1_800_000_000_000;

describe('sesión firmada', () => {
  it('verifica un token firmado con la misma clave', async () => {
    const t = await signToken('clave', now);
    expect(await verifyToken(t, 'clave', now + 1000)).toBe(true);
  });

  it('rechaza el token si la clave cambió', async () => {
    const t = await signToken('clave', now);
    expect(await verifyToken(t, 'otra', now)).toBe(false);
  });

  it('rechaza el token vencido después de 365 días', async () => {
    const t = await signToken('clave', now);
    expect(await verifyToken(t, 'clave', now + 365 * DAY - 1)).toBe(true);
    expect(await verifyToken(t, 'clave', now + 365 * DAY + 1)).toBe(false);
  });

  it('rechaza un token alterado', async () => {
    const t = await signToken('clave', now);
    const [exp, sig] = t.split('.');
    expect(await verifyToken(`${Number(exp) + 1000}.${sig}`, 'clave', now)).toBe(false);
    expect(await verifyToken('basura', 'clave', now)).toBe(false);
  });
});
