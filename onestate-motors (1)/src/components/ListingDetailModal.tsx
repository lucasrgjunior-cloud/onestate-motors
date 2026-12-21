import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Loader2,
  MessageCircle,
  Pencil,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getCategoryMeta } from '../config';
import { getListingRemainingDays } from '../services/listingsService';
import type { UserSession, VehicleListing } from '../types';
import {
  buildWhatsAppLink,
  buildWhatsAppPreviewMessage,
  formatBrazilianPhone,
  formatPriceKK,
  formatPricePX,
} from '../utils/security';
import { SafeImage } from './SafeImage';

interface ListingDetailModalProps {
  session: UserSession;
  listing: VehicleListing;
  onClose: () => void;
  onEditListing?: (listing: VehicleListing) => void;
  onDeleteListing?: (listing: VehicleListing) => Promise<void>;
}

export function ListingDetailModal({
  session,
  listing,
  onClose,
  onEditListing,
  onDeleteListing,
}: ListingDetailModalProps) {
  const photos = useMemo(() => {
    if (listing.photos && listing.photos.length > 0) return listing.photos;
    return [listing.carPhotoUrl, listing.documentPhotoUrl].filter(Boolean);
  }, [listing]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState<1 | 1.75 | 2.5>(1);
  const [copied, setCopied] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const safeIndex = Math.min(activeIndex, Math.max(0, photos.length - 1));
  const currentImageUrl = photos[safeIndex] || '';
  const currentImageLabel = `${listing.modelName} · Foto ${safeIndex + 1} de ${Math.max(1, photos.length)}`;

  const isOwner = listing.ownerId === session.uid;
  const canDelete = isOwner || session.isAdmin;
  const remainingDays = getListingRemainingDays(listing);
  const categoryMeta = getCategoryMeta(listing.category);

  const whatsappUrl = buildWhatsAppLink(
    listing.whatsappDigits,
    listing.modelName,
    listing.priceKK,
    listing.pricePX
  );
  const whatsappMessage = buildWhatsAppPreviewMessage(
    listing.modelName,
    listing.priceKK,
    listing.pricePX
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [listing.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxOpen) {
          setLightboxOpen(false);
          setZoomScale(1);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        setActiveIndex((prev) => (prev + 1) % photos.length);
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, onClose, photos.length]);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(
        `${whatsappMessage} (WhatsApp: ${formatBrazilianPhone(listing.whatsappDigits)})`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard indisponível
    }
  };

  const handleConfirmDelete = async () => {
    if (!onDeleteListing) return;
    setDeleting(true);
    try {
      await onDeleteListing(listing);
      onClose();
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const cycleZoom = () => {
    setZoomScale((prev) => (prev === 1 ? 1.75 : prev === 1.75 ? 2.5 : 1));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="listing-modal-title"
      onClick={onClose}
    >
      <div
        className="relative my-auto w-full max-w-6xl overflow-hidden rounded-2xl border border-white/[0.1] bg-[#16181D] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra superior do modal */}
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id="listing-modal-title"
              className="break-words text-lg sm:text-xl font-extrabold tracking-tight text-white leading-snug"
            >
              {listing.modelName}
            </h2>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Anunciado por <span className="text-[#E5E7EB] font-medium">{listing.ownerName}</span>
              <span className="mx-2 text-white/25">·</span>
              <span className="text-[#D1D5DB]">{listing.city}</span>
              <span className="mx-2 text-white/25">·</span>
              <span>{categoryMeta.label}</span>
              {photos.length > 1 && (
                <>
                  <span className="mx-2 text-white/25">·</span>
                  <span className="tabular-nums">{photos.length} fotos</span>
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do anúncio"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0E0F12] text-[#9CA3AF] transition-colors hover:text-white shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Corpo em 2 colunas com área de foto ampliada */}
        <div className="grid lg:grid-cols-12">
          {/* Galeria Esquerda (8 colunas para foto ampla sem cortes) */}
          <div className="lg:col-span-8 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#090A0D] p-4 sm:p-5 flex flex-col">
            <div className="relative flex h-[280px] sm:h-[420px] lg:h-[500px] w-full items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-[#090A0D] p-2">
              <SafeImage
                src={currentImageUrl}
                alt={currentImageLabel}
                className="max-h-full max-w-full object-contain"
              />

              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length)
                    }
                    aria-label="Foto anterior"
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0E0F12]/85 text-white backdrop-blur-sm transition-colors hover:bg-[#1E2128] cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((prev) => (prev + 1) % photos.length)}
                    aria-label="Próxima foto"
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-[#0E0F12]/85 text-white backdrop-blur-sm transition-colors hover:bg-[#1E2128] cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setZoomScale(1);
                  setLightboxOpen(true);
                }}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0E0F12]/90 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-[#1E2128] cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" />
                Ampliar imagem
              </button>
            </div>

            {photos.length > 1 && (
              <div className="mt-3 grid grid-cols-3 gap-3">
                {photos.map((photoUrl, idx) => {
                  const selected = idx === safeIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`flex items-center gap-2.5 rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#EE2B3B] bg-[#16181D]'
                          : 'border-white/[0.08] bg-[#12141A] hover:border-white/25'
                      }`}
                    >
                      <div className="flex h-12 w-16 items-center justify-center overflow-hidden rounded bg-[#090A0D] shrink-0 p-0.5">
                        <SafeImage
                          src={photoUrl}
                          alt={`Miniatura ${idx + 1}`}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <span className="text-xs font-semibold text-white truncate">
                        Foto {idx + 1}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Módulo de Preços e Negociação Direita */}
          <div className="lg:col-span-4 flex flex-col justify-between p-5 sm:p-6">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#8B92A5]">
                Valores no OneState RP
              </p>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div
                  className={`rounded-xl border p-4 ${
                    listing.priceKK !== null
                      ? 'border-[#EE2B3B]/40 bg-[#EE2B3B]/10'
                      : 'border-white/[0.06] bg-[#12141A] opacity-55'
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase text-[#9CA3AF]">
                    Preço em KK
                  </span>
                  <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                    {listing.priceKK !== null ? formatPriceKK(listing.priceKK) : 'Não aceita'}
                  </p>
                </div>

                <div
                  className={`rounded-xl border p-4 ${
                    listing.pricePX !== null
                      ? 'border-amber-500/40 bg-amber-500/10'
                      : 'border-white/[0.06] bg-[#12141A] opacity-55'
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase text-[#9CA3AF]">
                    Preço em PX
                  </span>
                  <p className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
                    {listing.pricePX !== null ? formatPricePX(listing.pricePX) : 'Não aceita'}
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <p className="text-xs font-medium uppercase tracking-wider text-[#8B92A5]">
                  Observações do vendedor
                </p>
                <p className="mt-2 rounded-xl border border-white/[0.07] bg-[#12141A] p-4 text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line">
                  {listing.details || 'Nenhuma observação adicional informada pelo vendedor.'}
                </p>
              </div>

              {remainingDays !== null && (
                <div className="mt-4 flex items-center gap-2 text-xs text-[#8B92A5]">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span className="tabular-nums">
                    Expira automaticamente em{' '}
                    <strong className="text-[#D1D5DB]">
                      {remainingDays} {remainingDays === 1 ? 'dia' : 'dias'}
                    </strong>{' '}
                    caso não seja vendido (prazo de 90 dias).
                  </span>
                </div>
              )}
            </div>

            {/* Ações principais: WhatsApp + Gerenciamento Dono/Admin */}
            <div className="mt-6 border-t border-white/[0.08] pt-5 space-y-2.5">
              {listing.status === 'sold' ? (
                <div className="flex h-12 w-full items-center justify-center rounded-xl border border-white/10 bg-[#232732] text-sm font-bold text-[#9CA3AF]">
                  Anúncio já marcado como vendido
                </div>
              ) : !whatsappUrl ? (
                <div className="flex h-12 w-full items-center justify-center rounded-xl border border-[#EE2B3B]/30 bg-[#EE2B3B]/10 text-xs font-semibold text-[#FCA5A5]">
                  Número de WhatsApp indisponível neste anúncio
                </div>
              ) : (
                <>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-[#16A34A] px-5 text-sm font-bold text-white transition-colors hover:bg-[#15803D]"
                  >
                    <MessageCircle className="h-5 w-5 shrink-0" />
                    Negociar no WhatsApp
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleCopyMessage()}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-[#12141A] px-4 text-xs font-semibold text-[#C4C9D4] transition-colors hover:border-white/20 hover:text-white cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Mensagem copiada ({formatBrazilianPhone(listing.whatsappDigits)})
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar número ({formatBrazilianPhone(listing.whatsappDigits)})
                      </>
                    )}
                  </button>
                </>
              )}

              {/* Controles de proprietário (Editar/Excluir) e Admin (Excluir qualquer anúncio) */}
              {(isOwner || canDelete) && (
                <div className="pt-2 border-t border-white/[0.06]">
                  {confirmingDelete ? (
                    <div className="rounded-xl border border-[#EE2B3B]/35 bg-[#EE2B3B]/10 p-3.5">
                      <p className="text-xs font-semibold text-white">
                        Confirmar exclusão permanente de {listing.modelName}?
                      </p>
                      <div className="mt-3 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => setConfirmingDelete(false)}
                          className="h-9 rounded-lg border border-white/15 bg-[#0E0F12] px-3 text-xs font-semibold text-[#D1D5DB] hover:text-white cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => void handleConfirmDelete()}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#EE2B3B] px-3.5 text-xs font-bold text-white hover:bg-[#FF3B4B] disabled:opacity-60 cursor-pointer"
                        >
                          {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          Excluir agora
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      {isOwner && listing.status === 'active' && onEditListing && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onEditListing(listing);
                          }}
                          className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1A1D24] px-3 text-xs font-semibold text-white hover:bg-[#232732] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>
                      )}
                      {canDelete && onDeleteListing && (
                        <button
                          type="button"
                          onClick={() => setConfirmingDelete(true)}
                          className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#EE2B3B]/35 bg-[#EE2B3B]/10 px-3 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EE2B3B]/20 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {session.isAdmin && !isOwner ? 'Excluir (Admin)' : 'Excluir'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox de Zoom */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-black/95"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxOpen(false);
            setZoomScale(1);
          }}
        >
          <div
            className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="truncate text-sm font-semibold text-white">{currentImageLabel}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={cycleZoom}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#16181D] px-3 text-xs font-semibold text-white hover:bg-[#232732] cursor-pointer"
              >
                {zoomScale > 1 ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
                Zoom {zoomScale}x
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxOpen(false);
                  setZoomScale(1);
                }}
                aria-label="Fechar zoom"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#16181D] text-white hover:bg-[#232732] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 overflow-auto p-4 sm:p-8 flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              onClick={cycleZoom}
              className="cursor-zoom-in transition-transform duration-200 origin-center"
              style={{ transform: `scale(${zoomScale})` }}
            >
              <SafeImage
                src={currentImageUrl}
                alt={currentImageLabel}
                className="max-h-[85vh] max-w-[94vw] rounded-lg object-contain shadow-2xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
