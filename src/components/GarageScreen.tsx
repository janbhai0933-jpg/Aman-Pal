import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Lock,
  Palette,
  Play,
} from 'lucide-react';
import { CAR_PAINT_SWATCHES, CARS } from '../data/cars';
import { EnvironmentTime } from '../types/racing';
import { ShowroomCanvas3D } from './ShowroomCanvas3D';

interface GarageScreenProps {
  coins: number;
  unlockedCarIds: string[];
  selectedCarId: string;
  customPaints: Record<string, string>;
  environment: EnvironmentTime;
  onSelectCar: (carId: string) => void;
  onUnlockCar: (carId: string, cost: number) => boolean;
  onSetPaint: (carId: string, hex: string) => void;
  onBack: () => void;
  onPlayWithSelected: () => void;
}

const StatBar: React.FC<{ label: string; value: number; display: string; accent: string }> = ({
  label,
  value,
  display,
  accent,
}) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1">
      <span className="text-slate-300 font-medium">{label}</span>
      <span className="font-mono font-bold text-white">{display}</span>
    </div>
    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${accent}`}
        style={{ width: `${Math.min(100, Math.max(8, value))}%` }}
      />
    </div>
  </div>
);

export const GarageScreen: React.FC<GarageScreenProps> = ({
  coins,
  unlockedCarIds,
  selectedCarId,
  customPaints,
  environment,
  onSelectCar,
  onUnlockCar,
  onSetPaint,
  onBack,
  onPlayWithSelected,
}) => {
  const initialIdx = Math.max(
    0,
    CARS.findIndex((c) => c.id === selectedCarId)
  );
  const [inspectIdx, setInspectIdx] = useState(initialIdx);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);

  const car = CARS[inspectIdx] || CARS[0];
  const isUnlocked = unlockedCarIds.includes(car.id);
  const isSelected = selectedCarId === car.id;
  const activePaint = customPaints[car.id] || car.defaultColor;
  const canAfford = coins >= car.unlockCost;

  const speedPct = useMemo(
    () => Math.round(((car.topSpeedKmh - 200) / 210) * 100),
    [car.topSpeedKmh]
  );

  const cycleCar = (dir: -1 | 1) => {
    setUnlockNotice(null);
    setInspectIdx((prev) => (prev + dir + CARS.length) % CARS.length);
  };

  const handlePrimaryAction = () => {
    if (isUnlocked) {
      if (!isSelected) {
        onSelectCar(car.id);
      } else {
        onPlayWithSelected();
      }
      return;
    }

    const ok = onUnlockCar(car.id, car.unlockCost);
    if (ok) {
      setUnlockNotice(`Unlocked ${car.name}!`);
    } else {
      setUnlockNotice(`Need ${(car.unlockCost - coins).toLocaleString()} more coins`);
    }
  };

  return (
    <div className="relative flex flex-col lg:flex-row w-full h-dvh overflow-hidden bg-[#0a0d14] text-slate-100 select-none">
      {/* Left/Top 3D Car Showroom Viewport */}
      <div className="relative flex-1 min-h-[42dvh] lg:min-h-full">
        <ShowroomCanvas3D
          car={car}
          paintColor={activePaint}
          environment={environment}
          interactive
          autoRotateSpeed={0.85}
        />

        {/* Top Showroom Header */}
        <div className="absolute inset-x-0 top-0 p-4 flex items-center justify-between gap-3 pointer-events-none">
          <button
            type="button"
            onClick={onBack}
            className="pointer-events-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-slate-950/90 border border-slate-700 text-slate-100 hover:bg-slate-800 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu</span>
          </button>

          <div className="text-center hidden sm:block">
            <h1 className="font-display text-lg font-bold tracking-wider uppercase text-white">
              CAR GARAGE
            </h1>
            <p className="text-xs text-slate-300 font-mono">
              {unlockedCarIds.length}/{CARS.length} Owned
            </p>
          </div>

          <div className="pointer-events-auto inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-slate-950/90 border border-slate-700 text-amber-300 font-mono text-sm font-bold">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>{coins.toLocaleString()}</span>
          </div>
        </div>

        {/* Floating Left/Right Car Switchers */}
        <button
          type="button"
          onClick={() => cycleCar(-1)}
          aria-label="Previous car"
          className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-11 h-11 rounded-full bg-slate-950/85 border border-slate-700 text-white hover:bg-slate-800 cursor-pointer"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={() => cycleCar(1)}
          aria-label="Next car"
          className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-11 h-11 rounded-full bg-slate-950/85 border border-slate-700 text-white hover:bg-slate-800 cursor-pointer"
        >
          <ChevronRight className="w-6 h-6" />
        </button>

        {/* Quick Index Indicator */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-slate-950/85 border border-slate-800 text-xs font-mono text-slate-300">
          Car {inspectIdx + 1} of {CARS.length} · Drag to rotate
        </div>
      </div>

      {/* Right/Bottom Spec, Paint & Selection Panel */}
      <aside className="w-full lg:w-[420px] xl:w-[450px] bg-slate-950 border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col max-h-[58dvh] lg:max-h-full">
        <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4">
          {/* Car Header */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                {car.classLabel}
              </span>
              {isSelected ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                  <Check className="w-3.5 h-3.5" /> Selected
                </span>
              ) : !isUnlocked ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 font-mono">
                  <Lock className="w-3.5 h-3.5" /> {car.unlockCost.toLocaleString()} Coins
                </span>
              ) : null}
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">{car.name}</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">{car.description}</p>
          </div>

          {/* Performance Statistics */}
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5">
            <StatBar
              label="Top Speed"
              value={speedPct}
              display={`${car.topSpeedKmh} km/h`}
              accent="bg-amber-400"
            />
            <StatBar
              label="Acceleration"
              value={car.accelStat}
              display={`${car.accelStat}/100`}
              accent="bg-orange-500"
            />
            <StatBar
              label="Braking"
              value={car.brakingStat}
              display={`${car.brakingStat}/100`}
              accent="bg-rose-500"
            />
            <StatBar
              label="Handling"
              value={car.handlingStat}
              display={`${car.handlingStat}/100`}
              accent="bg-cyan-400"
            />
          </div>

          {/* Custom Paint Options */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-300">
                <Palette className="w-3.5 h-3.5 text-amber-400" /> Custom Paint
              </span>
              <span className="text-[11px] text-slate-400">
                {CAR_PAINT_SWATCHES.find((s) => s.hex === activePaint)?.name || 'Factory Paint'}
              </span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 lg:grid-cols-5 gap-2">
              {CAR_PAINT_SWATCHES.map((swatch) => {
                const active = activePaint.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={swatch.name}
                    title={swatch.name}
                    onClick={() => onSetPaint(car.id, swatch.hex)}
                    className={`h-10 rounded-lg border-2 flex items-center justify-center transition-transform cursor-pointer ${
                      active
                        ? 'border-white scale-105 shadow-md'
                        : 'border-slate-700 hover:border-slate-400'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {active && (
                      <Check
                        className={`w-4 h-4 ${
                          swatch.hex === '#f1f5f9' || swatch.hex === '#eab308'
                            ? 'text-slate-900'
                            : 'text-white'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 10-Car Selector Strip */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              All 10 Sports Cars
            </p>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {CARS.map((item, idx) => {
                const owned = unlockedCarIds.includes(item.id);
                const active = idx === inspectIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setUnlockNotice(null);
                      setInspectIdx(idx);
                    }}
                    className={`shrink-0 min-w-[126px] p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: customPaints[item.id] || item.defaultColor }}
                      />
                      {!owned && <Lock className="w-3 h-3 text-slate-400" />}
                    </div>
                    <p className="mt-1.5 text-xs font-bold truncate">{item.name}</p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      {owned ? `${item.topSpeedKmh} km/h` : `${item.unlockCost.toLocaleString()}c`}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950 pb-safe space-y-2">
          {unlockNotice && (
            <p className="text-xs text-center font-semibold text-amber-300">{unlockNotice}</p>
          )}
          <div className="flex gap-2.5">
            {isUnlocked && !isSelected && (
              <button
                type="button"
                onClick={() => {
                  onSelectCar(car.id);
                  onPlayWithSelected();
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Drive</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={!isUnlocked && !canAfford}
              className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl font-display text-base font-bold uppercase tracking-wide transition-colors whitespace-nowrap cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 hover:from-amber-400 hover:to-orange-400'
                  : isUnlocked
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : canAfford
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isSelected ? (
                <>
                  <Play className="w-4 h-4 fill-slate-950" />
                  <span>Race With This Car</span>
                </>
              ) : isUnlocked ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Select Car</span>
                </>
              ) : (
                <>
                  <Coins className="w-4 h-4" />
                  <span>Unlock · {car.unlockCost.toLocaleString()}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
