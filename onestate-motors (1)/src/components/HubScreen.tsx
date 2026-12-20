import { ArrowUpRight, CarFront, PlusCircle, ShieldCheck } from 'lucide-react';
import { HERO_SHOWROOM_IMAGE } from '../data/seedListings';
import type { AppView, UserSession } from '../types';
import { SafeImage } from './SafeImage';

interface HubScreenProps {
  session: UserSession;
  activeListingsCount: number;
  myListingsCount: number;
  onNavigate: (view: AppView) => void;
}

export function HubScreen({
  session,
  activeListingsCount,
  myListingsCount,
  onNavigate,
}: HubScreenProps) {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Cabeçalho de boas-vindas */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#16181D]">
        <SafeImage
          src={HERO_SHOWROOM_IMAGE}
          alt="Garagem OneState Motors"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E0F12] via-[#0E0F12]/85 to-[#0E0F12]/45" />

        <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-12 lg:py-14">
          <p className="text-xs font-medium text-[#9CA3AF]">
            Bem-vindo, <span className="text-white font-semibold">{session.displayName}</span>
            <span className="mx-2 text-white/25">·</span>
            <span>{activeListingsCount} veículos ativos na vitrine</span>
          </p>
          <h1 className="mt-3 max-w-2xl text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
            O que você deseja fazer hoje no OneState Motors?
          </h1>
          <p className="mt-3 max-w-xl text-sm sm:text-base text-[#C4C9D4] leading-relaxed">
            Escolha entre anunciar seu veículo com documento comprovado ou explorar as melhores
            ofertas em KK e PX da comunidade.
          </p>
        </div>
      </section>

      {/* Dois Cards Principais em Destaque */}
      <section aria-label="Ações principais" className="mt-8 grid gap-6 md:grid-cols-2 items-stretch">
        {/* Card 1: ANUNCIAR VEÍCULO */}
        <button
          type="button"
          onClick={() => onNavigate('sell')}
          className="group relative flex flex-col justify-between rounded-2xl border border-[#EE2B3B]/35 bg-[#16181D] p-7 sm:p-9 text-left transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#EE2B3B]/70 hover:bg-[#1A1D24] cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-13 w-13 items-center justify-center rounded-xl bg-[#EE2B3B] text-white">
                <PlusCircle className="h-7 w-7" />
              </div>
              <ArrowUpRight className="h-6 w-6 text-[#9CA3AF] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
            </div>

            <h2 className="mt-7 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Anunciar Veículo
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
              Publique seu carro em minutos com de 1 a 3 fotos (carro, documento ou tuning), preços
              em KK e/ou PX e link direto para o seu WhatsApp.
            </p>
          </div>

          <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-5">
            <span className="text-xs text-[#9CA3AF]">
              Publicação imediata na vitrine
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EE2B3B] px-4 py-2 text-xs font-bold text-white transition-colors group-hover:bg-[#FF3B4B] whitespace-nowrap">
              Criar anúncio
            </span>
          </div>
        </button>

        {/* Card 2: COMPRAR VEÍCULO */}
        <button
          type="button"
          onClick={() => onNavigate('buy')}
          className="group relative flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#16181D] p-7 sm:p-9 text-left transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-[#1A1D24] cursor-pointer"
        >
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-13 w-13 items-center justify-center rounded-xl bg-[#232732] text-white border border-white/[0.08]">
                <CarFront className="h-7 w-7" />
              </div>
              <ArrowUpRight className="h-6 w-6 text-[#9CA3AF] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
            </div>

            <h2 className="mt-7 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Comprar Veículo
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
              Explore a vitrine em grade ou modo detalhado, filtre por modelo ou moeda aceita
              (KK / PX), amplie as fotos do carro e feche negócio no WhatsApp.
            </p>
          </div>

          <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-5">
            <span className="font-mono text-xs text-[#C4C9D4] tabular-nums">
              {activeListingsCount} {activeListingsCount === 1 ? 'oferta disponível' : 'ofertas disponíveis'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#0E0F12] transition-colors group-hover:bg-[#E5E7EB] whitespace-nowrap">
              Explorar vitrine
            </span>
          </div>
        </button>
      </section>

      {/* Faixa inferior discreta de confiança e acesso a Meus Anúncios */}
      <section className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-[#14161B] px-6 py-4">
        <div className="flex items-center gap-3 text-sm text-[#C4C9D4]">
          <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0" />
          <span>
            Todas as fotos são validadas com segurança e exibidas por inteiro para máxima clareza
            na negociação.
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('my-listings')}
          className="text-sm font-semibold text-[#EE2B3B] hover:text-[#FF4D5E] whitespace-nowrap shrink-0 text-left sm:text-right cursor-pointer"
        >
          Gerenciar meus anúncios ({myListingsCount})
        </button>
      </section>
    </main>
  );
}
