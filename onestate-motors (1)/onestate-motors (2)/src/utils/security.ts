/**
 * OneState Motors — Utilitários de Segurança, Validação e Sanitização
 *
 * Práticas implementadas:
 * - Sanitização estrita contra XSS e caracteres de controle em inputs de texto.
 * - Validação de senha forte (mín. 8 chars, maiúscula, número e símbolo).
 * - Validação estrita de upload de imagens por MIME + Magic Bytes + tamanho máx. 5MB.
 * - Derivação segura de hash PBKDF2-SHA256 em memória para o modo demonstração (nunca texto puro).
 * - Validação de esquemas de URL para prevenir `javascript:` / URLs maliciosas.
 */

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

// Limites sincronizados com `firebase-blueprint.json` e `firestore.rules`
export const FIELD_LIMITS = {
  displayNameMin: 2,
  displayNameMax: 60,
  emailMax: 120,
  modelNameMin: 2,
  modelNameMax: 80,
  detailsMax: 500,
  priceKKMin: 0.01,
  priceKKMax: 999999,
  pricePXMin: 1,
  pricePXMax: 9999999,
} as const;

export function sanitizeText(input: string, maxLength: number): string {
  const withoutControlChars = input.replace(/[\u0000-\u001F\u007F]/g, ' ');
  const withoutTags = withoutControlChars.replace(/[<>]/g, '');
  return withoutTags.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function sanitizeMultilineText(input: string, maxLength: number): string {
  const withoutDangerousControl = input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  const withoutTags = withoutDangerousControl.replace(/[<>]/g, '');
  return withoutTags.trim().slice(0, maxLength);
}

export interface PasswordValidationResult {
  isValid: boolean;
  hasMinLength: boolean;
  hasUppercase: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
}

export function validateStrongPassword(password: string): PasswordValidationResult {
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);
  return {
    isValid: hasMinLength && hasUppercase && hasNumber && hasSymbol,
    hasMinLength,
    hasUppercase,
    hasNumber,
    hasSymbol,
  };
}

export function validateEmail(email: string): boolean {
  const cleaned = email.trim().toLowerCase();
  if (cleaned.length < 5 || cleaned.length > FIELD_LIMITS.emailMax) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
}

export function extractDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatBrazilianPhone(input: string): string {
  const digits = extractDigits(input).slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function validateBrazilianWhatsApp(digits: string): boolean {
  return /^[1-9]{2}[0-9]{8,9}$/.test(digits);
}

export function containsSuspiciousUrl(input: string): boolean {
  return /(https?:\/\/|www\.|wa\.me\/|\.com\b|\.net\b|\.org\b|\.br\b|javascript:|data:)/i.test(input);
}

export const MAX_INLINE_IMAGE_CHARS = 290_000;

export function isSafeMediaUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) {
    return /\.(jpg|jpeg|png|webp)$/i.test(trimmed);
  }
  if (trimmed.startsWith('blob:')) {
    return true;
  }
  if (
    trimmed.length >= 100 &&
    trimmed.length <= 320_000 &&
    (trimmed.startsWith('data:image/jpeg;base64,') ||
      trimmed.startsWith('data:image/webp;base64,'))
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (/\.svg$/i.test(parsed.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

async function verifyImageMagicBytes(file: File): Promise<boolean> {
  const headerBuffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuffer);
  if (bytes.length < 12) return false;

  // JPEG: FF D8 FF
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;

  // WebP: RIFF....WEBP
  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  if (file.type === 'image/jpeg') return isJpeg;
  if (file.type === 'image/png') return isPng;
  if (file.type === 'image/webp') return isWebp;
  return false;
}

export async function validateImageFile(file: File): Promise<FileValidationResult> {
  const lowerName = file.name.trim().toLowerCase();
  const dotIndex = lowerName.lastIndexOf('.');
  const extension = dotIndex >= 0 ? lowerName.slice(dotIndex) : '';

  if (!ALLOWED_IMAGE_EXTENSIONS.has(extension)) {
    return {
      valid: false,
      error: 'Extensão não permitida. Envie apenas arquivos .jpg, .jpeg, .png ou .webp (arquivos .svg, .html, .js e .exe são bloqueados).',
    };
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      error: 'Formato inválido. Envie apenas imagens JPG, PNG ou WebP.',
    };
  }

  if (file.size <= 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'A imagem excede o limite máximo permitido de 5 MB.',
    };
  }

  const signatureOk = await verifyImageMagicBytes(file);
  if (!signatureOk) {
    return {
      valid: false,
      error: 'Arquivo rejeitado na verificação de segurança. Envie uma imagem JPG, PNG ou WebP válida.',
    };
  }

  return { valid: true };
}

/**
 * Re-encoda e comprime a imagem validada em um <canvas> (largura/altura máx. 800px, WebP/JPEG q=0.7).
 * Benefícios:
 * 1. Remove metadados EXIF e qualquer payload oculto (polyglot), gerando pixels puros.
 * 2. Preserva a proporção original sem recortar a imagem.
 * 3. Reduz drasticamente o peso salvo no Firestore (plano gratuito) mantendo carregamento rápido.
 */
