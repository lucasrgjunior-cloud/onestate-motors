import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  db,
  DEFAULT_CATEGORY,
  DEFAULT_CITY,
  isAvailableCity,
  isValidCategoryValue,
  LISTING_EXPIRATION_MS,
  storage,
} from '../config';
import type {
  CreateListingPayload,
  UpdateListingPayload,
  UserSession,
  VehicleListing,
} from '../types';
import {
  compressImageToSafeDataUrl,
  extractDigits,
  FIELD_LIMITS,
  generateSafeId,
  sanitizeMultilineText,
  sanitizeText,
  validateBrazilianWhatsApp,
  validateImageFile,
} from '../utils/security';
import { handleFirestoreError, OperationType } from './firebaseError';

/**
 * Repositório em memória para modo demonstração e fallback seguro caso Storage/Email não esteja ativado.
 * Nenhum dado sensível é salvo em localStorage.
 */
let memoryListings: VehicleListing[] = [];
const memoryListeners = new Set<() => void>();
const pendingAutoDeletions = new Set<string>();

function notifyMemoryListings() {
  memoryListeners.forEach((cb) => cb());
}

function toTimestampMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function toOptionalTimestampMs(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return null;
}

/** Verifica se um anúncio não vendido ultrapassou o prazo de 90 dias */
export function isListingExpired(listing: VehicleListing, nowMs: number = Date.now()): boolean {
  if (listing.status === 'sold') return false;
  const expiresAt = listing.expiresAtMs ?? listing.createdAtMs + LISTING_EXPIRATION_MS;
  return nowMs >= expiresAt;
}

/** Retorna quantos dias restam antes da exclusão automática de 90 dias (ou null se já vendido) */
export function getListingRemainingDays(
  listing: VehicleListing,
  nowMs: number = Date.now()
): number | null {
  if (listing.status === 'sold') return null;
  const expiresAt = listing.expiresAtMs ?? listing.createdAtMs + LISTING_EXPIRATION_MS;
  const remainingMs = Math.max(0, expiresAt - nowMs);
  return Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
}

function mapFirestoreListing(id: string, data: DocumentData): VehicleListing {
  const createdAtMs = toTimestampMs(data.createdAt);
  const status = data.status === 'sold' ? 'sold' : 'active';
  const rawExpires = toOptionalTimestampMs(data.expiresAt);
  const expiresAtMs =
    status === 'sold' ? null : rawExpires ?? createdAtMs + LISTING_EXPIRATION_MS;

  const rawPhotos: string[] = Array.isArray(data.photos)
    ? data.photos
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .slice(0, 3)
    : [];

  const legacyCar = typeof data.carPhotoUrl === 'string' ? data.carPhotoUrl.trim() : '';
  const legacyDoc = typeof data.documentPhotoUrl === 'string' ? data.documentPhotoUrl.trim() : '';

  const photos =
    rawPhotos.length > 0
      ? rawPhotos
      : [legacyCar, legacyDoc].filter((item) => item.length > 0).slice(0, 3);

  const resolvedCity =
    typeof data.city === 'string' && isAvailableCity(data.city) ? data.city : DEFAULT_CITY;
  const resolvedCategory = isValidCategoryValue(data.category)
    ? data.category
    : DEFAULT_CATEGORY;

  return {
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Vendedor'),
    city: resolvedCity,
    category: resolvedCategory,
    modelName: String(data.modelName || ''),
    details: String(data.details || ''),
    photos,
    carPhotoUrl: photos[0] || legacyCar,
    documentPhotoUrl: photos[1] || legacyDoc,
    priceKK: typeof data.priceKK === 'number' ? data.priceKK : null,
    pricePX: typeof data.pricePX === 'number' ? data.pricePX : null,
    whatsappDigits: String(data.whatsappDigits || ''),
    status,
    documentVerified: Boolean(data.documentVerified),
    createdAtMs,
    updatedAtMs: toTimestampMs(data.updatedAt),
    expiresAtMs,
    isLocalOnly: false,
  };
}

