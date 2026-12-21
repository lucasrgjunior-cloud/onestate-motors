import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Building2,
  CarFront,
  Crosshair,
  Images,
  LayoutGrid,
  MapPin,
  Pencil,
  PlusCircle,
  Rows3,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  getCategoryMeta,
  LISTING_CATEGORIES,
  type CityName,
  type ListingCategory,
} from '../config';
import { getListingRemainingDays, isListingExpired } from '../services/listingsService';
import type { CurrencyFilter, SortOption, UserSession, VehicleListing } from '../types';
import { formatPriceKK, formatPricePX } from '../utils/security';
import { SafeImage } from './SafeImage';

type CatalogViewMode = 'standard' | 'grid';

const CATEGORY_ICONS: Record<ListingCategory, typeof CarFront> = {
  carros: CarFront,
  armas: Crosshair,
  empresas: Building2,
};

interface BuyVehiclesScreenProps {
  session: UserSession;
  selectedCity: CityName;
  selectedCategory: ListingCategory;
  listings: VehicleListing[];
  isLoading?: boolean;
  onSelectCategory: (category: ListingCategory) => void;
  onSelectListing: (listing: VehicleListing) => void;
  onGoToSell: () => void;
  onEditListing: (listing: VehicleListing) => void;
  onDeleteListing: (listing: VehicleListing) => Promise<void>;
}

