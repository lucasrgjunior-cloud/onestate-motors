import { useState } from 'react';
import { ChevronDown, LogOut, MapPin, Menu, X } from 'lucide-react';
import type { CityName } from '../config';
import type { AppView, UserSession } from '../types';

interface NavbarProps {
  session: UserSession;
  selectedCity: CityName;
  activeView: AppView;
  myListingsCount: number;
  onNavigate: (view: AppView) => void;
  onOpenCitySelector: () => void;
  onLogout: () => void;
}

export function Navbar({
  session,
  selectedCity,
  activeView,
  myListingsCount,
  onNavigate,
  onOpenCitySelector,
  onLogout,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: AppView; label: string }[] = [
    { id: 'hub', label: 'Início' },
    { id: 'buy', label: 'Comprar' },
    { id: 'sell', label: 'Vender' },
    {
      id: 'my-listings',
      label: myListingsCount > 0 ? `Meus Anúncios (${myListingsCount})` : 'Meus Anúncios',
    },
  ];

  const handleNavClick = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0E0F12]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 lg:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zona 1: Marca (elemento único em uma linha) */}
        <button
          type="button"
          onClick={() => handleNavClick('hub')}
          className="text-lg font-extrabold tracking-tight text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
        >
          OneState <span className="text-[#EE2B3B]">Motors</span>
        </button>

        {/* Zona 2: Links de navegação limpos */}
        <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-6 lg:gap-7">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-white' : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#EE2B3B]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zona 3: Indicador discreto de cidade + Ação principal (Sair) + gatilho mobile */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCitySelector}
            title="Clique para trocar de cidade"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#16181D] px-2.5 sm:px-3 text-xs font-medium text-[#D1D5DB] transition-colors hover:border-white/20 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 text-[#EE2B3B] shrink-0" />
            <span>
              <span className="hidden sm:inline text-[#9CA3AF]">Cidade: </span>
              <strong className="font-semibold text-white">{selectedCity}</strong>
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#8B92A5] shrink-0" />
          </button>

          <span className="hidden xl:inline-flex items-center gap-1.5 max-w-[160px] truncate text-xs text-[#9CA3AF]">
            <span className="truncate">{session.displayName}</span>
            {session.isAdmin && (
              <span className="font-semibold text-[#EE2B3B] shrink-0">· Admin</span>
            )}
          </span>

          <button
            type="button"
            onClick={onLogout}
            className="hidden md:inline-flex h-9 items-center gap-2 rounded-lg border border-white/[0.1] bg-[#16181D] px-3.5 text-xs font-semibold text-[#E5E7EB] transition-colors hover:border-white/20 hover:bg-[#1E2128] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16181D] text-white md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Menu responsivo mobile */}
      {mobileMenuOpen && (
        <div className="border-t border-white/[0.08] bg-[#12141A] px-4 py-4 md:hidden">
          <div className="mb-3 pb-3 border-b border-white/[0.06] flex items-center justify-between gap-2 text-xs text-[#9CA3AF]">
            <span className="truncate">
              Conectado como <span className="font-semibold text-white">{session.displayName}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCitySelector();
              }}
              className="text-xs font-semibold text-[#EE2B3B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Trocar cidade
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#EE2B3B]/15 text-white'
                      : 'text-[#C4C9D4] hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && <span className="h-1.5 w-1.5 rounded-full bg-[#EE2B3B]" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onLogout();
              }}
              className="mt-2 flex min-h-[44px] w-full items-center gap-2 rounded-lg border border-white/[0.08] px-3.5 text-sm font-semibold text-[#F87171] hover:bg-[#EE2B3B]/10"
            >
              <LogOut className="h-4 w-4" />
              Sair da conta
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