/**
 * Remove automaticamente anúncios não vendidos que passaram de 90 dias.
 * - Em memória: exclui imediatamente do estado local.
 * - No Firestore: exclui automaticamente se o usuário autenticado for o dono ou o admin
 *   (em conjunto com a política de TTL nativa do Firestore no campo `expiresAt`).
 */
function purgeExpiredListings(
  session: UserSession,
  firestoreDocs: VehicleListing[]
): void {
  const nowMs = Date.now();

  // 1. Limpeza automática na memória local
  const expiredLocal = memoryListings.filter((item) => isListingExpired(item, nowMs));
  if (expiredLocal.length > 0) {
    for (const item of expiredLocal) {
      for (const url of item.photos) {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      }
      if (item.carPhotoUrl.startsWith('blob:')) URL.revokeObjectURL(item.carPhotoUrl);
      if (item.documentPhotoUrl.startsWith('blob:')) URL.revokeObjectURL(item.documentPhotoUrl);
    }
    memoryListings = memoryListings.filter((item) => !isListingExpired(item, nowMs));
  }

  // 2. Limpeza automática no Firestore (quando o usuário tem permissão: dono ou admin)
  if (session.authMode === 'firebase' && session.emailVerified && db) {
    for (const item of firestoreDocs) {
      if (!isListingExpired(item, nowMs)) continue;
      const canDeleteInCloud = item.ownerId === session.uid || session.isAdmin;
      if (!canDeleteInCloud || pendingAutoDeletions.has(item.id)) continue;

      pendingAutoDeletions.add(item.id);
      const docRef = doc(db, 'listings', item.id);
      void deleteDoc(docRef)
        .catch((err) => {
          console.warn(`Falha na exclusão automática do anúncio expirado ${item.id}:`, err);
        })
        .finally(() => {
          pendingAutoDeletions.delete(item.id);
        });
    }
  }
}

