import React, { useEffect, useState } from 'react';
import {
  Heart,
  LayoutGrid,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  RefreshCw,
  Scale,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { ProviderStatus } from '../../shared/types';
import { getLang, Lang, onLangChange, setLang } from '../i18n';

export type ActiveView = 'split' | 'map' | 'favorites';

interface TitleBarProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  totalFiltered: number;
  totalLoaded: number;
  favoritesCount: number;
  compareCount: number;
  onOpenCompare: () => void;
  onOpenSettings: () => void;
  onRefresh: () => void;
  isLoading: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  providerStatuses: ProviderStatus[];
  regionBadge: string;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  activeView,
  onChangeView,
  totalFiltered,
  totalLoaded,
  favoritesCount,
  compareCount,
  onOpenCompare,
  onOpenSettings,
  onRefresh,
  isLoading,
  theme,
  onToggleTheme,
  providerStatuses,
  regionBadge,
}) => {
  const [maximized, setMaximized] = useState(false);
  const [lang, setLangState] = useState<Lang>(() => getLang());

  useEffect(() => {
    window.apartmos?.isWindowMaximized().then(setMaximized).catch(() => {});
    const unsub = window.apartmos?.onWindowStateChange(setMaximized);
    return () => unsub?.();
  }, []);

  useEffect(() => onLangChange(setLangState), []);

  const okProviders = providerStatuses.filter((p) => p.status === 'ok' && p.count > 0).length;

  return (
    <header className="app-drag h-12 shrink-0 select-none flex items-center justify-between px-3 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#090F1E]/90 backdrop-blur-xl z-40">
      {/* Brand */}
      <div className="flex items-center gap-2.5 min-w-[230px]">
        <img
          src="./apartmos-icon.png"
          alt="Apartmos"
          className="w-7 h-7 rounded-lg shadow-md ring-1 ring-teal-400/30"
        />
        <div className="flex items-baseline gap-2">
          <span className="font-display font-extrabold text-[15px] tracking-tight bg-gradient-to-r from-teal-400 via-sky-400 to-amber-300 bg-clip-text text-transparent">
            Apartmos
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-teal-500/15 text-teal-600 dark:text-teal-300 border border-teal-500/25">
            {regionBadge}
          </span>
        </div>
        {totalLoaded > 0 && (
          <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 ml-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {totalFiltered}/{totalLoaded} · {okProviders} Anbieter
          </span>
        )}
      </div>

      {/* View Switcher */}
      <div className="app-no-drag flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800">
        <button
          onClick={() => onChangeView('split')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
            activeView === 'split'
              ? 'bg-gradient-to-r from-teal-500 to-sky-500 text-slate-950 shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          Wohnungen & Karte
        </button>
        <button
          onClick={() => onChangeView('map')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
            activeView === 'map'
              ? 'bg-gradient-to-r from-teal-500 to-sky-500 text-slate-950 shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          Vollbild-Karte
        </button>
        <button
          onClick={() => onChangeView('favorites')}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
            activeView === 'favorites'
              ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          }`}
        >
          <Heart className="w-3.5 h-3.5" />
          Favoriten
          {favoritesCount > 0 && (
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeView === 'favorites'
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-amber-500/20 text-amber-500 dark:text-amber-300'
              }`}
            >
              {favoritesCount}
            </span>
          )}
        </button>
      </div>

      {/* Actions + Native Window Controls */}
      <div className="app-no-drag flex items-center gap-1">
        <button
          onClick={onOpenCompare}
          disabled={compareCount === 0}
          title="Ausgewählte Wohnungen vergleichen"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
            compareCount > 0
              ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-400/35 hover:bg-indigo-500/25'
              : 'opacity-45 cursor-not-allowed border-transparent text-slate-400'
          }`}
        >
          <Scale className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Vergleich</span>
          {compareCount > 0 && (
            <span className="px-1.5 rounded-full bg-indigo-500 text-white text-[10px] font-bold">
              {compareCount}
            </span>
          )}
        </button>

        <button
          onClick={onRefresh}
          disabled={isLoading}
          title="Live-Angebote neu laden"
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-teal-400' : ''}`} />
        </button>

        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Helles Design' : 'Dunkles Design'}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        {/* Language Toggle (DE | EN) */}
        <div
          className="app-no-drag inline-flex items-center p-0.5 rounded-lg bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700/80"
          role="group"
          aria-label="Sprache wechseln (Deutsch / Englisch)"
          title="Sprache wechseln (Deutsch / Englisch)"
        >
          <button
            type="button"
            data-i18n-skip="true"
            onClick={() => setLang('de')}
            aria-pressed={lang === 'de'}
            className={`app-no-drag px-1.5 py-0.5 rounded-md text-[10.5px] font-bold tracking-wide transition-all ${
              lang === 'de'
                ? 'bg-gradient-to-r from-teal-500 to-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            DE
          </button>
          <button
            type="button"
            data-i18n-skip="true"
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
            className={`app-no-drag px-1.5 py-0.5 rounded-md text-[10.5px] font-bold tracking-wide transition-all ${
              lang === 'en'
                ? 'bg-gradient-to-r from-teal-500 to-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            EN
          </button>
        </div>

        <button
          onClick={() => window.apartmos?.openExternal('https://ko-fi.com/officialmelock')}
          title="Projekt freiwillig auf Ko-fi unterstützen"
          className="px-2 py-1.5 rounded-lg text-xs font-semibold text-cyan-600 dark:text-cyan-300 hover:bg-cyan-500/15 transition-colors"
        >
          ☕
        </button>

        <button
          onClick={onOpenSettings}
          title="Einstellungen & API-Keys"
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-5 bg-slate-300/70 dark:bg-slate-700/80 mx-1" />

        <button
          onClick={() => window.apartmos?.windowControl('minimize')}
          title="Minimieren"
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => window.apartmos?.windowControl('maximize')}
          title={maximized ? 'Verkleinern' : 'Maximieren'}
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
        >
          {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => window.apartmos?.windowControl('close')}
          title="Schließen"
          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-rose-500 hover:text-white transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
