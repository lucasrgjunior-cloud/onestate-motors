import type { CityName, ListingCategory } from './config';

export type AuthMode = 'firebase' | 'memory-demo';

export interface UserSession {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  isAdmin: boolean;
  authMode: AuthMode;
}

export type ListingStatus = 'active' | 'sold';

export interface SampleDocumentSpec {
  model: string;
  plate: string;
  chassis: string;
  tuning: string;
  server: string;
  owner: string;
  km: string;
  color: string;
}

export interface VehicleListing {
  id: string;
  ownerId: string;
  ownerName: string;
  /** Cidade do servidor onde o item está à venda (anúncios antigos assumem 'Barry') */
  city: CityName;
  /** Categoria do anúncio: carros, armas ou empresas (anúncios antigos assumem 'carros') */
  category: ListingCategory;
  modelName: string;
  details: string;
  /** Lista de fotos do anúncio (novos anúncios têm 1 foto; legados podem ter até 3) */
  photos: string[];
  /** Foto principal (equivalente a photos[0]) */
  carPhotoUrl: string;
  /** Foto secundária legada (se houver) */
  documentPhotoUrl: string;
  priceKK: number | null;
  pricePX: number | null;
  whatsappDigits: string;
  status: ListingStatus;
  documentVerified: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  /** Timestamp de expiração automática após 90 dias sem venda (null quando vendido) */
  expiresAtMs: number | null;
  /** True only for local session demo ads */
  isLocalOnly?: boolean;
  /** Optional showcase metadata */
  serverTag?: string;
  /** Pure-data document certificate metadata (legacy optional) */
  sampleDocumentSpec?: SampleDocumentSpec;
}

export interface CreateListingPayload {
  city: CityName;
  category: ListingCategory;
  modelName: string;
  details: string;
  /** 1 foto obrigatória por anúncio */
  photoFile: File;
  priceKK: number | null;
  pricePX: number | null;
  whatsappDigits: string;
}

export interface UpdateListingPayload {
  modelName: string;
  details: string;
  priceKK: number | null;
  pricePX: number | null;
  whatsappDigits: string;
}

export type CurrencyFilter = 'all' | 'kk' | 'px';

export type SortOption = 'recent' | 'lowest-kk' | 'lowest-px';

export type AppView = 'hub' | 'buy' | 'sell' | 'my-listings';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