function mergeListings(
  firestoreActive: VehicleListing[],
  firestoreMine: VehicleListing[],
  localList: VehicleListing[]
): VehicleListing[] {
  const nowMs = Date.now();
  const byId = new Map<string, VehicleListing>();
  for (const item of localList) {
    if (!isListingExpired(item, nowMs)) byId.set(item.id, item);
  }
  for (const item of firestoreActive) {
    if (!isListingExpired(item, nowMs)) byId.set(item.id, item);
  }
  for (const item of firestoreMine) {
    if (!isListingExpired(item, nowMs)) byId.set(item.id, item);
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function subscribeToListings(
  session: UserSession | null,
  onUpdate: (listings: VehicleListing[], initialLoaded: boolean) => void,
  onError?: (err: Error) => void
): () => void {
  if (!session) {
    onUpdate([], true);
    return () => {};
  }

  let firestoreActive: VehicleListing[] = [];
  let firestoreMine: VehicleListing[] = [];
  let activeLoaded = session.authMode !== 'firebase' || !db;
  let mineLoaded = session.authMode !== 'firebase' || !db;

  const emit = () => {
    purgeExpiredListings(session, [...firestoreActive, ...firestoreMine]);
    onUpdate(
      mergeListings(firestoreActive, firestoreMine, memoryListings),
      activeLoaded && mineLoaded
    );
  };

  const localListener = () => emit();
  memoryListeners.add(localListener);
  emit();

  // Verificação periódica para remover automaticamente anúncios que completarem 90 dias
  const expirationTimer = window.setInterval(() => emit(), 60_000);

  if (session.authMode !== 'firebase' || !db) {
    return () => {
      window.clearInterval(expirationTimer);
      memoryListeners.delete(localListener);
    };
  }

  const listingsCol = collection(db, 'listings');

  // Query 1: Todos os anúncios ativos na vitrine (compatível com regra `resource.data.status == 'active'`)
  const activeQuery = query(listingsCol, where('status', '==', 'active'), limit(100));
  const unsubActive = onSnapshot(
    activeQuery,
    (snapshot) => {
      activeLoaded = true;
      firestoreActive = snapshot.docs.map((d) => mapFirestoreListing(d.id, d.data()));
      emit();
    },
    (error) => {
      activeLoaded = true;
      emit();
      try {
        handleFirestoreError(error, OperationType.LIST, 'listings');
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );

  // Query 2: Anúncios do próprio usuário (ou todos se for Admin)
  const mineQuery = session.isAdmin
    ? query(listingsCol, limit(100))
    : query(listingsCol, where('ownerId', '==', session.uid), limit(100));

  const unsubMine = onSnapshot(
    mineQuery,
    (snapshot) => {
      mineLoaded = true;
      firestoreMine = snapshot.docs.map((d) => mapFirestoreListing(d.id, d.data()));
      emit();
    },
    (error) => {
      mineLoaded = true;
      emit();
      try {
        handleFirestoreError(error, OperationType.LIST, 'listings');
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );

  return () => {
    window.clearInterval(expirationTimer);
    memoryListeners.delete(localListener);
    unsubActive();
    unsubMine();
  };
}

function validateAndNormalizeListingFields(input: {
  modelName: string;
  details: string;
  priceKK: number | null;
  pricePX: number | null;
  whatsappDigits: string;
}) {
  const modelName = sanitizeText(input.modelName, FIELD_LIMITS.modelNameMax);
  const details = sanitizeMultilineText(input.details, FIELD_LIMITS.detailsMax);
  const whatsappDigits = extractDigits(input.whatsappDigits);

  if (modelName.length < FIELD_LIMITS.modelNameMin) {
    throw new Error('Informe o nome/modelo do veículo (mínimo 2 caracteres).');
  }

  const priceKK =
    input.priceKK !== null && Number.isFinite(input.priceKK) && input.priceKK > 0
      ? Math.round(input.priceKK * 100) / 100
      : null;
  const pricePX =
    input.pricePX !== null && Number.isFinite(input.pricePX) && input.pricePX > 0
      ? Math.round(input.pricePX * 100) / 100
      : null;

  if (priceKK === null && pricePX === null) {
    throw new Error('Informe pelo menos um preço: em KK ou em PX.');
  }
  if (priceKK !== null && (priceKK < FIELD_LIMITS.priceKKMin || priceKK > FIELD_LIMITS.priceKKMax)) {
    throw new Error('O valor em KK deve estar entre 0,01 e 999.999.');
  }
  if (pricePX !== null && (pricePX < FIELD_LIMITS.pricePXMin || pricePX > FIELD_LIMITS.pricePXMax)) {
    throw new Error('O valor em PX deve estar entre 1 e 9.999.999.');
  }
  if (!validateBrazilianWhatsApp(whatsappDigits)) {
    throw new Error('Informe um número de WhatsApp brasileiro válido com DDD.');
  }

  return { modelName, details, priceKK, pricePX, whatsappDigits };
}

async function uploadImageWithTimeout(
  file: File,
  uid: string,
  listingId: string,
  slotIndex: number,
  timeoutMs: number = 4500
): Promise<string> {
  if (!storage) throw new Error('Storage não inicializado.');
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const fileRef = ref(storage, `listings/${uid}/${listingId}_photo_${slotIndex + 1}.${ext}`);

  const uploadTask = (async () => {
    await uploadBytes(fileRef, file, {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000',
    });
    return getDownloadURL(fileRef);
  })();

  const timeoutTask = new Promise<never>((_, reject) => {
    window.setTimeout(() => reject(new Error('Tempo limite do Storage excedido.')), timeoutMs);
  });

  return Promise.race([uploadTask, timeoutTask]);
}

async function resolveCloudImageSource(
  file: File,
  uid: string,
  listingId: string
): Promise<string> {
  const useExternalStorage = import.meta.env.VITE_USE_FIREBASE_STORAGE === 'true';
  if (useExternalStorage && storage) {
    try {
      return await uploadImageWithTimeout(file, uid, listingId, 0);
    } catch {
      // Fallback automático para WebP/JPEG otimizado no Firestore
    }
  }
  // 1 foto otimizada: largura/altura máx. 800px, WebP/JPEG qualidade 0.7 (<= 160 KB)
  return compressImageToSafeDataUrl(file, 800, 160_000);
}

export interface CreateListingResult {
  listing: VehicleListing;
  persistedToCloud: boolean;
}

export async function createVehicleListing(
  session: UserSession,
  payload: CreateListingPayload
): Promise<CreateListingResult> {
  const normalized = validateAndNormalizeListingFields(payload);

  if (!isAvailableCity(payload.city)) {
    throw new Error('Selecione uma cidade válida antes de publicar.');
  }
  if (!isValidCategoryValue(payload.category)) {
    throw new Error('Selecione uma categoria válida (Carros, Armas ou Empresas).');
  }
  if (!payload.photoFile) {
    throw new Error('Envie 1 foto obrigatória para publicar o anúncio.');
  }

  const check = await validateImageFile(payload.photoFile);
  if (!check.valid) {
    throw new Error(check.error || 'Imagem inválida. Envie JPG, PNG ou WebP (máx. 5 MB).');
  }

  const listingId = generateSafeId('item');
  const nowMs = Date.now();
  const expiresAtMs = nowMs + LISTING_EXPIRATION_MS;
  const rawOwnerName = sanitizeText(session.displayName, FIELD_LIMITS.displayNameMax);
  const safeOwnerName =
    rawOwnerName.length >= FIELD_LIMITS.displayNameMin ? rawOwnerName : 'Piloto OneState';

  // Persistência obrigatória no Firestore para usuários autenticados no Firebase
  if (session.authMode === 'firebase') {
    if (!session.emailVerified) {
      throw new Error(
        'Confirme seu e-mail (ou entre com o Google) para publicar anúncios visíveis para todos os jogadores.'
      );
    }
    if (!db) {
      throw new Error('Banco de dados Firestore indisponível. Verifique a configuração do Firebase.');
    }

    const photoUrl = await resolveCloudImageSource(payload.photoFile, session.uid, listingId);
    const photos = [photoUrl];

    const docPath = `listings/${listingId}`;
    const docRef = doc(db, 'listings', listingId);

    const firestorePayload: Record<string, unknown> = {
      id: listingId,
      ownerId: session.uid,
      ownerName: safeOwnerName,
      city: payload.city,
      category: payload.category,
      modelName: normalized.modelName,
      details: normalized.details,
      photos,
      whatsappDigits: normalized.whatsappDigits,
      status: 'active',
      documentVerified: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(expiresAtMs),
    };
    if (normalized.priceKK !== null) firestorePayload.priceKK = normalized.priceKK;
    if (normalized.pricePX !== null) firestorePayload.pricePX = normalized.pricePX;

    try {
      await setDoc(docRef, firestorePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }

    return {
      listing: {
        id: listingId,
        ownerId: session.uid,
        ownerName: safeOwnerName,
        city: payload.city,
        category: payload.category,
        ...normalized,
        photos,
        carPhotoUrl: photoUrl,
        documentPhotoUrl: '',
        status: 'active',
        documentVerified: true,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
        expiresAtMs,
        isLocalOnly: false,
      },
      persistedToCloud: true,
    };
  }

  // Modo demonstração offline em memória (apenas se Firebase não estiver configurado)
  const localPhotoUrl = URL.createObjectURL(payload.photoFile);
  const localPhotos = [localPhotoUrl];

  const localListing: VehicleListing = {
    id: listingId,
    ownerId: session.uid,
    ownerName: safeOwnerName,
    city: payload.city,
    category: payload.category,
    modelName: normalized.modelName,
    details: normalized.details,
    photos: localPhotos,
    carPhotoUrl: localPhotoUrl,
    documentPhotoUrl: '',
    priceKK: normalized.priceKK,
    pricePX: normalized.pricePX,
    whatsappDigits: normalized.whatsappDigits,
    status: 'active',
    documentVerified: true,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    expiresAtMs,
    isLocalOnly: true,
  };

  memoryListings = [localListing, ...memoryListings];
  notifyMemoryListings();

  return {
    listing: localListing,
    persistedToCloud: false,
  };
}

export async function updateVehicleListing(
  session: UserSession,
  listing: VehicleListing,
  payload: UpdateListingPayload
): Promise<void> {
  // Apenas o autor que postou o anúncio pode editá-lo
  if (listing.ownerId !== session.uid) {
    throw new Error('403 Acesso negado: você só pode editar seus próprios anúncios.');
  }
  if (listing.status === 'sold') {
    throw new Error('Anúncios já marcados como vendidos não podem ser editados.');
  }

  const normalized = validateAndNormalizeListingFields(payload);

  if (!listing.isLocalOnly && session.authMode === 'firebase' && db) {
    const docPath = `listings/${listing.id}`;
    const docRef = doc(db, 'listings', listing.id);
    try {
      await updateDoc(docRef, {
        modelName: normalized.modelName,
        details: normalized.details,
        priceKK: normalized.priceKK,
        pricePX: normalized.pricePX,
        whatsappDigits: normalized.whatsappDigits,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
    return;
  }

  const stored = memoryListings.find((item) => item.id === listing.id);
  if (!stored || stored.ownerId !== session.uid) {
    throw new Error('403 Acesso negado: você só pode editar seus próprios anúncios.');
  }
  if (stored.status === 'sold') {
    throw new Error('Anúncios já marcados como vendidos não podem ser editados.');
  }

  memoryListings = memoryListings.map((item) =>
    item.id === stored.id && item.ownerId === session.uid
      ? {
          ...item,
          ...normalized,
          updatedAtMs: Date.now(),
        }
      : item
  );
  notifyMemoryListings();
}

export async function markListingAsSold(
  session: UserSession,
  listing: VehicleListing
): Promise<void> {
  if (listing.ownerId !== session.uid && !session.isAdmin) {
    throw new Error('403 Acesso negado: você só pode alterar seus próprios anúncios.');
  }
  if (listing.status === 'sold') return;

  if (!listing.isLocalOnly && session.authMode === 'firebase' && db) {
    const docPath = `listings/${listing.id}`;
    const docRef = doc(db, 'listings', listing.id);
    try {
      await updateDoc(docRef, {
        status: 'sold',
        expiresAt: null,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
    return;
  }

  const stored = memoryListings.find((item) => item.id === listing.id);
  if (!stored || (stored.ownerId !== session.uid && !session.isAdmin)) {
    throw new Error('403 Acesso negado: você só pode alterar seus próprios anúncios.');
  }

  memoryListings = memoryListings.map((item) =>
    item.id === stored.id
      ? { ...item, status: 'sold', expiresAtMs: null, updatedAtMs: Date.now() }
      : item
  );
  notifyMemoryListings();
}

export async function deleteVehicleListing(
  session: UserSession,
  listing: VehicleListing
): Promise<void> {
  const canDelete = listing.ownerId === session.uid || session.isAdmin;
  if (!canDelete) {
    throw new Error('403 Acesso negado: apenas o dono do anúncio ou o administrador pode excluí-lo.');
  }

  if (!listing.isLocalOnly && session.authMode === 'firebase' && db) {
    const docPath = `listings/${listing.id}`;
    const docRef = doc(db, 'listings', listing.id);
    try {
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
    return;
  }

  const stored = memoryListings.find((item) => item.id === listing.id);
  if (!stored || (stored.ownerId !== session.uid && !session.isAdmin)) {
    throw new Error('403 Acesso negado: apenas o dono do anúncio ou o administrador pode excluí-lo.');
  }

  for (const url of stored.photos) {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url);
  }
  if (stored.carPhotoUrl.startsWith('blob:')) URL.revokeObjectURL(stored.carPhotoUrl);
  if (stored.documentPhotoUrl.startsWith('blob:')) URL.revokeObjectURL(stored.documentPhotoUrl);

  memoryListings = memoryListings.filter((item) => item.id !== stored.id);
  notifyMemoryListings();
}