export function BuyVehiclesScreen({
  session,
  selectedCity,
  selectedCategory,
  listings,
  isLoading = false,
  onSelectCategory,
  onSelectListing,
  onGoToSell,
  onEditListing,
  onDeleteListing,
}: BuyVehiclesScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyFilter>('all');
  const [sortOption, setSortOption] = useState<SortOption>('recent');
  const [viewMode, setViewMode] = useState<CatalogViewMode>('grid');
  const [pendingDelete, setPendingDelete] = useState<VehicleListing | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const categoryMeta = getCategoryMeta(selectedCategory);
  const ActiveCategoryIcon = CATEGORY_ICONS[selectedCategory];

  // Apenas anúncios ativos, não expirados e pertencentes à cidade selecionada
  const cityActiveListings = useMemo(
    () =>
      listings.filter(
        (item) =>
          item.status === 'active' && !isListingExpired(item) && item.city === selectedCity
      ),
    [listings, selectedCity]
  );

  // Contagem por categoria dentro da cidade selecionada
  const categoryCounts = useMemo(() => {
    const counts: Record<ListingCategory, number> = {
      carros: 0,
      armas: 0,
      empresas: 0,
    };
    for (const item of cityActiveListings) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [cityActiveListings]);

  const categoryListings = useMemo(
    () => cityActiveListings.filter((item) => item.category === selectedCategory),
    [cityActiveListings, selectedCategory]
  );

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = categoryListings.filter((item) => {
      if (currencyFilter === 'kk' && (item.priceKK === null || item.priceKK <= 0)) {
        return false;
      }
      if (currencyFilter === 'px' && (item.pricePX === null || item.pricePX <= 0)) {
        return false;
      }
      if (q) {
        const hay = `${item.modelName} ${item.details} ${item.ownerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortOption === 'lowest-kk') {
        const valA = a.priceKK ?? Number.POSITIVE_INFINITY;
        const valB = b.priceKK ?? Number.POSITIVE_INFINITY;
        if (valA !== valB) return valA - valB;
        return b.createdAtMs - a.createdAtMs;
      }
      if (sortOption === 'lowest-px') {
        const valA = a.pricePX ?? Number.POSITIVE_INFINITY;
        const valB = b.pricePX ?? Number.POSITIVE_INFINITY;
        if (valA !== valB) return valA - valB;
        return b.createdAtMs - a.createdAtMs;
      }
      return b.createdAtMs - a.createdAtMs;
    });
  }, [categoryListings, currencyFilter, searchQuery, sortOption]);

  const filterTabs: { id: CurrencyFilter; label: string }[] = [
    { id: 'all', label: 'Todos' },
    { id: 'kk', label: 'Aceita KK' },
    { id: 'px', label: 'Aceita PX' },
  ];

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setDeletingId(target.id);
    setPendingDelete(null);
    try {
      await onDeleteListing(target);
    } finally {
      setDeletingId(null);
    }
  };

  const hasActiveFilters = searchQuery.trim().length > 0 || currencyFilter !== 'all';

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Cabeçalho da vitrine */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Comprar {categoryMeta.label}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1 text-[#E5E7EB] font-medium">
              <MapPin className="h-3.5 w-3.5 text-[#EE2B3B]" />
              {selectedCity}
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            {isLoading ? (
              <span>Sincronizando ofertas da comunidade...</span>
            ) : (
              <span>
                <span className="tabular-nums font-medium text-[#E5E7EB]">
                  {filteredListings.length}
                </span>{' '}
                {filteredListings.length === 1 ? 'anúncio disponível' : 'anúncios disponíveis'} em{' '}
                {categoryMeta.label}
              </span>
            )}
            {session.isAdmin && (
              <span className="text-[#EE2B3B] font-medium">· Modo moderação Admin ativo</span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToSell}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#EE2B3B] px-5 text-sm font-bold text-white transition-colors hover:bg-[#FF3B4B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <PlusCircle className="h-4 w-4" />
          Vender em {categoryMeta.label}
        </button>
      </div>

      {/* Abas rápidas de Categoria (Carros, Armas, Empresas) */}
      <section aria-label="Alternar categoria" className="mt-6">
        <div
          role="tablist"
          aria-label="Categorias do marketplace"
          className="grid grid-cols-3 gap-2 sm:inline-flex sm:items-center sm:gap-2 rounded-xl border border-white/[0.08] bg-[#16181D] p-1.5"
        >
          {LISTING_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const active = selectedCategory === cat.id;
            const count = categoryCounts[cat.id];

            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(cat.id)}
                className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3.5 sm:px-5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#EE2B3B] text-white'
                    : 'text-[#9CA3AF] hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{cat.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-white/90' : 'text-[#6B7280]'
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Barra de busca, filtros e alternador de visualização */}
      <section
        aria-label="Busca, filtros e modo de visualização"
        className="mt-4 rounded-2xl border border-white/[0.08] bg-[#16181D] p-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Busca */}
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={categoryMeta.searchPlaceholder}
              aria-label={`Buscar em ${categoryMeta.label}`}
              className="h-11 w-full rounded-lg border border-white/[0.1] bg-[#0E0F12] pl-10 pr-9 text-sm text-white placeholder-[#6B7280] focus:border-[#EE2B3B] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Filtro por moeda */}
          <div className="flex items-center gap-1 rounded-lg bg-[#0E0F12] p-1 border border-white/[0.08] shrink-0">
            {filterTabs.map((tab) => {
              const active = currencyFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCurrencyFilter(tab.id)}
                  className={`flex-1 lg:flex-none min-h-[38px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'bg-[#EE2B3B] text-white' : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Ordenação + Seletor Grade / Detalhado */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative flex-1 sm:flex-none sm:w-44">
              <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <select
                aria-label="Ordenar anúncios"
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                className="h-11 w-full appearance-none rounded-lg border border-white/[0.1] bg-[#0E0F12] pl-9 pr-7 text-xs font-semibold text-white focus:border-[#EE2B3B] focus:outline-none cursor-pointer"
              >
                <option value="recent">Mais recentes</option>
                <option value="lowest-kk">Menor preço (KK)</option>
                <option value="lowest-px">Menor preço (PX)</option>
              </select>
            </div>

            <div
              role="group"
              aria-label="Modo de visualização"
              className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0E0F12] p-1 shrink-0"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                title="Visualização em grade (mais anúncios na tela)"
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#232732] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <LayoutGrid className="h-4 w-4 shrink-0" />
                <span>Grade</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'standard'}
                onClick={() => setViewMode('standard')}
                title="Visualização ampliada (fotos maiores e mais detalhes)"
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'standard'
                    ? 'bg-[#232732] text-white'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Rows3 className="h-4 w-4 shrink-0" />
                <span>Detalhado</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Estado de Carregamento */}
      {isLoading ? (
        <section
          aria-label="Carregando anúncios"
          className={
            viewMode === 'grid'
              ? 'mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
              : 'mt-7 grid gap-6 lg:grid-cols-2'
          }
        >
          {Array.from({ length: viewMode === 'grid' ? 8 : 4 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#16181D] animate-pulse"
            >
              <div className="aspect-[16/10] w-full bg-[#1E2128]" />
              <div className={viewMode === 'grid' ? 'p-3.5 space-y-2' : 'p-5 space-y-3'}>
                <div className="h-4 w-3/4 rounded bg-[#232732]" />
                <div className="h-3 w-1/2 rounded bg-[#1E2128]" />
                <div className="pt-2 flex gap-2">
                  <div className="h-6 w-16 rounded bg-[#232732]" />
                  <div className="h-6 w-16 rounded bg-[#1E2128]" />
                </div>
              </div>
            </div>
          ))}
        </section>
      ) : filteredListings.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#16181D] px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#232732] text-[#9CA3AF]">
            <ActiveCategoryIcon className="h-7 w-7" />
          </div>
          {categoryListings.length === 0 && !hasActiveFilters ? (
            <>
              <h2 className="mt-4 text-lg font-bold text-white">
                Nenhum anúncio em {categoryMeta.label} em {selectedCity}
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-[#9CA3AF]">
                Seja o primeiro a publicar em {categoryMeta.label} na cidade de {selectedCity} com
                foto otimizada e negociação direta no WhatsApp.
              </p>
              <button
                type="button"
                onClick={onGoToSell}
                className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-[#EE2B3B] px-5 text-sm font-bold text-white transition-colors hover:bg-[#FF3B4B] cursor-pointer"
              >
                <PlusCircle className="h-4 w-4" />
                Anunciar em {categoryMeta.label}
              </button>
            </>
          ) : (
            <>
              <h2 className="mt-4 text-lg font-bold text-white">Nenhum anúncio encontrado</h2>
              <p className="mt-1.5 max-w-md text-sm text-[#9CA3AF]">
                Tente ajustar os filtros de busca ou limpar o termo pesquisado para ver todas as
                ofertas de {categoryMeta.label} em {selectedCity}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrencyFilter('all');
                  setSortOption('recent');
                }}
                className="mt-5 rounded-lg border border-white/[0.12] bg-[#1E2128] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#272B34] cursor-pointer"
              >
                Limpar filtros
              </button>
            </>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* Visualização em Grade (mais anúncios na tela com foto inteira sem cortes) */
        <section
          aria-label={`Vitrine de ${categoryMeta.label} em grade`}
          className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {filteredListings.map((listing) => {
            const isOwner = listing.ownerId === session.uid;
            const canDelete = isOwner || session.isAdmin;
            const photoCount = listing.photos.length || 1;
            const coverUrl = listing.photos[0] || listing.carPhotoUrl;

            return (
              <article
                key={listing.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#16181D] transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/[0.2]"
              >
                <button
                  type="button"
                  onClick={() => onSelectListing(listing)}
                  className="flex flex-1 flex-col text-left cursor-pointer focus-visible:outline-none"
                >
                  {/* Área ampla da foto sem recorte (object-contain) */}
                  <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-[#090A0D] p-1.5">
                    <SafeImage
                      src={coverUrl}
                      alt={listing.modelName}
                      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <h2 className="text-sm font-bold tracking-tight text-white line-clamp-1">
                        {listing.modelName}
                      </h2>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#9CA3AF] min-w-0">
                        <span className="truncate">
                          {isOwner ? 'Seu anúncio' : listing.ownerName}
                        </span>
                        <span aria-hidden="true" className="text-white/20">
                          ·
                        </span>
                        <span className="shrink-0 text-[#8B92A5]">{listing.city}</span>
                        {photoCount > 1 && (
                          <>
                            <span aria-hidden="true" className="text-white/20">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-[#8B92A5]">
                              <Images className="h-3 w-3 shrink-0" />
                              {photoCount}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 border-t border-white/[0.07] pt-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {listing.priceKK !== null && (
                          <span className="rounded border border-[#EE2B3B]/35 bg-[#EE2B3B]/12 px-2 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                            {formatPriceKK(listing.priceKK)}
                          </span>
                        )}
                        {listing.pricePX !== null && (
                          <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-xs font-bold text-amber-300 tabular-nums">
                            {formatPricePX(listing.pricePX)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>

                {(isOwner || canDelete) && (
                  <div className="flex items-center justify-end gap-1.5 border-t border-white/[0.07] bg-[#12141A] px-3 py-2">
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => onEditListing(listing)}
                        aria-label={`Editar ${listing.modelName}`}
                        className="inline-flex h-7 items-center gap-1 rounded border border-white/[0.1] bg-[#1A1D24] px-2 text-[11px] font-semibold text-[#D1D5DB] transition-colors hover:text-white whitespace-nowrap cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Editar
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        disabled={deletingId === listing.id}
                        onClick={() => setPendingDelete(listing)}
                        aria-label={`Excluir ${listing.modelName}`}
                        className="inline-flex h-7 items-center gap-1 rounded border border-[#EE2B3B]/35 bg-[#EE2B3B]/10 px-2 text-[11px] font-semibold text-[#FCA5A5] transition-colors hover:bg-[#EE2B3B]/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        {session.isAdmin && !isOwner ? 'Excluir (Admin)' : 'Excluir'}
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      ) : (
        /* Visualização Detalhada (Cards amplos com área grande de foto sem cortes) */
        <section
          aria-label={`Vitrine de ${categoryMeta.label} detalhada`}
          className="mt-7 grid gap-6 lg:grid-cols-2"
        >
          {filteredListings.map((listing) => {
            const isOwner = listing.ownerId === session.uid;
            const canDelete = isOwner || session.isAdmin;
            const remainingDays = getListingRemainingDays(listing);
            const photoCount = listing.photos.length || 1;
            const coverUrl = listing.photos[0] || listing.carPhotoUrl;

            return (
              <article
                key={listing.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#16181D] transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/[0.18]"
              >
                <button
                  type="button"
                  onClick={() => onSelectListing(listing)}
                  className="flex flex-1 flex-col text-left cursor-pointer focus-visible:outline-none"
                >
                  {/* Área ampla da foto sem recorte (object-contain) */}
                  <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-[#090A0D] p-2">
                    <SafeImage
                      src={coverUrl}
                      alt={listing.modelName}
                      className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h2 className="text-lg font-bold tracking-tight text-white line-clamp-1">
                        {listing.modelName}
                      </h2>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CA3AF]">
                        <span className="truncate">
                          {isOwner ? 'Seu anúncio' : listing.ownerName}
                        </span>
                        <span aria-hidden="true" className="text-white/20">
                          ·
                        </span>
                        <span className="text-[#C4C9D4]">{listing.city}</span>
                        {photoCount > 1 && (
                          <>
                            <span aria-hidden="true" className="text-white/20">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums text-[#C4C9D4]">
                              <Images className="h-3.5 w-3.5 shrink-0" />
                              {photoCount} fotos
                            </span>
                          </>
                        )}
                        {remainingDays !== null && (
                          <>
                            <span aria-hidden="true" className="text-white/20">
                              ·
                            </span>
                            <span className="tabular-nums text-[#8B92A5]">
                              {remainingDays}d restantes
                            </span>
                          </>
                        )}
                      </div>

                      {listing.details && (
                        <p className="mt-3 text-xs text-[#9CA3AF] leading-relaxed line-clamp-2">
                          {listing.details}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 border-t border-white/[0.07] pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {listing.priceKK !== null && (
                          <div className="flex items-baseline gap-1 rounded-md border border-[#EE2B3B]/35 bg-[#EE2B3B]/12 px-3 py-1.5">
                            <span className="font-mono text-base font-bold text-white tabular-nums">
                              {formatPriceKK(listing.priceKK)}
                            </span>
                          </div>
                        )}
                        {listing.pricePX !== null && (
                          <div className="flex items-baseline gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-3 py-1.5">
                            <span className="font-mono text-base font-bold text-amber-300 tabular-nums">
                              {formatPricePX(listing.pricePX)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[#D1D5DB] group-hover:text-white">
                        <span>Ver foto ampliada e negociar</span>
                        <span className="text-[#EE2B3B]">Detalhes →</span>
                      </div>
                    </div>
                  </div>
                </button>

                {/* Barra de ações rápidas para o dono (Editar/Excluir) ou Admin (Excluir qualquer anúncio) */}
                {(isOwner || canDelete) && (
                  <div className="flex items-center justify-end gap-2 border-t border-white/[0.07] bg-[#12141A] px-4 py-2.5">
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => onEditListing(listing)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#1A1D24] px-3 text-xs font-semibold text-[#D1D5DB] transition-colors hover:text-white whitespace-nowrap cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Editar
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        disabled={deletingId === listing.id}
                        onClick={() => setPendingDelete(listing)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#EE2B3B]/35 bg-[#EE2B3B]/10 px-3 text-xs font-semibold text-[#FCA5A5] transition-colors hover:bg-[#EE2B3B]/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        {session.isAdmin && !isOwner ? 'Excluir (Admin)' : 'Excluir'}
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Modal de confirmação de exclusão */}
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
            <h2 className="text-lg font-bold text-white">
              {session.isAdmin && pendingDelete.ownerId !== session.uid
                ? 'Excluir anúncio como Admin?'
                : 'Excluir seu anúncio?'}
            </h2>
            <p className="mt-2 text-sm text-[#9CA3AF] leading-relaxed">
              O anúncio <span className="font-semibold text-white">{pendingDelete.modelName}</span>{' '}
              (de {pendingDelete.ownerName}) será removido permanentemente do OneState Motors.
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
                onClick={() => void handleConfirmDelete()}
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
