import React, { useState } from 'react';
import { Check, ExternalLink, KeyRound, Settings, X } from 'lucide-react';

interface SettingsModalProps {
  rentCastApiKey: string;
  usdToEurRate: number;
  onSaveKey: (key: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  rentCastApiKey,
  usdToEurRate,
  onSaveKey,
  onClose,
}) => {
  const [keyInput, setKeyInput] = useState(rentCastApiKey);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKey(keyInput.trim());
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl overflow-hidden bg-white dark:bg-[#0B1224] border border-slate-200 dark:border-slate-700 shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-teal-400" />
            <h2 className="font-display font-extrabold text-base text-slate-900 dark:text-white">
              Apartmos Einstellungen
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-5">
          <div className="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                <KeyRound className="w-4 h-4 text-amber-400" />
                Optional: RentCast MLS API-Key
              </label>
              <button
                type="button"
                onClick={() => window.apartmos.openExternal('https://app.rentcast.io/app/api')}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-500 hover:underline"
              >
                Kostenloser Key
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Apartmos lädt standardmäßig echte Live-Wohnungen quer durch die <b>gesamte USA</b> und{' '}
              <b>komplett Europa</b> ohne API-Key (<b>Zumper</b>, <b>AvalonBay</b>, <b>MIT Campus</b>,{' '}
              <b>Immowelt</b>, <b>Willhaben</b>, <b>Flatfox</b>, <b>Rightmove</b>, <b>Bien&apos;ici</b>,{' '}
              <b>HousingAnywhere</b>, <b>Flatio</b>). Optional kannst du für zusätzliche US-MLS-Daten deinen
              kostenlosen RentCast API-Key hinterlegen:
            </p>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="RentCast X-Api-Key (optional)"
              className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-400"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-xs space-y-1">
            <div className="font-bold text-teal-700 dark:text-teal-300">Live-Datenquellen & Dienste</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300">
              • <b>USA:</b> Zumper, AvalonBay Communities, MIT Campus Housing (+ optional RentCast MLS & Craigslist)
              <br />
              • <b>Europa:</b> Immowelt (DE), Willhaben (AT), Flatfox API (CH), Rightmove (UK), Bien&apos;ici API (FR), HousingAnywhere (400+ EU-Städte), Flatio (EU)
              <br />
              • <b>Karten-Engine:</b> OpenFreeMap + MapLibre GL 3D (100 % Open Source, kein API-Key)
              <br />
              • Routen & Familien-POIs: OpenStreetMap, Nominatim, Overpass & OSRM
              <br />• Aktueller Wechselkurs: <b>1 USD ≈ {usdToEurRate.toFixed(3)} EUR</b>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5">
              <img src="./apartmos-icon.png" alt="Apartmos" className="w-8 h-8 rounded-lg shadow" />
              <div>
                <div className="font-display font-extrabold text-slate-900 dark:text-white">
                  Apartmos v1.1.0
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Publisher: <span className="font-semibold text-slate-700 dark:text-slate-200">OfficialMelock</span>
                </div>
              </div>
            </div>
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 text-right">
              Copyright © 2026 OfficialMelock
              <div className="text-[10px] font-normal">Alle Rechte vorbehalten</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.apartmos?.openExternal('https://ko-fi.com/officialmelock')}
            className="w-full py-2.5 px-4 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-xs font-bold text-cyan-700 dark:text-cyan-300 transition-colors"
          >
            ☕ Freiwillig auf Ko-fi unterstützen (ko-fi.com/officialmelock)
          </button>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-teal-400 to-sky-400 text-slate-950 hover:brightness-110"
            >
              {saved ? <Check className="w-4 h-4" /> : null}
              {saved ? 'Gespeichert!' : 'Speichern & Neu laden'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
