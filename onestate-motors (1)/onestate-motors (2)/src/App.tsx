import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { BuyVehiclesScreen } from './components/BuyVehiclesScreen';
import { CitySelectorModal } from './components/CitySelectorModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HubScreen } from './components/HubScreen';
import { ListingDetailModal } from './components/ListingDetailModal';
import { MyListingsScreen } from './components/MyListingsScreen';
import { Navbar } from './components/Navbar';
import { SellVehicleScreen } from './components/SellVehicleScreen';
import { ToastContainer } from './components/ToastContainer';
import {
  CITY_STORAGE_KEY,
  DEFAULT_CATEGORY,
  getCategoryMeta,
  isAvailableCity,
  type CityName,
  type ListingCategory,
} from './config';
import {
  logoutSession,
  refreshFirebaseVerification,
  resendVerificationEmail,
  signInWithGoogleAccount,
  subscribeToAuth,
} from './services/authService';
import {
  deleteVehicleListing,
  isListingExpired,
  markListingAsSold,
  subscribeToListings,
} from './services/listingsService';
import type { AppView, ToastMessage, UserSession, VehicleListing } from './types';
import { generateSafeId } from './utils/security';

function readStoredCity(): CityName | null {
  try {
    const stored = window.localStorage.getItem(CITY_STORAGE_KEY);
    return isAvailableCity(stored) ? stored : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [selectedCity, setSelectedCity] = useState<CityName | null>(() => readStoredCity());
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<ListingCategory>(DEFAULT_CATEGORY);
  const [activeView, setActiveView] = useState<AppView>('hub');
  const [listings, setListings] = useState<VehicleListing[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [selectedListing, setSelectedListing] = useState<VehicleListing | null>(null);
  const [editingListing, setEditingListing] = useState<VehicleListing | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateSafeId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((nextSession, ready) => {
      setSession(nextSession);
      setAuthReady(ready);
      if (!nextSession) {
        setActiveView('hub');
        setSelectedListing(null);
        setEditingListing(null);
        setCityModalOpen(false);
        if (window.location.pathname !== '/' || window.location.search || window.location.hash) {
          window.history.replaceState(null, '', '/');
        }
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!session) {
      setListings([]);
      setListingsLoading(false);
      return;
    }
    setListingsLoading(true);
    const unsubscribe = subscribeToListings(
      session,
      (nextListings, initialLoaded) => {
        setListings(nextListings);
        if (initialLoaded) {
          setListingsLoading(false);
        }
      },
      () => {
        setListingsLoading(false);
        pushToast(
          'error',
          'Falha ao sincronizar anúncios',
          'Verifique sua conexão e tente atualizar a página.'
        );
      }
    );
    return unsubscribe;
  }, [session, pushToast]);

  const categoryCounts = useMemo<Record<ListingCategory, number>>(() => {
    const counts: Record<ListingCategory, number> = {
      carros: 0,
      armas: 0,
      empresas: 0,
    };
    if (!selectedCity) return counts;
    for (const item of listings) {
      if (item.status === 'active' && !isListingExpired(item) && item.city === selectedCity) {
        counts[item.category] = (counts[item.category] ?? 0) + 1;
      }
    }
    return counts;
  }, [listings, selectedCity]);

  const myListings = useMemo(() => {
    if (!session) return [];
    return listings.filter((item) => item.ownerId === session.uid);
  }, [listings, session]);

  const handleConfirmCity = (city: CityName) => {
    const wasSwitching = selectedCity !== null && selectedCity !== city;
    try {
      window.localStorage.setItem(CITY_STORAGE_KEY, city);
    } catch {
      // localStorage indisponível; mantém em memória
    }
    setSelectedCity(city);
    setCityModalOpen(false);
    if (wasSwitching) {
      setSelectedListing(null);
      pushToast('info', `Cidade alterada para ${city}`, `Exibindo anúncios exclusivos de ${city}.`);
    }
  };

  const handleNavigate = (view: AppView) => {
    if (view !== 'sell') {
      setEditingListing(null);
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartAction = (action: 'buy' | 'sell', category: ListingCategory) => {
    setSelectedCategory(category);
    if (action === 'sell') {
      setEditingListing(null);
    }
    setActiveView(action);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthenticated = (_nextSession: UserSession, notice?: string) => {
    setActiveView('hub');
    pushToast('success', 'Acesso liberado', notice || 'Bem-vindo ao OneState Motors.');
  };

  const handleLogout = async () => {
    await logoutSession();
    pushToast('info', 'Sessão encerrada', 'Você saiu da sua conta com segurança.');
  };

  const handleUpgradeToGoogle = async () => {
    try {
      const res = await signInWithGoogleAccount();
      setSession(res.session);
      pushToast(
        'success',
        'Conectado ao banco online!',
        'Agora seus anúncios ficam visíveis para todos os jogadores.'
      );
    } catch (err) {
      pushToast(
        'error',
        'Falha ao conectar com Google',
        err instanceof Error ? err.message : 'Tente novamente.'
      );
    }
  };

  const handleResendVerification = async () => {
    try {
      await resendVerificationEmail();
      pushToast('info', 'E-mail reenviado', 'Verifique sua caixa de entrada e clique no link.');
    } catch (err) {
      pushToast(
        'error',
        'Não foi possível reenviar',
        err instanceof Error ? err.message : 'Aguarde um momento e tente novamente.'
      );
    }
  };

  const handleCheckVerification = async () => {
    try {
      const refreshed = await refreshFirebaseVerification();
      if (refreshed?.emailVerified) {
        setSession(refreshed);
        pushToast('success', 'E-mail verificado!', 'Publicação online liberada.');
      } else {
        pushToast(
          'info',
          'Ainda não confirmado',
          'Clique no link recebido no seu e-mail e tente novamente.'
        );
      }
    } catch {
      pushToast('error', 'Erro ao atualizar status', 'Tente novamente em instantes.');
    }
  };

  const handleSellSuccess = (
    listingName: string,
    category: ListingCategory,
    isEdit: boolean,
    persistedToCloud: boolean
  ) => {
    const categoryLabel = getCategoryMeta(category).label;
    setSelectedCategory(category);
    setEditingListing(null);
    setActiveView(isEdit ? 'my-listings' : 'buy');
    pushToast(
      'success',
      isEdit ? 'Anúncio atualizado' : 'Anúncio publicado com sucesso!',
      isEdit
        ? `As alterações de ${listingName} foram salvas.`
        : persistedToCloud
        ? `${listingName} foi publicado em ${categoryLabel} (${selectedCity}) e já está visível para todos.`
        : `${listingName} foi salvo apenas nesta aba (modo demonstração local). Entre com o Google para publicar para todos.`
    );
  };

  const handleMarkSold = async (listing: VehicleListing) => {
    if (!session) return;
    try {
      await markListingAsSold(session, listing);
      pushToast(
        'success',
        'Anúncio marcado como vendido',
        `${listing.modelName} foi retirado da vitrine ativa.`
      );
    } catch (err) {
      pushToast(
        'error',
        'Não foi possível atualizar',
        err instanceof Error ? err.message : 'Tente novamente.'
      );
    }
  };

  const handleDeleteListing = async (listing: VehicleListing) => {
    if (!session) return;
    try {
      await deleteVehicleListing(session, listing);
      if (selectedListing?.id === listing.id) {
        setSelectedListing(null);
      }
      pushToast('info', 'Anúncio excluído', `${listing.modelName} foi removido.`);
    } catch (err) {
      pushToast(
        'error',
        'Não foi possível excluir',
        err instanceof Error ? err.message : 'Tente novamente.'
      );
    }
  };

  return (
    <ErrorBoundary>
      {!authReady ? (
        <div className="min-h-screen bg-[#0E0F12] flex flex-col items-center justify-center gap-3 text-[#9CA3AF]">
          <Loader2 className="h-7 w-7 animate-spin text-[#EE2B3B]" />
          <p className="text-sm font-medium">Carregando OneState Motors...</p>
        </div>
      ) : !session ? (
        <AuthScreen
          onAuthenticated={handleAuthenticated}
          onErrorToast={(title, desc) => pushToast('error', title, desc)}
        />
      ) : !selectedCity ? (
        <CitySelectorModal
          currentCity={null}
          userDisplayName={session.displayName}
          isInitialGate={true}
          onConfirmCity={handleConfirmCity}
        />
      ) : (
        <div className="min-h-screen bg-[#0E0F12] text-[#F4F5F7] flex flex-col">
          <Navbar
            session={session}
            selectedCity={selectedCity}
            activeView={activeView}
            myListingsCount={myListings.length}
            onNavigate={handleNavigate}
            onOpenCitySelector={() => setCityModalOpen(true)}
            onLogout={() => void handleLogout()}
          />

          {session.authMode === 'memory-demo' && (
            <div className="border-b border-amber-500/25 bg-amber-500/10">
              <div className="mx-auto flex max-w-7xl flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:px-8 text-xs text-amber-200">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                  Modo demonstração local: anúncios criados aqui não aparecem para outros jogadores.
                </span>
                <button
                  type="button"
                  onClick={() => void handleUpgradeToGoogle()}
                  className="self-start sm:self-auto rounded-md bg-white px-3 py-1.5 text-xs font-bold text-[#0E0F12] hover:bg-[#E5E7EB] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Entrar com Google (Online)
                </button>
              </div>
            </div>
          )}

          {session.authMode === 'firebase' && !session.emailVerified && (
            <div className="border-b border-amber-500/25 bg-amber-500/10">
              <div className="mx-auto flex max-w-7xl flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:px-8 text-xs text-amber-200">
                <span className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                  Confirme seu e-mail ({session.email}) para liberar publicações no banco online.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleResendVerification()}
                    className="rounded-md border border-amber-400/40 px-2.5 py-1 text-xs font-semibold text-amber-100 hover:bg-amber-400/10 whitespace-nowrap cursor-pointer"
                  >
                    Reenviar e-mail
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCheckVerification()}
                    className="rounded-md bg-white px-2.5 py-1 text-xs font-bold text-[#0E0F12] hover:bg-[#E5E7EB] whitespace-nowrap cursor-pointer"
                  >
                    Já verifiquei
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex-1">
            {activeView === 'hub' && (
              <HubScreen
                session={session}
                selectedCity={selectedCity}
                selectedCategory={selectedCategory}
                categoryCounts={categoryCounts}
                myListingsCount={myListings.length}
                onSelectCategory={setSelectedCategory}
                onStartAction={handleStartAction}
                onNavigate={handleNavigate}
              />
            )}

            {activeView === 'buy' && (
              <BuyVehiclesScreen
                session={session}
                selectedCity={selectedCity}
                selectedCategory={selectedCategory}
                listings={listings}
                isLoading={listingsLoading}
                onSelectCategory={setSelectedCategory}
                onSelectListing={(item) => setSelectedListing(item)}
                onGoToSell={() => handleNavigate('sell')}
                onEditListing={(item) => {
                  setEditingListing(item);
                  setActiveView('sell');
                }}
                onDeleteListing={handleDeleteListing}
              />
            )}

            {activeView === 'sell' && (
              <SellVehicleScreen
                session={session}
                selectedCity={selectedCity}
                selectedCategory={selectedCategory}
                editingListing={editingListing}
                onSelectCategory={setSelectedCategory}
                onCancel={() => {
                  setEditingListing(null);
                  setActiveView(editingListing ? 'my-listings' : 'hub');
                }}
                onSuccess={handleSellSuccess}
                onErrorToast={(title, desc) => pushToast('error', title, desc)}
              />
            )}

            {activeView === 'my-listings' && (
              <MyListingsScreen
                listings={myListings}
                onCreateNew={() => {
                  setEditingListing(null);
                  setActiveView('sell');
                }}
                onViewListing={(item) => setSelectedListing(item)}
                onEditListing={(item) => {
                  setEditingListing(item);
                  setActiveView('sell');
                }}
                onMarkSold={handleMarkSold}
                onDeleteListing={handleDeleteListing}
              />
            )}
          </div>

          <footer className="mt-16 border-t border-white/[0.06] py-6">
            <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 text-xs text-[#6B7280]">
              <span>OneState Motors · Marketplace de Carros, Armas e Empresas (OneState RP)</span>
              <span>Anúncios não vendidos expiram automaticamente após 90 dias</span>
            </div>
          </footer>

          {selectedListing && (
            <ListingDetailModal
              session={session}
              listing={selectedListing}
              onClose={() => setSelectedListing(null)}
              onEditListing={(item) => {
                setEditingListing(item);
                setActiveView('sell');
              }}
              onDeleteListing={handleDeleteListing}
            />
          )}

          {cityModalOpen && (
            <CitySelectorModal
              currentCity={selectedCity}
              userDisplayName={session.displayName}
              isInitialGate={false}
              onConfirmCity={handleConfirmCity}
              onClose={() => setCityModalOpen(false)}
            />
          )}
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ErrorBoundary>
  );
}
