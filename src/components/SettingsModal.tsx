import React from 'react';
import { Gamepad2, Monitor, Moon, Sun, Volume2, VolumeX, X } from 'lucide-react';
import { ControlScheme, GraphicsQuality, RacingSettings } from '../types/racing';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  settings: RacingSettings;
  onUpdate: (patch: Partial<RacingSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onUpdate,
  onClose,
}) => {
  if (!open) return null;

  const graphicsOptions: { id: GraphicsQuality; label: string; hint: string }[] = [
    { id: 'low', label: 'Low', hint: 'Max FPS · 6GB RAM' },
    { id: 'medium', label: 'Medium', hint: 'Balanced' },
    { id: 'high', label: 'High', hint: 'Full Shadows' },
  ];

  const controlOptions: { id: ControlScheme; label: string }[] = [
    { id: 'both', label: 'Buttons + Swipe' },
    { id: 'buttons', label: 'Buttons Only' },
    { id: 'swipe', label: 'Swipe + Pedals' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6 shadow-2xl text-slate-100 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide">
            Game Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Graphics Quality */}
        <div>
          <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            <Monitor className="w-4 h-4 text-amber-400" /> Graphics Quality
          </label>
          <div className="grid grid-cols-3 gap-2">
            {graphicsOptions.map((opt) => {
              const active = settings.graphics === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ graphics: opt.id })}
                  className={`p-2.5 rounded-xl border text-center transition-colors min-h-[54px] cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-sm font-bold">{opt.label}</div>
                  <div className="text-[10px] text-slate-400">{opt.hint}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Highway Environment */}
        <div>
          <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            <Sun className="w-4 h-4 text-amber-400" /> Highway Time
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdate({ environment: 'day' })}
              className={`flex items-center justify-center gap-2 min-h-[46px] rounded-xl border text-sm font-semibold cursor-pointer ${
                settings.environment === 'day'
                  ? 'bg-amber-500/15 border-amber-400 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Sun className="w-4 h-4 text-amber-400" />
              <span>Daylight</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ environment: 'night' })}
              className={`flex items-center justify-center gap-2 min-h-[46px] rounded-xl border text-sm font-semibold cursor-pointer ${
                settings.environment === 'night'
                  ? 'bg-amber-500/15 border-amber-400 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Moon className="w-4 h-4 text-sky-400" />
              <span>Night City</span>
            </button>
          </div>
        </div>

        {/* Touch Control Scheme */}
        <div>
          <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            <Gamepad2 className="w-4 h-4 text-amber-400" /> Steering Controls
          </label>
          <div className="grid grid-cols-3 gap-2">
            {controlOptions.map((opt) => {
              const active = settings.controlScheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ controlScheme: opt.id })}
                  className={`px-2 py-2.5 rounded-xl border text-xs font-semibold min-h-[46px] cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Audio Toggles */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onUpdate({ sfxEnabled: !settings.sfxEnabled })}
            className={`flex items-center justify-between px-3.5 min-h-[48px] rounded-xl border text-sm font-semibold cursor-pointer ${
              settings.sfxEnabled
                ? 'bg-slate-900 border-emerald-500/50 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <span>Engine & SFX</span>
            {settings.sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onUpdate({ musicEnabled: !settings.musicEnabled })}
            className={`flex items-center justify-between px-3.5 min-h-[48px] rounded-xl border text-sm font-semibold cursor-pointer ${
              settings.musicEnabled
                ? 'bg-slate-900 border-emerald-500/50 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <span>Race Music</span>
            {settings.musicEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>
        </div>

        {/* Offline / Install */}
        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Offline Play & Mobile Install
          </p>
          <PWAInstallButton variant="card" />
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-base font-bold uppercase tracking-wide cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};
