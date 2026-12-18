import React from 'react';
import {
  CarFront,
  Coins,
  Flame,
  Gauge,
  Gift,
  Moon,
  Play,
  Settings,
  Sun,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { RACE_MODES } from '../data/cars';
import {
  CarSpec,
  EnvironmentTime,
  RaceModeId,
  RaceModeSpec,
} from '../types/racing';
import { PWAInstallButton } from './PWAInstallButton';
import { ShowroomCanvas3D } from './ShowroomCanvas3D';

interface HomeMenuProps {
  selectedCar: CarSpec;
  paintColor: string;
  selectedMode: RaceModeSpec;
  coins: number;
  highScores: Record<RaceModeId, number>;
  bestDistanceM: number;
  unlockedCount: number;
  totalCars: number;
  canClaimDaily: boolean;
  environment: EnvironmentTime;
  onSelectMode: (id: RaceModeId) => void;
  onPlay: () => void;
  onOpenGarage: () => void;
  onOpenRewards: () => void;
  onOpenSettings: () => void;
  onToggleEnvironment: () => void;
}

const MODE_ICONS: Record<RaceModeId, React.ReactNode> = {
  endless: <Flame className="w-4 h-4" />,
  traffic: <Zap className="w-4 h-4" />,
  time: <Timer className="w-4 h-4" />,
  free: <CarFront className="w-4 h-4" />,
};

export const HomeMenu: React.FC<HomeMenuProps> = ({
  selectedCar,
  paintColor,
  selectedMode,
  coins,
  highScores,
  bestDistanceM,
  unlockedCount,
  totalCars,
  canClaimDaily,
  environment,
  onSelectMode,
  onPlay,
  onOpenGarage,
  onOpenRewards,
  onOpenSettings,
  onToggleEnvironment,
}) => {
  const modeBestScore = highScores[selectedMode.id] ?? 0;

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-[#0b0e16] text-slate-100 select-none">
      {/* Live 3D Sports Car Preview Canvas */}
      <div className="absolute inset-0">
        <ShowroomCanvas3D
          car={selectedCar}
          paintColor={paintColor}
          environment={environment}
          interactive
          autoRotateSpeed={0.95}
        />
      </div>

      {/* Subtle Top & Bottom Vignettes for UI Legibility (pointer-events-none so 3D drag still works!) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#07090f]/95 via-[#07090f]/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 md:h-64 bg-gradient-to-t from-[#07090f] via-[#07090f]/90 to-transparent" />

      {/* Main Responsive HUD Overlay */}
      <div className="relative z-10 flex flex-col justify-between w-full h-full p-4 md:p-6 pointer-events-none">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wider uppercase text-white leading-none">
              AMANTO <span className="text-amber-400">RACING 3D</span>
            </h1>
            <p className="mt-1 text-xs text-slate-300 font-medium">
              Best {modeBestScore.toLocaleString()} · Record {(bestDistanceM / 1000).toFixed(2)} km · {unlockedCount}/{totalCars} Cars
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            {/* Coins Counter */}
            <div className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-amber-300 font-mono text-sm font-bold">
              <Coins className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{coins.toLocaleString()}</span>
            </div>

            {/* Day / Night Quick Switch */}
            <button
              type="button"
              onClick={onToggleEnvironment}
              aria-label={`Switch to ${environment === 'night' ? 'day' : 'night'} highway`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {environment === 'night' ? (
                <>
                  <Moon className="w-4 h-4 text-sky-400" />
                  <span className="hidden sm:inline">Night</span>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">Day</span>
                </>
              )}
            </button>

            {/* Daily Rewards */}
            <button
              type="button"
              onClick={onOpenRewards}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                canClaimDaily
                  ? 'bg-amber-500 border-amber-400 text-slate-950 hover:bg-amber-400'
                  : 'bg-slate-900/90 border-slate-700/80 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Gift className="w-4 h-4 shrink-0" />
              <span>{canClaimDaily ? 'Claim Reward' : 'Rewards'}</span>
            </button>

            {/* Settings */}
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Settings className="w-5 h-5" />
            </button>

            <PWAInstallButton variant="compact" />
          </div>
        </header>

        {/* Bottom Dock: Race Modes + Car Selection + Play CTA */}
        <section className="flex flex-col gap-3 pointer-events-auto pb-safe">
          {/* Race Modes Row */}
          <div>
            <div className="flex items-center justify-between mb-1.5 px-0.5">
              <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                Race Mode
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-amber-300 font-mono font-semibold">
                <Trophy className="w-3.5 h-3.5" />
                Mode Best: {modeBestScore.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {RACE_MODES.map((mode) => {
                const active = mode.id === selectedMode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onSelectMode(mode.id)}
                    className={`flex flex-col items-start text-left p-3 rounded-xl border transition-all min-h-[60px] cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-white shadow-lg'
                        : 'bg-slate-900/85 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-display text-sm font-bold tracking-wide">
                      <span className={active ? 'text-amber-400' : 'text-slate-400'}>
                        {MODE_ICONS[mode.id]}
                      </span>
                      <span className="whitespace-nowrap">{mode.name}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400 line-clamp-1">
                      {mode.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Car Summary + Garage + Primary Play Action */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  {selectedCar.classLabel}
                </p>
                <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                  {selectedCar.name}
                </h2>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  Top {selectedCar.topSpeedKmh} km/h · Accel {selectedCar.accelStat} · Grip {selectedCar.handlingStat}
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenGarage}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Gauge className="w-4 h-4 text-amber-400" />
                <span>Garage & Cars</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onPlay}
              className="inline-flex items-center justify-center gap-2.5 min-h-[54px] px-8 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-display text-lg font-bold tracking-wider uppercase shadow-lg transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>Play Game</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
