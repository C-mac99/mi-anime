export const MAX_IMAGE = 2 * 1024 * 1024;
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const randomId = () => {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
};

export async function saveImage(db: D1Database, type: string, bytes: ArrayBuffer): Promise<string | { error: string; status: number }> {
  if (!TYPES.has(type)) return { error: 'Tipo de imagen no permitido', status: 415 };
  if (bytes.byteLength === 0) return { error: 'Imagen vacía', status: 400 };
  if (bytes.byteLength > MAX_IMAGE) return { error: 'Imagen demasiado grande', status: 413 };
  const id = randomId();
  await db.prepare('INSERT INTO images (id, type, bytes, created) VALUES (?, ?, ?, ?)').bind(id, type, bytes, Date.now()).run();
  return id;
}

export async function loadImage(db: D1Database, id: string) {
  if (!/^[a-f0-9]{36}$/.test(id)) return null;
  return db.prepare('SELECT type, bytes FROM images WHERE id = ?').bind(id).first<{ type: string; bytes: ArrayBuffer | number[] }>();
}
