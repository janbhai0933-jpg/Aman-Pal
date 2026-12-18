export type GameScreen = 'menu' | 'garage' | 'racing';

export type RaceModeId = 'endless' | 'traffic' | 'time' | 'free';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type EnvironmentTime = 'day' | 'night';

export type ControlScheme = 'both' | 'buttons' | 'swipe';

export type CarBodyStyle =
  | 'gt_coupe'
  | 'apex_wedge'
  | 'phantom_aero'
  | 'drift_widebody'
  | 'spyder_roadster'
  | 'v10_stradale'
  | 'lemans_proto'
  | 'track_wing'
  | 'hyper_concept'
  | 'zenith_flagship';

export interface CarSpec {
  id: string;
  name: string;
  classLabel: string;
  bodyStyle: CarBodyStyle;
  defaultColor: string;
  accentColor: string;
  topSpeedKmh: number;
  accelStat: number; // 1-100
  brakingStat: number; // 1-100
  handlingStat: number; // 1-100
  unlockCost: number; // 0 = unlocked by default
  spoilerStyle: 'none' | 'ducktail' | 'gt_wing' | 'twin_fin' | 'swan_neck';
  hasRoofScoop: boolean;
  exhaustCount: 2 | 4;
  description: string;
}

export interface RaceModeSpec {
  id: RaceModeId;
  name: string;
  subtitle: string;
  trafficDensity: number;
  hasTimer: boolean;
  initialTimeSec: number;
  crashEndsRun: boolean;
  scoreMultiplier: number;
}

export interface RacingSettings {
  graphics: GraphicsQuality;
  environment: EnvironmentTime;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  controlScheme: ControlScheme;
}

export interface RaceTelemetry {
  speedKmh: number;
  distanceM: number;
  score: number;
  coinsCollected: number;
  nitroCharge: number; // 0..100
  isNitroActive: boolean;
  timeRemainingSec: number;
  nearMissCount: number;
  gear: number;
  callout: string | null;
}

export interface RaceResult {
  mode: RaceModeId;
  carId: string;
  score: number;
  distanceM: number;
  coinsEarned: number;
  nearMisses: number;
  topSpeedKmh: number;
  isNewHighScore: boolean;
  reason: 'crash' | 'time_up' | 'quit';
}

export interface DailyRewardTier {
  day: number;
  coins: number;
  label: string;
}
