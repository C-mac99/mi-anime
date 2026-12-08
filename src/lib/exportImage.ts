import { toPng } from 'html-to-image';

/** Píxel transparente para imágenes que el navegador no deja copiar (otro sitio sin permiso). */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Convierte un elemento de la página en PNG y lo comparte (o lo descarga si no se puede compartir). */
export async function exportNode(node: HTMLElement, fileName: string): Promise<'shared' | 'downloaded'> {
  const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true, imagePlaceholder: BLANK });
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: fileName }); return 'shared'; } catch { /* cancelado: se descarga */ }
  }
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  a.click();
  return 'downloaded';
}
