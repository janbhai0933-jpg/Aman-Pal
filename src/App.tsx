import React, { Component, ErrorInfo, ReactNode, useEffect, useMemo, useState } from 'react';
import { DailyRewardsModal } from './components/DailyRewardsModal';
import { GarageScreen } from './components/GarageScreen';
import { HomeMenu } from './components/HomeMenu';
import { OfflineIndicator } from './components/PWAInstallButton';
import { RaceScreen } from './components/RaceScreen';
import { SettingsModal } from './components/SettingsModal';
import { CARS, RACE_MODES } from './data/cars';
import { racingAudio } from './engine/racingAudio';
import { useRacingStorage } from './hooks/useRacingStorage';
import { GameScreen, RaceModeId, RaceResult } from './types/racing';

interface ErrorBoundaryState {
  hasError: boolean;
}

class RacingErrorBoundary extends Component<{ children: ReactNode; onReset: () => void }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Handled gracefully in render fallback
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-dvh flex flex-col items-center justify-center bg-[#070a12] text-slate-100 p-6 text-center">
          <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-amber-400">
            Graphics Recovery
          </h2>
          <p className="mt-2 text-sm text-slate-400 max-w-sm">
            The 3D renderer encountered an unexpected state. Tap below to return to the main menu.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onReset();
            }}
            className="mt-5 min-h-[46px] px-6 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm cursor-pointer"
          >
            Return to Menu
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const storage = useRacingStorage();
  const [screen, setScreen] = useState<GameScreen>('menu');
  const [selectedModeId, setSelectedModeId] = useState<RaceModeId>('endless');
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    racingAudio.setPreferences(
      storage.settings.sfxEnabled,
      storage.settings.musicEnabled
    );
  }, [storage.settings.sfxEnabled, storage.settings.musicEnabled]);

  const selectedCar = useMemo(
    () => CARS.find((c) => c.id === storage.selectedCarId) || CARS[0],
    [storage.selectedCarId]
  );

  const selectedMode = useMemo(
    () => RACE_MODES.find((m) => m.id === selectedModeId) || RACE_MODES[0],
    [selectedModeId]
  );

  const activePaint =
    storage.customPaints[selectedCar.id] || selectedCar.defaultColor;

  const handleClaimDaily = () => {
    const earned = storage.claimDailyReward();
    if (earned > 0) {
      racingAudio.playCheckpoint();
    }
    return earned;
  };

  const handleUnlockCar = (carId: string, cost: number) => {
    const ok = storage.unlockCar(carId, cost);
    if (ok) {
      racingAudio.playCheckpoint();
    }
    return ok;
  };

  const handleRecordResult = (res: Omit<RaceResult, 'isNewHighScore'>) => {
    return storage.recordRaceResult(
      res.mode,
      res.score,
      res.distanceM,
      res.coinsEarned
    );
  };

  return (
    <RacingErrorBoundary onReset={() => setScreen('menu')}>
      <div className="dark min-h-dvh bg-[#070a12] text-slate-100">
        {screen === 'menu' && (
          <HomeMenu
            selectedCar={selectedCar}
            paintColor={activePaint}
            selectedMode={selectedMode}
            coins={storage.coins}
            highScores={storage.highScores}
            bestDistanceM={storage.bestDistanceM}
            unlockedCount={storage.unlockedCarIds.length}
            totalCars={CARS.length}
            canClaimDaily={storage.canClaimDaily}
            environment={storage.settings.environment}
            onSelectMode={setSelectedModeId}
            onPlay={() => setScreen('racing')}
            onOpenGarage={() => setScreen('garage')}
            onOpenRewards={() => setRewardsOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onToggleEnvironment={() =>
              storage.updateSettings({
                environment:
                  storage.settings.environment === 'night' ? 'day' : 'night',
              })
            }
          />
        )}

        {screen === 'garage' && (
          <GarageScreen
            coins={storage.coins}
            unlockedCarIds={storage.unlockedCarIds}
            selectedCarId={storage.selectedCarId}
            customPaints={storage.customPaints}
            environment={storage.settings.environment}
            onSelectCar={storage.selectCar}
            onUnlockCar={handleUnlockCar}
            onSetPaint={storage.setCarPaint}
            onBack={() => setScreen('menu')}
            onPlayWithSelected={() => setScreen('racing')}
          />
        )}

        {screen === 'racing' && (
          <RaceScreen
            car={selectedCar}
            paintColor={activePaint}
            mode={selectedMode}
            settings={storage.settings}
            bestModeScore={storage.highScores[selectedMode.id] ?? 0}
            onRecordResult={handleRecordResult}
            onToggleAudio={() =>
              storage.updateSettings({
                sfxEnabled: !storage.settings.sfxEnabled,
                musicEnabled: !storage.settings.sfxEnabled,
              })
            }
            onExitToMenu={() => setScreen('menu')}
            onOpenGarage={() => setScreen('garage')}
          />
        )}

        <DailyRewardsModal
          open={rewardsOpen}
          canClaim={storage.canClaimDaily}
          nextDailyIndex={storage.nextDailyIndex}
          dailyStreak={storage.dailyStreak}
          onClaim={handleClaimDaily}
          onClose={() => setRewardsOpen(false)}
        />

        <SettingsModal
          open={settingsOpen}
          settings={storage.settings}
          onUpdate={storage.updateSettings}
          onClose={() => setSettingsOpen(false)}
        />

        <OfflineIndicator />
      </div>
    </RacingErrorBoundary>
  );
}
