export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export const IMAGE_ACCEPT_ATTR = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

export const MEDIA_GUIDANCE_NOTICE =
  'Envie imagens nítidas e reais (JPG, PNG ou WebP até 2 MB). Anúncios devem conter ofertas reais, identificação do comércio e link direto para a vitrine ou WhatsApp oficial. Proibido conteúdo impróprio, apostas, produtos ilícitos ou imagens sem autorização. Tudo passa por aprovação do administrador.';

function formatFileSizeMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(2).replace('.', ',');
}

function hasAllowedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase().trim();
  const dot = lower.lastIndexOf('.');
  if (dot < 0) return false;
  return ALLOWED_IMAGE_EXTENSIONS.has(lower.slice(dot));
}

export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export interface ValidateImageResult {
  ok: boolean;
  dataUrl?: string;
  error?: string;
  originalBytes?: number;
  compressedBytes?: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Não foi possível ler a imagem enviada. Verifique se o arquivo não está corrompido.'));
    img.src = src;
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64Index = dataUrl.indexOf(',');
  if (base64Index < 0) return dataUrl.length;
  const base64Len = dataUrl.length - base64Index - 1;
  return Math.floor((base64Len * 3) / 4);
}

/**
 * Valida formato (JPG, PNG, WebP) e tamanho (máx. 2 MB) e comprime/redimensiona
 * automaticamente no navegador usando canvas para manter o mapa leve.
 */
export async function validateAndCompressImage(
  file: File,
  options: CompressImageOptions = {}
): Promise<ValidateImageResult> {
  const mime = (file.type || '').toLowerCase();
  const validMime = ALLOWED_IMAGE_MIME_TYPES.has(mime);
  const validExt = hasAllowedExtension(file.name);

  if (!validMime || !validExt) {
    return {
      ok: false,
      error: `Formato inválido ("${file.name}"). Envie apenas imagens JPG, PNG ou WebP.`,
    };
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      ok: false,
      error: `A imagem "${file.name}" tem ${formatFileSizeMb(file.size)} MB e excede o limite de 2 MB. Reduza o tamanho do arquivo e tente novamente.`,
    };
  }

  if (file.size === 0) {
    return {
      ok: false,
      error: `O arquivo "${file.name}" está vazio. Escolha outra imagem válida.`,
    };
  }

  const maxWidth = options.maxWidth ?? 1280;
  const maxHeight = options.maxHeight ?? 1280;
  const quality = options.quality ?? 0.82;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;

    if (targetW <= 0 || targetH <= 0) {
      return {
        ok: false,
        error: 'Não foi possível determinar as dimensões da imagem enviada.',
      };
    }

    const scale = Math.min(1, maxWidth / targetW, maxHeight / targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        ok: false,
        error: 'Não foi possível processar a imagem neste navegador.',
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefere WebP leve; faz fallback para JPEG se o navegador não suportar
    let outputDataUrl = canvas.toDataURL('image/webp', quality);
    if (!outputDataUrl.startsWith('data:image/webp')) {
      outputDataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    // Se ainda ficar acima de 1.2 MB (ex.: PNG muito detalhado), comprime mais um pouco
    let compressedBytes = estimateDataUrlBytes(outputDataUrl);
    if (compressedBytes > 1.2 * 1024 * 1024) {
      const tighter = canvas.toDataURL('image/jpeg', 0.7);
      const tighterBytes = estimateDataUrlBytes(tighter);
      if (tighterBytes < compressedBytes) {
        outputDataUrl = tighter;
        compressedBytes = tighterBytes;
      }
    }

    return {
      ok: true,
      dataUrl: outputDataUrl,
      originalBytes: file.size,
      compressedBytes,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Erro ao validar ou comprimir a imagem enviada.',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface BannerLinkValidationResult {
  ok: boolean;
  normalizedUrl?: string;
  error?: string;
}

/**
 * Permite exclusivamente:
 *  - URLs oficiais do WhatsApp (https://wa.me/... ou https://api.whatsapp.com/send?phone=...)
 *  - Link interno da vitrine no mapa (#loja=slug ou /?cidade=...&loja=...)
 * Bloqueia qualquer link externo suspeito, http inseguro ou esquema não permitido.
 */
export function validateBannerWhatsAppOrInternalLink(
  rawUrl: string
): BannerLinkValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: true, normalizedUrl: undefined };
  }

  // Bloqueia esquemas perigosos explicitamente
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return {
      ok: false,
      error:
        'Link bloqueado por segurança. Use apenas um link interno da loja (#loja=...) ou um WhatsApp oficial (https://wa.me/55...).',
    };
  }

  // Link interno para a vitrine no mapa
  if (trimmed.startsWith('#loja=') && trimmed.length > 6) {
    return { ok: true, normalizedUrl: trimmed };
  }
  if (trimmed.startsWith('/?') && /[?&]loja=/.test(trimmed)) {
    return { ok: true, normalizedUrl: trimmed };
  }

  // Link oficial do WhatsApp
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error:
        'Informe um link oficial do WhatsApp (ex.: https://wa.me/5532999990000) ou deixe em branco para usar apenas o link interno da vitrine.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      error:
        'Apenas links seguros (HTTPS) do WhatsApp oficial são permitidos (ex.: https://wa.me/5532999990000).',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'wa.me') {
    const phoneDigits = parsed.pathname.replace(/\//g, '').replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      return {
        ok: false,
        error:
          'Número do WhatsApp inválido no link wa.me. Use o formato https://wa.me/5532999990000.',
      };
    }
    return { ok: true, normalizedUrl: parsed.toString() };
  }

  if (host === 'api.whatsapp.com' && parsed.pathname === '/send') {
    const phoneDigits = (parsed.searchParams.get('phone') || '').replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      return {
        ok: false,
        error:
          'Número do WhatsApp inválido no link api.whatsapp.com. Use o formato https://wa.me/5532999990000.',
      };
    }
    return { ok: true, normalizedUrl: parsed.toString() };
  }

  return {
    ok: false,
    error:
      'Links externos não permitidos em anúncios. Vincule uma loja do mapa ou use um link oficial do WhatsApp (https://wa.me/55...).',
  };
}
