import React, { useState } from 'react';
import { ArrowRight, ChevronDown, MapPin, X } from 'lucide-react';
import { AVAILABLE_CITIES, DEFAULT_CITY, type CityName } from '../config';
import { HERO_SHOWROOM_IMAGE } from '../data/seedListings';
import { SafeImage } from './SafeImage';

interface CitySelectorModalProps {
  currentCity: CityName | null;
  userDisplayName: string;
  isInitialGate: boolean;
  onConfirmCity: (city: CityName) => void;
  onClose?: () => void;
}

export function CitySelectorModal({
  currentCity,
  userDisplayName,
  isInitialGate,
  onConfirmCity,
  onClose,
}: CitySelectorModalProps) {
  const [pickedCity, setPickedCity] = useState<CityName>(currentCity ?? DEFAULT_CITY);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmCity(pickedCity);
  };

  if (isInitialGate) {
    return (
      <div className="relative min-h-screen bg-[#0E0F12] text-[#F4F5F7] flex items-center justify-center px-4 py-10 overflow-hidden">
        <SafeImage
          src={HERO_SHOWROOM_IMAGE}
          alt="OneState Motors"
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0E0F12]/80 via-[#0E0F12]/90 to-[#0E0F12]" />

        <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#16181D]/95 p-6 sm:p-8 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between">
            <span className="text-lg font-extrabold tracking-tight text-white">
              OneState <span className="text-[#EE2B3B]">Motors</span>
            </span>
          </div>

          <div className="mt-6">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#EE2B3B]/15 text-[#EE2B3B] border border-[#EE2B3B]/30">
              <MapPin className="h-5 w-5" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
              Selecione sua cidade
            </h1>
            <p className="mt-2 text-sm text-[#9CA3AF] leading-relaxed">
              Olá, <span className="font-semibold text-white">{userDisplayName}</span>. Escolha a
              cidade do servidor para ver e publicar anúncios de carros, armas e empresas.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="city-select-initial"
                className="block text-xs font-medium text-[#D1D5DB] mb-2"
              >
                Cidade disponível
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <select
                  id="city-select-initial"
                  value={pickedCity}
                  onChange={(e) => setPickedCity(e.target.value as CityName)}
                  className="h-12 w-full appearance-none rounded-lg border border-white/[0.12] bg-[#0E0F12] pl-10 pr-10 text-sm font-semibold text-white focus:border-[#EE2B3B] focus:outline-none cursor-pointer"
                >
                  {AVAILABLE_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              </div>
              <p className="mt-2 text-xs text-[#8B92A5]">
                Você poderá alterar a cidade depois pelo menu superior quando novas cidades forem
                adicionadas.
              </p>
            </div>

            <button
              type="submit"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#EE2B3B] px-5 text-sm font-bold text-white transition-colors hover:bg-[#FF3B4B] cursor-pointer"
            >
              Continuar em {pickedCity}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="city-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#16181D] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="city-modal-title" className="text-lg font-bold text-white">
              Trocar cidade
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Os anúncios exibidos e publicados serão filtrados pela cidade selecionada.
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar seleção de cidade"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0E0F12] text-[#9CA3AF] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label
              htmlFor="city-select-modal"
              className="block text-xs font-medium text-[#D1D5DB] mb-2"
            >
              Selecione a cidade
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <select
                id="city-select-modal"
                value={pickedCity}
                onChange={(e) => setPickedCity(e.target.value as CityName)}
                className="h-11 w-full appearance-none rounded-lg border border-white/[0.12] bg-[#0E0F12] pl-10 pr-10 text-sm font-semibold text-white focus:border-[#EE2B3B] focus:outline-none cursor-pointer"
              >
                {AVAILABLE_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-lg border border-white/[0.1] bg-[#0E0F12] px-4 text-xs font-semibold text-[#D1D5DB] hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              className="h-10 rounded-lg bg-[#EE2B3B] px-5 text-xs font-bold text-white hover:bg-[#FF3B4B] cursor-pointer"
            >
              Confirmar cidade
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
