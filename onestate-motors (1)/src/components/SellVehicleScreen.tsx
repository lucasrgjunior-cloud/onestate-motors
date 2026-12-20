import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Phone,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { createVehicleListing, updateVehicleListing } from '../services/listingsService';
import type { UserSession, VehicleListing } from '../types';
import {
  containsSuspiciousUrl,
  extractDigits,
  FIELD_LIMITS,
  formatBrazilianPhone,
  validateBrazilianWhatsApp,
  validateImageFile,
} from '../utils/security';
import { SafeImage } from './SafeImage';

const MAX_PHOTOS = 3;

interface SelectedPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

interface SellVehicleScreenProps {
  session: UserSession;
  editingListing?: VehicleListing | null;
  onCancel: () => void;
  onSuccess: (listingModel: string, isEdit: boolean, persistedToCloud: boolean) => void;
  onErrorToast: (title: string, description?: string) => void;
}

export function SellVehicleScreen({
  session,
  editingListing = null,
  onCancel,
  onSuccess,
  onErrorToast,
}: SellVehicleScreenProps) {
  const isEditMode = Boolean(editingListing);

  const [modelName, setModelName] = useState(editingListing?.modelName ?? '');
  const [details, setDetails] = useState(editingListing?.details ?? '');
  const [priceKKStr, setPriceKKStr] = useState(
    editingListing?.priceKK != null ? String(editingListing.priceKK) : ''
  );
  const [pricePXStr, setPricePXStr] = useState(
    editingListing?.pricePX != null ? String(editingListing.pricePX) : ''
  );
  const [whatsappMasked, setWhatsappMasked] = useState(
    editingListing?.whatsappDigits ? formatBrazilianPhone(editingListing.whatsappDigits) : ''
  );

  const [selectedPhotos, setSelectedPhotos] = useState<SelectedPhoto[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [whatsappError, setWhatsappError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const selectedPhotosRef = useRef<SelectedPhoto[]>([]);
  selectedPhotosRef.current = selectedPhotos;

  // Limpa object URLs temporários ao desmontar
  useEffect(() => {
    return () => {
      for (const item of selectedPhotosRef.current) {
        if (item.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
    };
  }, []);

  const existingEditPhotos = editingListing
    ? editingListing.photos.length > 0
      ? editingListing.photos
      : [editingListing.carPhotoUrl, editingListing.documentPhotoUrl].filter(Boolean)
    : [];

  const handlePhotosPick = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = MAX_PHOTOS - selectedPhotos.length;
    if (remainingSlots <= 0) {
      const msg = `Você já atingiu o limite máximo de ${MAX_PHOTOS} fotos.`;
      setPhotoError(msg);
      onErrorToast('Limite de fotos atingido', msg);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const pickedFiles = Array.from(fileList);
    if (pickedFiles.length > remainingSlots) {
      const msg = `Você pode adicionar no máximo mais ${remainingSlots} ${
        remainingSlots === 1 ? 'foto' : 'fotos'
      } (limite de ${MAX_PHOTOS} por anúncio).`;
      setPhotoError(msg);
      onErrorToast('Limite de 3 fotos', msg);
    } else {
      setPhotoError(null);
    }

    const candidates = pickedFiles.slice(0, remainingSlots);
    const accepted: SelectedPhoto[] = [];

    for (const file of candidates) {
      const check = await validateImageFile(file);
      if (!check.valid) {
        const errMsg = check.error || 'Arquivo inválido.';
        setPhotoError(errMsg);
        onErrorToast('Imagem rejeitada', errMsg);
        continue;
      }
      accepted.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (accepted.length > 0) {
      setSelectedPhotos((prev) => [...prev, ...accepted].slice(0, MAX_PHOTOS));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removePhoto = (photoId: string) => {
    setSelectedPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== photoId);
    });
    setPhotoError(null);
  };

  const makeCoverPhoto = (photoId: string) => {
    setSelectedPhotos((prev) => {
      const index = prev.findIndex((p) => p.id === photoId);
      if (index <= 0) return prev;
      const target = prev[index];
      return [target, ...prev.filter((p) => p.id !== photoId)];
    });
  };

  const sanitizePriceInput = (raw: string, allowDecimal: boolean): string => {
    const cleaned = allowDecimal
      ? raw.replace(',', '.').replace(/[^0-9.]/g, '')
      : raw.replace(/[^0-9]/g, '');
    if (!allowDecimal) return cleaned.slice(0, 7);
    const parts = cleaned.split('.');
    const intPart = parts[0].slice(0, 6);
    if (parts.length === 1) return intPart;
    return `${intPart}.${parts.slice(1).join('').slice(0, 2)}`;
  };

  const handleWhatsAppChange = (raw: string) => {
    if (containsSuspiciousUrl(raw)) {
      setWhatsappError('Links externos não são permitidos. Digite apenas DDD e número do WhatsApp.');
      setWhatsappMasked('');
      return;
    }
    setWhatsappError(null);
    setWhatsappMasked(formatBrazilianPhone(raw));
  };

  const parseNumericPrice = (raw: string, minVal: number, maxVal: number): number | null => {
    const normalized = raw.replace(',', '.').trim();
    if (!normalized) return null;
    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return NaN;
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed < minVal || parsed > maxVal) return NaN;
    return parsed;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (modelName.trim().length < FIELD_LIMITS.modelNameMin) {
      setFormError('Informe o nome ou modelo do carro (ex: Ferrari, Lamborghini, Civic).');
      return;
    }

    if (!isEditMode) {
      if (selectedPhotos.length < 1) {
        setPhotoError('Envie pelo menos 1 foto do veículo para publicar o anúncio.');
        setFormError('É obrigatório enviar pelo menos 1 foto do veículo (máximo 3).');
        return;
      }
      if (selectedPhotos.length > MAX_PHOTOS) {
        setPhotoError(`Envie no máximo ${MAX_PHOTOS} fotos.`);
        setFormError(`Limite máximo de ${MAX_PHOTOS} fotos por anúncio.`);
        return;
      }
    }

    const parsedKK = parseNumericPrice(priceKKStr, FIELD_LIMITS.priceKKMin, FIELD_LIMITS.priceKKMax);
    const parsedPX = parseNumericPrice(pricePXStr, FIELD_LIMITS.pricePXMin, FIELD_LIMITS.pricePXMax);

    if (Number.isNaN(parsedKK)) {
      setFormError('Valor em KK inválido. Informe um número positivo entre 0,01 e 999.999.');
      return;
    }

    if (Number.isNaN(parsedPX)) {
      setFormError('Valor em PX inválido. Informe um número positivo entre 1 e 9.999.999.');
      return;
    }

    if (parsedKK === null && parsedPX === null) {
      setFormError('Preencha pelo menos um preço: valor em KK ou valor em PX.');
      return;
    }

    if (containsSuspiciousUrl(whatsappMasked)) {
      setWhatsappError('Links externos não são permitidos. Informe apenas seu número com DDD.');
      setFormError('Número de WhatsApp inválido.');
      return;
    }

    const digits = extractDigits(whatsappMasked);
    if (!validateBrazilianWhatsApp(digits)) {
      setWhatsappError('Informe um WhatsApp brasileiro válido com DDD no formato (XX) XXXXX-XXXX.');
      setFormError('Informe um WhatsApp válido com DDD no formato (XX) XXXXX-XXXX.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditMode && editingListing) {
        await updateVehicleListing(session, editingListing, {
          modelName,
          details,
          priceKK: parsedKK,
          pricePX: parsedPX,
          whatsappDigits: digits,
        });
        onSuccess(modelName.trim(), true, !editingListing.isLocalOnly);
      } else {
        const result = await createVehicleListing(session, {
          modelName,
          details,
          photoFiles: selectedPhotos.map((p) => p.file),
          priceKK: parsedKK,
          pricePX: parsedPX,
          whatsappDigits: digits,
        });
        onSuccess(result.listing.modelName, false, result.persistedToCloud);
      }
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Erro ao salvar o anúncio.';
      if (msg.startsWith('{') && msg.includes('"operationType"')) {
        try {
          const parsed = JSON.parse(msg) as { error?: string };
          if (parsed.error?.toLowerCase().includes('permission')) {
            msg =
              'Permissão negada pelo banco de dados. Confira se seu e-mail foi verificado (ou entre com Google) e tente novamente.';
          } else {
            msg = 'Não foi possível salvar o anúncio no banco online. Verifique sua conexão e tente novamente.';
          }
        } catch {
          msg = 'Não foi possível salvar o anúncio no banco online.';
        }
      }
      setFormError(msg);
      onErrorToast('Falha ao publicar anúncio', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#9CA3AF] transition-colors hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </button>
      </div>

      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
          {isEditMode ? 'Editar anúncio' : 'Anunciar veículo'}
        </h1>
        <p className="mt-1.5 text-sm text-[#9CA3AF]">
          {isEditMode
            ? 'Atualize modelo, detalhes, valores ou WhatsApp do seu veículo.'
            : 'Preencha os dados do carro e envie de 1 a 3 fotos (ex: veículo, documento ou tuning) para publicar imediatamente.'}
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-[#EE2B3B]/40 bg-[#EE2B3B]/10 px-4 py-3.5 text-sm text-[#FCA5A5]"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8" noValidate>
        {/* Bloco 1: Identificação do Veículo */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 sm:p-7">
          <h2 className="text-base font-bold text-white">1. Dados do veículo</h2>
          <div className="mt-5 grid gap-5">
            <div>
              <label
                htmlFor="sell-model"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Nome / Modelo do carro <span className="text-[#EE2B3B]">*</span>
              </label>
              <input
                id="sell-model"
                type="text"
                maxLength={FIELD_LIMITS.modelNameMax}
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="Ex: Ferrari 488 Pista, Lamborghini Huracán, Honda Civic Type R"
                className="h-12 w-full rounded-lg border border-white/[0.1] bg-[#0E0F12] px-4 text-sm text-white placeholder-[#6B7280] focus:border-[#EE2B3B] focus:outline-none"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="sell-details"
                  className="block text-xs font-medium text-[#D1D5DB]"
                >
                  Detalhes e observações <span className="text-[#6B7280]">(opcional)</span>
                </label>
                <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                  {details.length}/{FIELD_LIMITS.detailsMax}
                </span>
              </div>
              <textarea
                id="sell-details"
                rows={3}
                maxLength={FIELD_LIMITS.detailsMax}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Ex: Full tunado Stage 3, nitro máximo, servidor Los Angeles BR, aceito troca com volta..."
                className="w-full rounded-lg border border-white/[0.1] bg-[#0E0F12] p-4 text-sm text-white placeholder-[#6B7280] focus:border-[#EE2B3B] focus:outline-none resize-none"
              />
            </div>
          </div>
        </section>

        {/* Bloco 2: Fotos do Veículo (Mínimo 1, Máximo 3, sem recorte) */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                2. Fotos do veículo {!isEditMode && <span className="text-[#EE2B3B]">*</span>}
              </h2>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                1 foto obrigatória, no máximo 3 fotos (JPG, PNG ou WebP, até 5 MB cada). As fotos são
                exibidas por inteiro, sem cortes.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs shrink-0">
              {!isEditMode && (
                <span className="font-mono font-semibold text-[#D1D5DB] tabular-nums">
                  {selectedPhotos.length}/{MAX_PHOTOS} fotos
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Validação segura</span>
              </span>
            </div>
          </div>

          {isEditMode ? (
            <>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {existingEditPhotos.map((url, idx) => (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-xl border border-white/[0.1] bg-[#090A0D]"
                  >
                    <div className="flex aspect-[16/10] w-full items-center justify-center bg-[#090A0D] p-1">
                      <SafeImage
                        src={url}
                        alt={`Foto ${idx + 1} de ${modelName}`}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="border-t border-white/[0.08] bg-[#12141A] px-3 py-2 text-xs text-[#9CA3AF]">
                      {idx === 0 ? 'Foto 1 (Capa)' : `Foto ${idx + 1}`}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-[#8B92A5]">
                Para manter a integridade do anúncio, as fotos não podem ser alteradas após a
                publicação. Caso precise trocar as fotos, exclua e crie um novo anúncio.
              </p>
            </>
          ) : (
            <div className="mt-5 space-y-4">
              {selectedPhotos.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedPhotos.map((photo, idx) => (
                    <div
                      key={photo.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#090A0D]"
                    >
                      <div className="flex aspect-[16/10] w-full items-center justify-center bg-[#090A0D] p-1">
                        <SafeImage
                          src={photo.previewUrl}
                          alt={`Pré-visualização foto ${idx + 1}`}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] bg-[#12141A] px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {idx === 0 ? 'Foto 1 · Capa' : `Foto ${idx + 1}`}
                          </p>
                          <p className="text-[11px] text-[#8B92A5] truncate">{photo.file.name}</p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => makeCoverPhoto(photo.id)}
                              title="Definir como foto principal (capa)"
                              className="inline-flex h-8 items-center gap-1 rounded border border-white/[0.1] bg-[#1A1D24] px-2 text-[11px] font-semibold text-[#D1D5DB] hover:text-white cursor-pointer"
                            >
                              <Star className="h-3 w-3 text-amber-400" />
                              Capa
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removePhoto(photo.id)}
                            aria-label={`Remover foto ${idx + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#EE2B3B]/30 bg-[#EE2B3B]/10 text-[#FCA5A5] hover:bg-[#EE2B3B]/20 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedPhotos.length < MAX_PHOTOS && (
                <label
                  htmlFor="upload-vehicle-photos"
                  className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-9 text-center transition-colors cursor-pointer ${
                    photoError
                      ? 'border-[#EE2B3B]/70 bg-[#EE2B3B]/5'
                      : 'border-white/[0.16] bg-[#0E0F12] hover:border-[#EE2B3B]/60 hover:bg-[#13151B]'
                  }`}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#1A1D24] text-[#D1D5DB]">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-white">
                    {selectedPhotos.length === 0
                      ? 'Enviar foto do veículo (1 obrigatória, até 3 fotos)'
                      : `Adicionar mais fotos (${MAX_PHOTOS - selectedPhotos.length} ${
                          MAX_PHOTOS - selectedPhotos.length === 1 ? 'vaga restante' : 'vagas restantes'
                        })`}
                  </p>
                  <p className="mt-1 text-xs text-[#8B92A5]">
                    Você pode incluir print do carro, documento do jogo ou detalhes do tuning
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#16181D] px-4 py-2 text-xs font-semibold text-white">
                    <Upload className="h-3.5 w-3.5" />
                    Selecionar {selectedPhotos.length === 0 ? 'imagens' : 'mais imagens'}
                  </span>
                </label>
              )}

              <input
                ref={fileInputRef}
                id="upload-vehicle-photos"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => void handlePhotosPick(e.target.files)}
                className="sr-only"
              />

              {photoError && <p className="text-xs text-[#FCA5A5]">{photoError}</p>}
            </div>
          )}
        </section>

        {/* Bloco 3: Preços no Jogo e WhatsApp */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 sm:p-7">
          <h2 className="text-base font-bold text-white">3. Preço no jogo e contato</h2>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Preencha pelo menos um valor (KK ou PX). Você pode informar ambos para facilitar a
            venda.
          </p>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sell-price-kk"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Valor em KK <span className="text-[#6B7280]">(ex: 25)</span>
              </label>
              <div className="relative">
                <input
                  id="sell-price-kk"
                  type="text"
                  inputMode="decimal"
                  maxLength={9}
                  value={priceKKStr}
                  onChange={(e) => setPriceKKStr(sanitizePriceInput(e.target.value, true))}
                  placeholder="25"
                  className="h-12 w-full rounded-lg border border-white/[0.1] bg-[#0E0F12] pl-4 pr-14 font-mono text-sm text-white placeholder-[#6B7280] tabular-nums focus:border-[#EE2B3B] focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-[#EE2B3B]">
                  KK
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="sell-price-px"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Valor em PX <span className="text-[#6B7280]">(ex: 100)</span>
              </label>
              <div className="relative">
                <input
                  id="sell-price-px"
                  type="text"
                  inputMode="numeric"
                  maxLength={7}
                  value={pricePXStr}
                  onChange={(e) => setPricePXStr(sanitizePriceInput(e.target.value, false))}
                  placeholder="100"
                  className="h-12 w-full rounded-lg border border-white/[0.1] bg-[#0E0F12] pl-4 pr-14 font-mono text-sm text-white placeholder-[#6B7280] tabular-nums focus:border-[#EE2B3B] focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-amber-400">
                  PX
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 max-w-md">
            <label
              htmlFor="sell-whatsapp"
              className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
            >
              WhatsApp para contato <span className="text-[#EE2B3B]">*</span>
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <input
                id="sell-whatsapp"
                type="tel"
                inputMode="numeric"
                value={whatsappMasked}
                onChange={(e) => handleWhatsAppChange(e.target.value)}
                placeholder="(11) 99999-9999"
                maxLength={15}
                className={`h-12 w-full rounded-lg border bg-[#0E0F12] pl-10 pr-4 font-mono text-sm text-white placeholder-[#6B7280] tabular-nums focus:outline-none ${
                  whatsappError
                    ? 'border-[#EE2B3B] focus:border-[#EE2B3B]'
                    : 'border-white/[0.1] focus:border-[#EE2B3B]'
                }`}
                required
              />
            </div>
            {whatsappError ? (
              <p className="mt-1.5 text-xs text-[#FCA5A5]">{whatsappError}</p>
            ) : (
              <p className="mt-1.5 text-xs text-[#7D8597]">
                Apenas números com DDD. O link sempre abre exclusivamente em https://wa.me/55...
              </p>
            )}
          </div>
        </section>

        {/* Aviso de expiração automática e botões de ação */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <p className="text-xs text-[#8B92A5]">
            Você poderá editar ou excluir seu anúncio quando quiser. Anúncios não vendidos são
            removidos automaticamente após 90 dias.
          </p>
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="h-12 rounded-lg border border-white/[0.1] bg-[#16181D] px-6 text-sm font-semibold text-[#D1D5DB] transition-colors hover:bg-[#1E2128] hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#EE2B3B] px-7 text-sm font-bold text-white transition-colors hover:bg-[#FF3B4B] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isEditMode ? 'Salvando alterações...' : 'Publicando anúncio...'}
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  {isEditMode ? 'Salvar alterações' : 'Publicar anúncio na vitrine'}
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
