import type { StoreItem } from '../data/stores';

export function buildStoreShareUrl(storeId: string): string {
  if (typeof window === 'undefined') return `#loja=${encodeURIComponent(storeId)}`;
  const url = new URL(window.location.href);
  url.hash = `loja=${encodeURIComponent(storeId)}`;
  return url.toString();
}

export function readStoreSlugFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const rawHash = window.location.hash.replace(/^#/, '');
  if (!rawHash) return null;
  const match = rawHash.match(/(?:^|&)loja=([^&]+)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]).trim() || null;
  } catch {
    return match[1].trim() || null;
  }
}

export function clearStoreSlugFromHash(): void {
  if (typeof window === 'undefined') return;
  if (!window.location.hash.includes('loja=')) return;
  const url = new URL(window.location.href);
  url.hash = '';
  window.history.replaceState(null, '', url.toString());
}

export type ShareStoreResult = 'shared' | 'copied' | 'failed';

export async function shareStoreLink(store: StoreItem): Promise<ShareStoreResult> {
  const shareUrl = buildStoreShareUrl(store.id);
  const shareData = {
    title: `${store.name} — Achou Local`,
    text: `Confira ${store.name} no mapa Achou Local: ${store.address}`,
    url: shareUrl,
  };

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share(shareData);
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
      // Continua para tentativa de copiar o link
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(shareUrl);
      return 'copied';
    } catch {
      // Fallback abaixo
    }
  }

  try {
    const tempInput = document.createElement('textarea');
    tempInput.value = shareUrl;
    tempInput.setAttribute('readonly', 'true');
    tempInput.style.position = 'fixed';
    tempInput.style.opacity = '0';
    document.body.appendChild(tempInput);
    tempInput.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(tempInput);
    return ok ? 'copied' : 'failed';
  } catch {
    return 'failed';
  }
}
