import React, { useState, useEffect } from 'react';
import {
  Menu,
  Compass,
  PlusCircle,
  ShieldAlert,
  Route,
  Map as MapIcon,
  List,
  Search,
  X,
  SlidersHorizontal,
  Bookmark,
  WifiOff,
  DownloadCloud,
  CheckCircle2,
  UserCheck,
  CheckSquare,
  AlertTriangle
} from 'lucide-react';
import type { FilterState } from '../../types/spot';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getOfflinePackMeta } from '../../utils/offlinePack';

interface NavbarProps {
  filters: FilterState;
  onFilterChange: (filters: FilterState) => void;
  onOpenAddModal: () => void;
  onOpenSafetyModal: () => void;
  onOpenRoutePlanner: () => void;
  onOpenSideMenu: () => void;
  onOpenSOSModal: () => void;
  onOpenChecklistModal: () => void;
  onOpenSettings: () => void;
  viewMode: 'map' | 'list' | 'favorites';
  setViewMode: (mode: 'map' | 'list' | 'favorites') => void;
  totalSpotsCount: number;
  filteredSpotsCount: number;
  favoritesCount: number;
  onToggleFilterPanel: () => void;
  isFilterPanelOpen: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  filters,
  onFilterChange,
  onOpenAddModal,
  onOpenSafetyModal,
  onOpenRoutePlanner,
  onOpenSideMenu,
  onOpenSOSModal,
  onOpenChecklistModal,
  onOpenSettings,
  viewMode,
  setViewMode,
  totalSpotsCount,
  filteredSpotsCount,
  favoritesCount,
  onToggleFilterPanel,
  isFilterPanelOpen,
}) => {
  const { user, stats, setIsProfileOpen, setIsAuthModalOpen } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [hasOfflinePack, setHasOfflinePack] = useState(() => !!getOfflinePackMeta());

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleStorage = () => setHasOfflinePack(!!getOfflinePackMeta());
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return (
    <header className="bg-stone-900/95 backdrop-blur-md border-b border-stone-800 sticky top-0 z-30 shadow-xl shrink-0">
      {/* Row 1: Primary Bar (Logo, Search, Key Actions) */}
      <div className="px-3 md:px-5 py-2 flex items-center justify-between gap-2 md:gap-4 min-w-0">
        {/* Left: Menu + Brand */}
        <div className="flex items-center gap-2 md:gap-2.5 shrink-0 min-w-0">
          <button
            onClick={onOpenSideMenu}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white border border-stone-700/80 transition-all shadow-sm active:scale-95 min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
            title="Menu principal (Profil, Paramètres, Documents Légaux)"
            aria-label="Ouvrir le menu principal"
          >
            <Menu className="w-5 h-5 stroke-[2.5]" />
          </button>

          <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-amber-500 flex items-center justify-center shadow-lg shadow-emerald-900/40 text-white shrink-0">
            <Compass className="w-5 h-5 md:w-6 md:h-6" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <h1 className="text-base md:text-lg lg:text-xl font-black tracking-tight text-stone-100 flex items-center gap-1">
                CamperMap <span className="text-amber-500 font-extrabold">TN</span>
              </h1>
              <span className="hidden sm:inline-flex text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800/50 whitespace-nowrap">
                Bivouac & 4x4
              </span>
            </div>
            <p className="text-[11px] text-stone-400 hidden 2xl:block whitespace-nowrap">
              Carte des spots & pistes d'aventure en Tunisie
            </p>
          </div>
        </div>

        {/* Center: Search Bar (Tablet & Desktop) */}
        <div className="relative flex-1 min-w-[160px] max-w-lg hidden md:block">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Rechercher un spot, une région (Cap Serrat, Zaghouan...)"
            value={filters.searchQuery}
            onChange={(e) => onFilterChange({ ...filters, searchQuery: e.target.value })}
            className="w-full bg-stone-950/80 border border-stone-700/80 rounded-xl pl-10 pr-9 py-2 text-xs lg:text-sm text-stone-100 placeholder-stone-400 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all"
          />
          {filters.searchQuery && (
            <button
              onClick={() => onFilterChange({ ...filters, searchQuery: '' })}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200"
              aria-label="Effacer la recherche"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Right: Primary Actions (always fits cleanly without overflow) */}
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          {/* Filter Toggle */}
          <button
            onClick={onToggleFilterPanel}
            className={`flex items-center gap-1.5 px-2.5 md:px-3 py-2 rounded-xl text-xs md:text-sm font-semibold transition-all border whitespace-nowrap shrink-0 min-h-[40px] ${
              isFilterPanelOpen
                ? 'bg-amber-500/20 text-amber-400 border-amber-500/50'
                : 'bg-stone-800/80 text-stone-300 border-stone-700 hover:bg-stone-700'
            }`}
            title="Ouvrir les filtres avancés"
          >
            <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="hidden sm:inline">Filtres</span>
            <span className="px-1.5 py-0.5 rounded-full bg-stone-950 text-[10px] md:text-[11px] text-amber-400 border border-amber-500/30 font-mono">
              {filteredSpotsCount}/{totalSpotsCount}
            </span>
          </button>

          {/* SOS Urgence (always visible) */}
          <button
            onClick={onOpenSOSModal}
            className="flex items-center gap-1.5 px-2.5 md:px-3 py-2 rounded-xl text-xs md:text-sm font-black bg-red-600/90 hover:bg-red-500 text-white border border-red-500 shadow-md shadow-red-700/30 transition-all whitespace-nowrap shrink-0 min-h-[40px]"
            title="SOS Urgence & Coordonnées GPS"
          >
            <AlertTriangle className="w-4 h-4 text-white shrink-0" />
            <span>SOS</span>
          </button>

          {/* User Account / Profile */}
          {user ? (
            <button
              onClick={() => setIsProfileOpen(true)}
              className="flex items-center gap-2 px-2 py-1.5 rounded-xl bg-stone-800/90 hover:bg-stone-700/90 text-stone-100 border border-stone-700 transition-all group whitespace-nowrap shrink-0 min-h-[40px]"
              title="Ouvrir mon tableau de bord & carnet de bivouac"
            >
              <div className="w-6 h-6 rounded-lg overflow-hidden border border-amber-500 shrink-0">
                <img
                  src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'}
                  alt={user.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="hidden lg:flex items-center gap-1.5 text-xs font-bold text-stone-200 group-hover:text-amber-400">
                <span className="truncate max-w-[90px]">{user.name}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  ⛺ {stats.totalNights}
                </span>
              </div>
            </button>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 md:px-3 py-2 rounded-xl text-xs md:text-sm font-bold bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 transition-all whitespace-nowrap shrink-0 min-h-[40px]"
              title="Se connecter ou créer un compte"
            >
              <UserCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden sm:inline">Compte</span>
            </button>
          )}

          {/* Add Spot */}
          <button
            onClick={onOpenAddModal}
            className="flex items-center gap-1.5 px-2.5 md:px-3.5 py-2 rounded-xl text-xs md:text-sm font-bold bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 shadow-lg shadow-amber-600/30 transition-all active:scale-95 whitespace-nowrap shrink-0 min-h-[40px]"
            title="Ajouter un spot"
          >
            <PlusCircle className="w-4 h-4 stroke-[2.5] shrink-0" />
            <span className="hidden xl:inline">Ajouter un spot</span>
            <span className="hidden sm:inline xl:hidden">Ajouter</span>
          </button>
        </div>
      </div>

      {/* Row 2 (Desktop & Tablet >= 768px): View Switcher & Secondary Tools */}
      <div className="hidden md:flex items-center justify-between gap-3 px-5 py-1.5 border-t border-stone-800/80 bg-stone-950/60 overflow-x-auto no-scrollbar">
        {/* View Switcher */}
        <div className="flex items-center bg-stone-900 p-0.5 rounded-xl border border-stone-800 shrink-0">
          <button
            onClick={() => setViewMode('map')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
              viewMode === 'map'
                ? 'bg-amber-600 text-stone-950 font-bold shadow-md'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Carte</span>
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-amber-600 text-stone-950 font-bold shadow-md'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <List className="w-3.5 h-3.5 shrink-0" />
            <span>Liste ({filteredSpotsCount})</span>
          </button>
          <button
            onClick={() => setViewMode('favorites')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
              viewMode === 'favorites'
                ? 'bg-amber-600 text-stone-950 font-bold shadow-md'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 shrink-0" />
            <span>Favoris ({favoritesCount})</span>
          </button>
        </div>

        {/* Tools & Language */}
        <div className="flex items-center gap-2 shrink-0">
          {!isOnline ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-red-950/80 text-red-400 border border-red-800/60 text-xs font-bold animate-pulse whitespace-nowrap shrink-0">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Hors-Ligne</span>
            </div>
          ) : (
            <button
              onClick={onOpenSettings}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-all whitespace-nowrap shrink-0 ${
                hasOfflinePack
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700 hover:bg-emerald-900/70'
                  : 'bg-stone-800/80 text-stone-300 border-stone-700 hover:bg-stone-700'
              }`}
              title="Télécharger ou gérer le pack hors-ligne dans les Paramètres"
            >
              {hasOfflinePack ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Hors-ligne prêt</span>
                </>
              ) : (
                <>
                  <DownloadCloud className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Pack hors-ligne</span>
                </>
              )}
            </button>
          )}

          <button
            onClick={onOpenRoutePlanner}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-stone-800/80 text-emerald-400 border border-emerald-800/50 hover:bg-emerald-950/50 transition-all whitespace-nowrap shrink-0"
            title="Calculer un itinéraire"
          >
            <Route className="w-3.5 h-3.5 shrink-0" />
            <span>Itinéraire</span>
          </button>

          <button
            onClick={onOpenSafetyModal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-stone-800/80 text-orange-400 border border-orange-800/50 hover:bg-orange-950/50 transition-all whitespace-nowrap shrink-0"
            title="Guide de sécurité & Numéros d'urgence en Tunisie"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>Sécurité</span>
          </button>

          <button
            onClick={onOpenChecklistModal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-stone-800/80 text-amber-300 border border-amber-800/50 hover:bg-amber-950/50 transition-all whitespace-nowrap shrink-0"
            title="Checklist Matériel de Bivouac"
          >
            <CheckSquare className="w-3.5 h-3.5 shrink-0" />
            <span>Checklist</span>
          </button>

          {/* Language Switcher */}
          <div className="flex items-center bg-stone-900 border border-stone-800 rounded-xl p-0.5 text-[11px] font-bold shrink-0">
            <button
              onClick={() => setLanguage('fr')}
              className={`px-2 py-1 rounded-lg transition-all whitespace-nowrap ${language === 'fr' ? 'bg-amber-500 text-stone-950 shadow-xs' : 'text-stone-400 hover:text-stone-200'}`}
              title="Français"
            >
              FR
            </button>
            <button
              onClick={() => setLanguage('ar')}
              className={`px-2 py-1 rounded-lg transition-all whitespace-nowrap ${language === 'ar' ? 'bg-amber-500 text-stone-950 shadow-xs' : 'text-stone-400 hover:text-stone-200'}`}
              title="العربية (Tunisie)"
            >
              عربي
            </button>
            <button
              onClick={() => setLanguage('en')}
              className={`px-2 py-1 rounded-lg transition-all whitespace-nowrap ${language === 'en' ? 'bg-amber-500 text-stone-950 shadow-xs' : 'text-stone-400 hover:text-stone-200'}`}
              title="English"
            >
              EN
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Search Input (< 768px) */}
      <div className="px-3 pb-2 block md:hidden">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Rechercher spot ou région (Cap Serrat, Zaghouan...)"
            value={filters.searchQuery}
            onChange={(e) => onFilterChange({ ...filters, searchQuery: e.target.value })}
            className="w-full bg-stone-950/90 border border-stone-700/80 rounded-xl pl-9 pr-8 py-2 text-[16px] text-stone-100 placeholder-stone-400 focus:outline-none focus:border-amber-500"
          />
          {filters.searchQuery && (
            <button
              onClick={() => onFilterChange({ ...filters, searchQuery: '' })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400"
              aria-label="Effacer la recherche"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
