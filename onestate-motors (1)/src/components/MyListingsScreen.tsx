import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MapPin,
  Pencil,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import { getCategoryMeta } from '../config';
import { getListingRemainingDays } from '../services/listingsService';
import type { VehicleListing } from '../types';
import { formatPriceKK, formatPricePX } from '../utils/security';
import { SafeImage } from './SafeImage';

interface MyListingsScreenProps {
  listings: VehicleListing[];
  onCreateNew: () => void;
  onViewListing: (listing: VehicleListing) => void;
  onEditListing: (listing: VehicleListing) => void;
  onMarkSold: (listing: VehicleListing) => Promise<void>;
  onDeleteListing: (listing: VehicleListing) => Promise<void>;
}

export function MyListingsScreen({
  listings,
  onCreateNew,
  onViewListing,
  onEditListing,
  onMarkSold,
  onDeleteListing,
}: MyListingsScreenProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<VehicleListing | null>(null);

  const handleMarkSold = async (listing: VehicleListing) => {
    setBusyId(listing.id);
    try {
      await onMarkSold(listing);
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setBusyId(target.id);
    setPendingDelete(null);
    try {
      await onDeleteListing(target);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Meus anúncios
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Gerencie seus anúncios de carros, armas e empresas, atualize valores ou marque como
            vendido.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#EE2B3B] px-5 text-sm font-bold text-white transition-colors hover:bg-[#FF3B4B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          Novo anúncio
        </button>
      </div>

      {listings.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#16181D] px-6 py-16 text-center">
          <h2 className="text-lg font-bold text-white">Você ainda não publicou nenhum anúncio</h2>
          <p className="mt-1.5 max-w-md text-sm text-[#9CA3AF]">
            Publique seu carro, arma ou empresa com 1 foto otimizada para aparecer imediatamente na
            vitrine da sua cidade.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-[#EE2B3B] px-5 text-sm font-bold text-white hover:bg-[#FF3B4B] cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            Criar primeiro anúncio
          </button>
        </div>
      ) : (
        <div className="mt-7 space-y-4">
          {listings.map((listing) => {
            const isBusy = busyId === listing.id;
            const isSold = listing.status === 'sold';
            const remainingDays = getListingRemainingDays(listing);
            const categoryMeta = getCategoryMeta(listing.category);

            return (
              <article
                key={listing.id}
                className="flex flex-col md:flex-row overflow-hidden rounded-2xl border border-white/[0.08] bg-[#16181D]"
              >
                <div className="relative flex aspect-[16/10] md:aspect-auto md:w-80 shrink-0 items-center justify-center bg-[#090A0D] p-1.5">
                  <SafeImage
                    src={listing.photos[0] || listing.carPhotoUrl}
                    alt={listing.modelName}
                    className={`h-full w-full object-contain ${
                      isSold ? 'opacity-50 grayscale' : ''
                    }`}
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg font-bold text-white">{listing.modelName}</h2>
                        <span
                          className={`text-xs font-semibold ${
                            isSold ? 'text-[#9CA3AF]' : 'text-emerald-400'
                          }`}
                        >
                          {isSold ? '· Vendido' : '· Ativo na vitrine'}
                        </span>
                        {!isSold && remainingDays !== null && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#8B92A5] tabular-nums">
                            <Clock className="h-3.5 w-3.5" />
                            Expira em {remainingDays} {remainingDays === 1 ? 'dia' : 'dias'}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                        <span className="inline-flex items-center gap-1 text-[#D1D5DB]">
                          <MapPin className="h-3.5 w-3.5 text-[#EE2B3B]" />
                          {listing.city}
                        </span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span>{categoryMeta.label}</span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {listing.priceKK !== null && (
                          <span className="rounded border border-[#EE2B3B]/35 bg-[#EE2B3B]/12 px-2.5 py-1 font-mono text-xs font-bold text-white tabular-nums">
                            {formatPriceKK(listing.priceKK)}
                          </span>
                        )}
                        {listing.pricePX !== null && (
                          <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-300 tabular-nums">
                            {formatPricePX(listing.pricePX)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {listing.details && (
                    <p className="mt-3 text-xs text-[#9CA3AF] line-clamp-2">{listing.details}</p>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-white/[0.07] pt-4">
                    <button
                      type="button"
                      onClick={() => onViewListing(listing)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0E0F12] px-3.5 text-xs font-semibold text-white hover:bg-[#1E2128] cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Visualizar
                    </button>

                    {!isSold && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onEditListing(listing)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0E0F12] px-3.5 text-xs font-semibold text-[#D1D5DB] hover:bg-[#1E2128] hover:text-white disabled:opacity-50 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleMarkSold(listing)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-3.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Marcar como vendido
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setPendingDelete(listing)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#EE2B3B]/30 bg-[#EE2B3B]/10 px-3.5 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EE2B3B]/20 disabled:opacity-50 sm:ml-auto cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal de confirmação de exclusão (sem window.confirm) */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#16181D] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-white">Excluir anúncio?</h2>
            <p className="mt-2 text-sm text-[#9CA3AF] leading-relaxed">
              O anúncio <span className="font-semibold text-white">{pendingDelete.modelName}</span>{' '}
              será removido permanentemente da vitrine.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="h-10 rounded-lg border border-white/[0.1] bg-[#0E0F12] px-4 text-xs font-semibold text-[#D1D5DB] hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="h-10 rounded-lg bg-[#EE2B3B] px-4 text-xs font-bold text-white hover:bg-[#FF3B4B] cursor-pointer"
              >
                Confirmar exclusão
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
