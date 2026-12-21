import {
  ArrowUpRight,
  Building2,
  CarFront,
  Crosshair,
  PlusCircle,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import {
  getCategoryMeta,
  LISTING_CATEGORIES,
  type CityName,
  type ListingCategory,
} from '../config';
import { HERO_SHOWROOM_IMAGE } from '../data/seedListings';
import type { AppView, UserSession } from '../types';
import { SafeImage } from './SafeImage';

interface HubScreenProps {
  session: UserSession;
  selectedCity: CityName;
  selectedCategory: ListingCategory;
  categoryCounts: Record<ListingCategory, number>;
  myListingsCount: number;
  onSelectCategory: (category: ListingCategory) => void;
  onStartAction: (action: 'buy' | 'sell', category: ListingCategory) => void;
  onNavigate: (view: AppView) => void;
}

const CATEGORY_ICONS: Record<ListingCategory, typeof CarFront> = {
  carros: CarFront,
  armas: Crosshair,
  empresas: Building2,
};

export function HubScreen({
  session,
  selectedCity,
  selectedCategory,
  categoryCounts,
  myListingsCount,
  onSelectCategory,
  onStartAction,
  onNavigate,
}: HubScreenProps) {
  const totalCityListings =
    categoryCounts.carros + categoryCounts.armas + categoryCounts.empresas;
  const activeMeta = getCategoryMeta(selectedCategory);
  const selectedCategoryCount = categoryCounts[selectedCategory];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Cabeçalho de boas-vindas com contexto da cidade */}
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#16181D]">
        <SafeImage
          src={HERO_SHOWROOM_IMAGE}
          alt="OneState Motors Marketplace"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0E0F12] via-[#0E0F12]/85 to-[#0E0F12]/45" />

        <div className="relative z-10 px-6 py-9 sm:px-10 sm:py-11">
          <p className="text-xs font-medium text-[#9CA3AF]">
            Bem-vindo, <span className="text-white font-semibold">{session.displayName}</span>
            <span className="mx-2 text-white/25">·</span>
            <span>
              Cidade: <strong className="text-white">{selectedCity}</strong>
            </span>
            <span className="mx-2 text-white/25">·</span>
            <span className="tabular-nums">
              {totalCityListings} {totalCityListings === 1 ? 'anúncio ativo' : 'anúncios ativos'}
            </span>
          </p>
          <h1 className="mt-3 max-w-2xl text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
            O que você deseja negociar hoje em {selectedCity}?
          </h1>
          <p className="mt-3 max-w-xl text-sm sm:text-base text-[#C4C9D4] leading-relaxed">
            Escolha a categoria desejada (Carros, Armas ou Empresas) e selecione se quer comprar ou
            vender com contato direto no WhatsApp.
          </p>
        </div>
      </section>

      {/* Passo 1: Seleção da Categoria */}
      <section aria-label="Escolha a categoria" className="mt-8">
        <div className="flex items-baseline justify-between gap-4 mb-3.5">
          <h2 className="text-sm font-bold text-[#E5E7EB]">1. Escolha a categoria</h2>
          <span className="text-xs text-[#8B92A5]">Filtrando anúncios em {selectedCity}</span>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-3">
          {LISTING_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const isSelected = selectedCategory === cat.id;
            const count = categoryCounts[cat.id];

            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectCategory(cat.id)}
                className={`flex items-center justify-between gap-4 rounded-xl border p-4 sm:p-5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#EE2B3B] bg-[#EE2B3B]/10 text-white'
                    : 'border-white/[0.08] bg-[#16181D] text-[#D1D5DB] hover:border-white/20 hover:bg-[#1A1D24]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-lg shrink-0 ${
                      isSelected
                        ? 'bg-[#EE2B3B] text-white'
                        : 'bg-[#232732] text-[#C4C9D4] border border-white/[0.06]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-base font-bold text-white truncate">{cat.label}</p>
                    <p className="text-xs text-[#9CA3AF] tabular-nums">
                      {count} {count === 1 ? 'oferta ativa' : 'ofertas ativas'}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                    isSelected ? 'text-[#EE2B3B]' : 'text-[#6B7280]'
                  }`}
                >
                  {isSelected ? 'Selecionada' : 'Escolher'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Passo 2: Dois Cards Principais em Destaque (Vender / Comprar) */}
      <section aria-label="Escolha a ação" className="mt-7">
        <div className="mb-3.5">
          <h2 className="text-sm font-bold text-[#E5E7EB]">
            2. Escolha o que fazer em {activeMeta.label}
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2 items-stretch">
          {/* Card 1: VENDER */}
          <button
            type="button"
            onClick={() => onStartAction('sell', selectedCategory)}
            className="group relative flex flex-col justify-between rounded-2xl border border-[#EE2B3B]/35 bg-[#16181D] p-7 sm:p-9 text-left transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#EE2B3B]/70 hover:bg-[#1A1D24] cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-xl bg-[#EE2B3B] text-white">
                  <PlusCircle className="h-7 w-7" />
                </div>
                <ArrowUpRight className="h-6 w-6 text-[#9CA3AF] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
              </div>

              <h3 className="mt-7 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Vender {activeMeta.label}
              </h3>
              <p className="mt-2.5 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                Publique seu anúncio em <strong className="text-[#E5E7EB]">{selectedCity}</strong>{' '}
                com 1 foto otimizada, preços em KK e/ou PX e link direto para o seu WhatsApp.
              </p>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-5">
              <span className="text-xs text-[#9CA3AF]">
                Publicação imediata em {activeMeta.label}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EE2B3B] px-4 py-2 text-xs font-bold text-white transition-colors group-hover:bg-[#FF3B4B] whitespace-nowrap">
                Criar anúncio
              </span>
            </div>
          </button>

          {/* Card 2: COMPRAR */}
          <button
            type="button"
            onClick={() => onStartAction('buy', selectedCategory)}
            className="group relative flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#16181D] p-7 sm:p-9 text-left transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-[#1A1D24] cursor-pointer"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-xl bg-[#232732] text-white border border-white/[0.08]">
                  <ShoppingBag className="h-7 w-7" />
                </div>
                <ArrowUpRight className="h-6 w-6 text-[#9CA3AF] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
              </div>

              <h3 className="mt-7 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Comprar {activeMeta.label}
              </h3>
              <p className="mt-2.5 text-sm sm:text-base text-[#9CA3AF] leading-relaxed">
                Explore a vitrine de <strong className="text-[#E5E7EB]">{activeMeta.label}</strong>{' '}
                em <strong className="text-[#E5E7EB]">{selectedCity}</strong>, filtre por KK ou PX,
                alterne entre categorias e feche negócio no WhatsApp.
              </p>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-5">
              <span className="font-mono text-xs text-[#C4C9D4] tabular-nums">
                {selectedCategoryCount}{' '}
                {selectedCategoryCount === 1 ? 'oferta disponível' : 'ofertas disponíveis'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#0E0F12] transition-colors group-hover:bg-[#E5E7EB] whitespace-nowrap">
                Explorar vitrine
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Faixa inferior discreta de confiança e acesso a Meus Anúncios */}
      <section className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-[#14161B] px-6 py-4">
        <div className="flex items-center gap-3 text-sm text-[#C4C9D4]">
          <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0" />
          <span>
            Anúncios separados por cidade e categoria, com foto otimizada sem cortes e negociação
            direta no WhatsApp.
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
