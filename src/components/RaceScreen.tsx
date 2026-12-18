import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Flame,
  Gauge,
  Home,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { racingAudio } from '../engine/racingAudio';
import {
  CarSpec,
  RaceModeSpec,
  RaceResult,
  RaceTelemetry,
  RacingSettings,
} from '../types/racing';
import { RaceCanvas3D, RaceControlInput } from './RaceWorld3D';

interface RaceScreenProps {
  car: CarSpec;
  paintColor: string;
  mode: RaceModeSpec;
  settings: RacingSettings;
  bestModeScore: number;
  onRecordResult: (result: Omit<RaceResult, 'isNewHighScore'>) => boolean;
  onToggleAudio: () => void;
  onExitToMenu: () => void;
  onOpenGarage: () => void;
}

const INITIAL_TELEMETRY: RaceTelemetry = {
  speedKmh: 95,
  distanceM: 0,
  score: 0,
  coinsCollected: 0,
  nitroCharge: 100,
  isNitroActive: false,
  timeRemainingSec: 60,
  nearMissCount: 0,
  gear: 2,
  callout: null,
};

export const RaceScreen: React.FC<RaceScreenProps> = ({
  car,
  paintColor,
  mode,
  settings,
  bestModeScore,
  onRecordResult,
  onToggleAudio,
  onExitToMenu,
  onOpenGarage,
}) => {
  const [sceneReady, setSceneReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [runNonce, setRunNonce] = useState(1);
  const [telemetry, setTelemetry] = useState<RaceTelemetry>({
    ...INITIAL_TELEMETRY,
    timeRemainingSec: mode.initialTimeSec,
  });
  const [result, setResult] = useState<RaceResult | null>(null);

  const controlRef = useRef<RaceControlInput>({
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    nitro: false,
    swipeSteer: 0,
  });

  // Track active pointer IDs per touch button for rock-solid multi-touch
  const activeTouchesRef = useRef<{
    left: Set<number>;
    right: Set<number>;
    accelerate: Set<number>;
    brake: Set<number>;
    nitro: Set<number>;
  }>({
    left: new Set(),
    right: new Set(),
    accelerate: new Set(),
    brake: new Set(),
    nitro: new Set(),
  });

  const swipePointerRef = useRef<{ id: number | null; lastX: number }>({
    id: null,
    lastX: 0,
  });

  const clearInputs = useCallback(() => {
    const t = activeTouchesRef.current;
    t.left.clear();
    t.right.clear();
    t.accelerate.clear();
    t.brake.clear();
    t.nitro.clear();
    controlRef.current.left = false;
    controlRef.current.right = false;
    controlRef.current.accelerate = false;
    controlRef.current.brake = false;
    controlRef.current.nitro = false;
    controlRef.current.swipeSteer = 0;
    swipePointerRef.current.id = null;
  }, []);

  // Start background music when racing starts
  useEffect(() => {
    if (!paused && !result && settings.musicEnabled) {
      racingAudio.startMusic();
    } else {
      racingAudio.stopMusic();
    }
    return () => {
      racingAudio.stopMusic();
      racingAudio.updateEngine(0, false, false);
    };
  }, [paused, result, settings.musicEnabled]);

  // Keyboard support (Desktop + Chromebook / External keyboard)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (!result) {
          setPaused((prev) => !prev);
          clearInputs();
        }
        return;
      }
      if (paused || result) return;

      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') controlRef.current.left = true;
      if (k === 'arrowright' || k === 'd') controlRef.current.right = true;
      if (k === 'arrowup' || k === 'w') controlRef.current.accelerate = true;
      if (k === 'arrowdown' || k === 's') controlRef.current.brake = true;
      if (e.code === 'Space' || k === 'shift' || k === 'n') {
        e.preventDefault();
        controlRef.current.nitro = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') controlRef.current.left = false;
      if (k === 'arrowright' || k === 'd') controlRef.current.right = false;
      if (k === 'arrowup' || k === 'w') controlRef.current.accelerate = false;
      if (k === 'arrowdown' || k === 's') controlRef.current.brake = false;
      if (e.code === 'Space' || k === 'shift' || k === 'n') {
        controlRef.current.nitro = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [paused, result, clearInputs]);

  const handleFinish = useCallback(
    (raw: Omit<RaceResult, 'isNewHighScore'>) => {
      clearInputs();
      const isNewHighScore = onRecordResult(raw);
      setResult({ ...raw, isNewHighScore });
    },
    [clearInputs, onRecordResult]
  );

  const handleRestart = useCallback(() => {
    clearInputs();
    setResult(null);
    setPaused(false);
    setTelemetry({
      ...INITIAL_TELEMETRY,
      timeRemainingSec: mode.initialTimeSec,
    });
    setRunNonce((n) => n + 1);
  }, [clearInputs, mode.initialTimeSec]);

  const handleReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  // Multi-touch pointer helpers
  const bindTouchControl = (
    key: 'left' | 'right' | 'accelerate' | 'brake' | 'nitro'
  ) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      activeTouchesRef.current[key].add(e.pointerId);
      controlRef.current[key] = true;
      if (settings.musicEnabled) racingAudio.startMusic();
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      activeTouchesRef.current[key].delete(e.pointerId);
      if (activeTouchesRef.current[key].size === 0) {
        controlRef.current[key] = false;
      }
    },
    onPointerCancel: (e: React.PointerEvent) => {
      activeTouchesRef.current[key].delete(e.pointerId);
      if (activeTouchesRef.current[key].size === 0) {
        controlRef.current[key] = false;
      }
    },
  });

  // Swipe steering handlers on playfield
  const allowSwipe = settings.controlScheme === 'both' || settings.controlScheme === 'swipe';
  const showSteerButtons =
    settings.controlScheme === 'both' || settings.controlScheme === 'buttons';

  const onCanvasPointerDown = (e: React.PointerEvent) => {
    if (!allowSwipe || paused || result) return;
    if (swipePointerRef.current.id === null) {
      swipePointerRef.current.id = e.pointerId;
      swipePointerRef.current.lastX = e.clientX;
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent) => {
    if (!allowSwipe || swipePointerRef.current.id !== e.pointerId) return;
    const dx = e.clientX - swipePointerRef.current.lastX;
    swipePointerRef.current.lastX = e.clientX;
    // Map horizontal swipe delta into smooth -1.25..1.25 steering impulse
    const next = Math.max(-1.25, Math.min(1.25, controlRef.current.swipeSteer + dx * 0.032));
    controlRef.current.swipeSteer = next;
  };

  const onCanvasPointerEnd = (e: React.PointerEvent) => {
    if (swipePointerRef.current.id === e.pointerId) {
      swipePointerRef.current.id = null;
    }
  };

  const distanceText =
    telemetry.distanceM >= 1000
      ? `${(telemetry.distanceM / 1000).toFixed(2)} km`
      : `${telemetry.distanceM} m`;

  return (
    <div
      className="relative w-full h-dvh overflow-hidden bg-[#070a12] text-white select-none touch-none"
      onPointerDown={onCanvasPointerDown}
      onPointerMove={onCanvasPointerMove}
      onPointerUp={onCanvasPointerEnd}
      onPointerCancel={onCanvasPointerEnd}
    >
      {/* 3D Highway Race World */}
      <RaceCanvas3D
        car={car}
        paintColor={paintColor}
        mode={mode}
        environment={settings.environment}
        graphics={settings.graphics}
        paused={paused || Boolean(result)}
        runNonce={runNonce}
        controlRef={controlRef}
        onTelemetry={setTelemetry}
        onFinish={handleFinish}
        onReady={handleReady}
      />

      {/* Initial Loading Overlay */}
      {!sceneReady && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#070a12] text-center p-6">
          <Gauge className="w-12 h-12 text-amber-400 animate-spin" />
          <h2 className="mt-4 font-display text-2xl font-bold uppercase tracking-wider">
            Preparing Highway
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Loading {car.name} & {mode.name}...
          </p>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {sceneReady && !result && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
          {/* Top Telemetry Strip */}
          <div className="flex items-start justify-between gap-2">
            {/* Score, Distance & Mode Timer */}
            <div className="flex flex-col gap-1.5 bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-2.5">
              <div className="flex items-center gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                    Score
                  </div>
                  <div className="font-mono text-lg sm:text-xl font-bold text-white leading-tight">
                    {telemetry.score.toLocaleString()}
                  </div>
                </div>
                <div className="h-7 w-px bg-slate-800" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                    Distance
                  </div>
                  <div className="font-mono text-lg sm:text-xl font-bold text-amber-400 leading-tight">
                    {distanceText}
                  </div>
                </div>
              </div>

              {mode.hasTimer && (
                <div
                  className={`flex items-center gap-1.5 text-xs font-mono font-bold ${
                    telemetry.timeRemainingSec <= 10 ? 'text-rose-400' : 'text-cyan-300'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>{telemetry.timeRemainingSec}s Remaining</span>
                </div>
              )}
            </div>

            {/* Center Speedometer (Desktop/Tablet) & Callouts */}
            <div className="flex flex-col items-center gap-2">
              <div className="hidden sm:flex items-center gap-3 bg-slate-950/85 border border-slate-800 rounded-xl px-4 py-2">
                <div className="text-center">
                  <span className="font-mono text-2xl font-bold text-white">
                    {telemetry.speedKmh}
                  </span>
                  <span className="ml-1 text-[11px] font-bold text-slate-400">KM/H</span>
                </div>
                <div className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 font-mono text-xs font-bold text-amber-300">
                  G{telemetry.gear}
                </div>
                <div className="w-24">
                  <div className="flex items-center justify-between text-[10px] font-bold text-cyan-300 mb-0.5">
                    <span>NITRO</span>
                    <span>{telemetry.nitroCharge}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ${
                        telemetry.isNitroActive ? 'bg-cyan-300' : 'bg-cyan-500'
                      }`}
                      style={{ width: `${telemetry.nitroCharge}%` }}
                    />
                  </div>
                </div>
              </div>

              {telemetry.callout && (
                <div className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-display text-sm font-bold uppercase tracking-wider shadow-lg">
                  {telemetry.callout}
                </div>
              )}
            </div>

            {/* Coins, Sound & Pause Controls */}
            <div className="pointer-events-auto flex items-center gap-2">
              <div className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-slate-950/80 border border-slate-800 font-mono text-sm font-bold text-amber-300">
                <Coins className="w-4 h-4 text-amber-400" />
                <span>+{telemetry.coinsCollected}</span>
              </div>

              <button
                type="button"
                onClick={onToggleAudio}
                aria-label="Toggle audio"
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl bg-slate-950/80 border border-slate-800 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                {settings.sfxEnabled ? (
                  <Volume2 className="w-5 h-5" />
                ) : (
                  <VolumeX className="w-5 h-5 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  clearInputs();
                  setPaused(true);
                }}
                aria-label="Pause race"
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl bg-slate-950/80 border border-slate-800 text-white hover:bg-slate-800 cursor-pointer"
              >
                <Pause className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Mobile Compact Speedometer + Nitro Bar */}
          <div className="sm:hidden flex flex-col items-center gap-1 mb-auto mt-2">
            <div className="flex items-center gap-2.5 bg-slate-950/80 border border-slate-800 rounded-xl px-3.5 py-1.5">
              <span className="font-mono text-xl font-bold text-white">
                {telemetry.speedKmh} <span className="text-[10px] text-slate-400">KM/H</span>
              </span>
              <span className="font-mono text-xs font-bold text-amber-300">G{telemetry.gear}</span>
              <div className="w-16 h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-cyan-400"
                  style={{ width: `${telemetry.nitroCharge}%` }}
                />
              </div>
            </div>
          </div>

          {/* Bottom Touch Racing Controls */}
          <div className="pointer-events-none flex items-end justify-between gap-3 pb-safe">
            {/* Left Steering Cluster */}
            {showSteerButtons ? (
              <div className="pointer-events-auto flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Steer Left"
                  {...bindTouchControl('left')}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-950/85 active:bg-amber-500 active:text-slate-950 border-2 border-slate-700 flex items-center justify-center text-white shadow-xl cursor-pointer"
                >
                  <ChevronLeft className="w-9 h-9" />
                </button>
                <button
                  type="button"
                  aria-label="Steer Right"
                  {...bindTouchControl('right')}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-950/85 active:bg-amber-500 active:text-slate-950 border-2 border-slate-700 flex items-center justify-center text-white shadow-xl cursor-pointer"
                >
                  <ChevronRight className="w-9 h-9" />
                </button>
              </div>
            ) : (
              <div className="px-3 py-2 rounded-xl bg-slate-950/75 border border-slate-800 text-xs text-slate-300">
                Swipe Left / Right to Steer
              </div>
            )}

            {/* Right Pedals & Nitro Cluster */}
            <div className="pointer-events-auto flex items-end gap-2 sm:gap-3">
              {/* Nitro Boost Button */}
              <button
                type="button"
                aria-label="Nitro Boost"
                {...bindTouchControl('nitro')}
                className={`h-16 sm:h-20 px-4 sm:px-5 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 shadow-xl font-display text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                  telemetry.isNitroActive
                    ? 'bg-cyan-400 border-white text-slate-950'
                    : telemetry.nitroCharge > 10
                    ? 'bg-slate-950/85 border-cyan-400/70 text-cyan-300 active:bg-cyan-400 active:text-slate-950'
                    : 'bg-slate-950/70 border-slate-800 text-slate-500'
                }`}
              >
                <Flame className="w-6 h-6" />
                <span>Nitro</span>
              </button>

              {/* Brake Pedal */}
              <button
                type="button"
                aria-label="Brake"
                {...bindTouchControl('brake')}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-950/85 active:bg-rose-500 border-2 border-rose-500/70 flex flex-col items-center justify-center font-display text-xs font-bold uppercase tracking-wider text-rose-300 active:text-white shadow-xl cursor-pointer"
              >
                <span>Brake</span>
              </button>

              {/* Accelerate Pedal */}
              <button
                type="button"
                aria-label="Accelerate"
                {...bindTouchControl('accelerate')}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-emerald-500/20 active:bg-emerald-500 border-2 border-emerald-400 flex flex-col items-center justify-center font-display text-sm font-bold uppercase tracking-wider text-emerald-300 active:text-slate-950 shadow-xl cursor-pointer"
              >
                <span>Gas</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {paused && !result && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-950 border border-slate-800 p-6 text-center space-y-4 shadow-2xl">
            <h2 className="font-display text-2xl font-bold uppercase tracking-wider">
              Race Paused
            </h2>
            <p className="text-xs text-slate-400">
              {mode.name} · {car.name}
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-base font-bold uppercase tracking-wide cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>Resume Race</span>
              </button>

              <button
                type="button"
                onClick={handleRestart}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  clearInputs();
                  onExitToMenu();
                }}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 text-sm font-semibold cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Main Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over / Results Screen */}
      {result && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-950 border border-slate-800 p-6 shadow-2xl space-y-5">
            <div className="text-center">
              {result.isNewHighScore && (
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-400 mb-1">
                  <Trophy className="w-4 h-4" /> New High Score!
                </div>
              )}
              <h2 className="font-display text-3xl font-bold uppercase tracking-wider text-white">
                {result.reason === 'time_up' ? 'Time Up!' : 'Race Over'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {mode.name} · {car.name}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                  Final Score
                </div>
                <div className="font-mono text-xl font-bold text-white mt-0.5">
                  {result.score.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 font-mono">
                  Best: {Math.max(bestModeScore, result.score).toLocaleString()}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                  Coins Earned
                </div>
                <div className="flex items-center gap-1.5 font-mono text-xl font-bold text-amber-300 mt-0.5">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <span>+{result.coinsEarned.toLocaleString()}</span>
                </div>
                <div className="text-[11px] text-slate-400">Saved to Garage</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                  Distance
                </div>
                <div className="font-mono text-lg font-bold text-cyan-300 mt-0.5">
                  {result.distanceM >= 1000
                    ? `${(result.distanceM / 1000).toFixed(2)} km`
                    : `${result.distanceM} m`}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                  Top Speed · Near Miss
                </div>
                <div className="font-mono text-lg font-bold text-emerald-300 mt-0.5">
                  {result.topSpeedKmh} km/h · {result.nearMisses}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleRestart}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-display text-base font-bold uppercase tracking-wider cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold cursor-pointer"
                >
                  <Wrench className="w-4 h-4 text-amber-400" />
                  <span>Garage</span>
                </button>
                <button
                  type="button"
                  onClick={onExitToMenu}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm font-semibold cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>Main Menu</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