export async function compressImageToSafeDataUrl(
  file: File,
  maxDimension: number = 800,
  maxChars: number = 160_000
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível processar a imagem enviada.'));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    if (naturalW <= 0 || naturalH <= 0) {
      throw new Error('Dimensões de imagem inválidas.');
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Navegador não suportou o processamento seguro de imagem.');
    }

    let currentMaxDim = maxDimension;
    const qualitySteps = [0.7, 0.6, 0.5, 0.42];
    const targetFormats: Array<{ mime: 'image/webp' | 'image/jpeg'; prefix: string }> = [
      { mime: 'image/webp', prefix: 'data:image/webp;base64,' },
      { mime: 'image/jpeg', prefix: 'data:image/jpeg;base64,' },
    ];

    for (let attempt = 0; attempt < 4; attempt++) {
      const scale = Math.min(1, currentMaxDim / Math.max(naturalW, naturalH));
      canvas.width = Math.max(1, Math.round(naturalW * scale));
      canvas.height = Math.max(1, Math.round(naturalH * scale));

      ctx.fillStyle = '#090A0D';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      for (const quality of qualitySteps) {
        for (const fmt of targetFormats) {
          const dataUrl = canvas.toDataURL(fmt.mime, quality);
          if (dataUrl.startsWith(fmt.prefix) && dataUrl.length <= maxChars) {
            return dataUrl;
          }
        }
      }
      currentMaxDim = Math.round(currentMaxDim * 0.78);
    }

    throw new Error('Não foi possível otimizar a imagem dentro do limite seguro. Tente outra foto.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatPriceKK(value: number): string {
  const formatted = Number.isInteger(value)
    ? value.toLocaleString('pt-BR')
    : value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  return `${formatted} KK`;
}

export function formatPricePX(value: number): string {
  const formatted = Number.isInteger(value)
    ? value.toLocaleString('pt-BR')
    : value.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${formatted} PX`;
}

export function formatListingPriceSummary(priceKK: number | null, pricePX: number | null): string {
  const parts: string[] = [];
  if (priceKK !== null && priceKK > 0) parts.push(formatPriceKK(priceKK));
  if (pricePX !== null && pricePX > 0) parts.push(formatPricePX(pricePX));
  return parts.join(' ou ');
}

export function buildWhatsAppLink(
  whatsappDigits: string,
  modelName: string,
  priceKK: number | null,
  pricePX: number | null
): string | null {
  const safeDigits = extractDigits(whatsappDigits);
  if (!validateBrazilianWhatsApp(safeDigits)) {
    return null;
  }
  const priceSummary = formatListingPriceSummary(priceKK, pricePX);
  const safeModel = sanitizeText(modelName, FIELD_LIMITS.modelNameMax);
  const message = `Olá! Vi seu anúncio do ${safeModel} por ${priceSummary} no OneState Motors e tenho interesse.`;
  const url = new URL(`https://wa.me/55${safeDigits}`);
  url.searchParams.set('text', message);
  if (url.origin !== 'https://wa.me') {
    return null;
  }
  return url.toString();
}

export function buildWhatsAppPreviewMessage(
  modelName: string,
  priceKK: number | null,
  pricePX: number | null
): string {
  const priceSummary = formatListingPriceSummary(priceKK, pricePX);
  const safeModel = sanitizeText(modelName, FIELD_LIMITS.modelNameMax);
  return `Olá! Vi seu anúncio do ${safeModel} por ${priceSummary} no OneState Motors e tenho interesse.`;
}

export function generateSafeId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

/**
 * Derivação de hash PBKDF2-SHA256 em memória para o modo de demonstração.
 * Garante que nem mesmo na memória do navegador senhas fiquem em texto puro.
 */
export async function hashPasswordInMemory(password: string, saltHex?: string): Promise<{ hashHex: string; saltHex: string }> {
  const encoder = new TextEncoder();
  const saltBytes = saltHex
    ? new Uint8Array(saltHex.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16)))
    : crypto.getRandomValues(new Uint8Array(16));

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  const hashHex = Array.from(new Uint8Array(derivedBits), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
  const resolvedSaltHex = Array.from(saltBytes, (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');

  return { hashHex, saltHex: resolvedSaltHex };
}

export async function verifyPasswordInMemory(
  password: string,
  expectedHashHex: string,
  saltHex: string
): Promise<boolean> {
  const { hashHex } = await hashPasswordInMemory(password, saltHex);
  if (hashHex.length !== expectedHashHex.length) return false;
  let diff = 0;
  for (let i = 0; i < hashHex.length; i++) {
    diff |= hashHex.charCodeAt(i) ^ expectedHashHex.charCodeAt(i);
  }
  return diff === 0;
}
