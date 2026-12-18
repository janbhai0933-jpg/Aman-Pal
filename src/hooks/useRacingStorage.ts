import { useCallback, useState } from 'react';
import { DAILY_REWARD_TIERS } from '../data/cars';
import { RaceModeId, RacingSettings } from '../types/racing';

const KEYS = {
  coins: 'amanto_racing_coins_v1',
  unlockedCars: 'amanto_racing_unlocked_v1',
  selectedCar: 'amanto_racing_selected_car_v1',
  customPaints: 'amanto_racing_paints_v1',
  highScores: 'amanto_racing_highscores_v1',
  bestDistance: 'amanto_racing_best_dist_v1',
  dailyStreak: 'amanto_racing_streak_v1',
  lastClaimDate: 'amanto_racing_last_claim_v1',
  settings: 'amanto_racing_settings_v1',
};

const DEFAULT_SETTINGS: RacingSettings = {
  graphics: 'medium',
  environment: 'night',
  sfxEnabled: true,
  musicEnabled: true,
  controlScheme: 'both',
};

const DEFAULT_SCORES: Record<RaceModeId, number> = {
  endless: 0,
  traffic: 0,
  time: 0,
  free: 0,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, val: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function useRacingStorage() {
  const [coins, setCoins] = useState<number>(() => readStorage(KEYS.coins, 500));
  const [unlockedCarIds, setUnlockedCarIds] = useState<string[]>(() =>
    readStorage(KEYS.unlockedCars, ['amanto_gt'])
  );
  const [selectedCarId, setSelectedCarId] = useState<string>(() =>
    readStorage(KEYS.selectedCar, 'amanto_gt')
  );
  const [customPaints, setCustomPaints] = useState<Record<string, string>>(() =>
    readStorage(KEYS.customPaints, {})
  );
  const [highScores, setHighScores] = useState<Record<RaceModeId, number>>(() =>
    readStorage(KEYS.highScores, DEFAULT_SCORES)
  );
  const [bestDistanceM, setBestDistanceM] = useState<number>(() =>
    readStorage(KEYS.bestDistance, 0)
  );
  const [dailyStreak, setDailyStreak] = useState<number>(() =>
    readStorage(KEYS.dailyStreak, 0)
  );
  const [lastClaimDate, setLastClaimDate] = useState<string>(() =>
    readStorage(KEYS.lastClaimDate, '')
  );
  const [settings, setSettings] = useState<RacingSettings>(() =>
    readStorage(KEYS.settings, DEFAULT_SETTINGS)
  );

  const canClaimDaily = lastClaimDate !== getTodayStr();
  const nextDailyIndex = dailyStreak % DAILY_REWARD_TIERS.length;

  const claimDailyReward = useCallback((): number => {
    const today = getTodayStr();
    if (lastClaimDate === today) return 0;
    const reward = DAILY_REWARD_TIERS[dailyStreak % DAILY_REWARD_TIERS.length].coins;
    const nextCoins = coins + reward;
    const nextStreak = dailyStreak + 1;
    setCoins(nextCoins);
    setDailyStreak(nextStreak);
    setLastClaimDate(today);
    writeStorage(KEYS.coins, nextCoins);
    writeStorage(KEYS.dailyStreak, nextStreak);
    writeStorage(KEYS.lastClaimDate, today);
    return reward;
  }, [coins, dailyStreak, lastClaimDate]);

  const selectCar = useCallback(
    (carId: string) => {
      if (!unlockedCarIds.includes(carId)) return;
      setSelectedCarId(carId);
      writeStorage(KEYS.selectedCar, carId);
    },
    [unlockedCarIds]
  );

  const unlockCar = useCallback(
    (carId: string, cost: number): boolean => {
      if (unlockedCarIds.includes(carId)) return true;
      if (coins < cost) return false;
      const nextCoins = coins - cost;
      const nextUnlocked = [...unlockedCarIds, carId];
      setCoins(nextCoins);
      setUnlockedCarIds(nextUnlocked);
      setSelectedCarId(carId);
      writeStorage(KEYS.coins, nextCoins);
      writeStorage(KEYS.unlockedCars, nextUnlocked);
      writeStorage(KEYS.selectedCar, carId);
      return true;
    },
    [coins, unlockedCarIds]
  );

  const setCarPaint = useCallback(
    (carId: string, hex: string) => {
      const next = { ...customPaints, [carId]: hex };
      setCustomPaints(next);
      writeStorage(KEYS.customPaints, next);
    },
    [customPaints]
  );

  const recordRaceResult = useCallback(
    (mode: RaceModeId, score: number, distanceM: number, earnedCoins: number): boolean => {
      const nextCoins = coins + earnedCoins;
      setCoins(nextCoins);
      writeStorage(KEYS.coins, nextCoins);

      if (distanceM > bestDistanceM) {
        setBestDistanceM(distanceM);
        writeStorage(KEYS.bestDistance, distanceM);
      }

      const prevBest = highScores[mode] ?? 0;
      const isNewHigh = score > prevBest;
      if (isNewHigh) {
        const nextScores = { ...highScores, [mode]: score };
        setHighScores(nextScores);
        writeStorage(KEYS.highScores, nextScores);
      }
      return isNewHigh;
    },
    [bestDistanceM, coins, highScores]
  );

  const updateSettings = useCallback(
    (patch: Partial<RacingSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      writeStorage(KEYS.settings, next);
    },
    [settings]
  );

  return {
    coins,
    unlockedCarIds,
    selectedCarId,
    customPaints,
    highScores,
    bestDistanceM,
    dailyStreak,
    canClaimDaily,
    nextDailyIndex,
    settings,
    claimDailyReward,
    selectCar,
    unlockCar,
    setCarPaint,
    recordRaceResult,
    updateSettings,
  };
}
