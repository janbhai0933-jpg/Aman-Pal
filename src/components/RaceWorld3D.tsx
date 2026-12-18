import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import * as THREE from 'three';
import { racingAudio } from '../engine/racingAudio';
import {
  getBuildingTexture,
  getCarShadowTexture,
  getRoadTexture,
} from '../engine/racingTextures';
import {
  CarSpec,
  EnvironmentTime,
  GraphicsQuality,
  RaceModeSpec,
  RaceResult,
  RaceTelemetry,
} from '../types/racing';
import { CarLiveState, SportsCar3D } from './SportsCar3D';

export interface RaceControlInput {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  nitro: boolean;
  swipeSteer: number; // -1..1 transient swipe steering
}

interface RaceWorld3DProps {
  car: CarSpec;
  paintColor?: string;
  mode: RaceModeSpec;
  environment: EnvironmentTime;
  graphics: GraphicsQuality;
  paused: boolean;
  runNonce: number;
  controlRef: React.MutableRefObject<RaceControlInput>;
  onTelemetry: (t: RaceTelemetry) => void;
  onFinish: (result: Omit<RaceResult, 'isNewHighScore'>) => void;
  onReady: () => void;
}

const LANES = [-4.2, -1.4, 1.4, 4.2];
const ROAD_WIDTH = 12.4;
const ROAD_HALF_LIMIT = 5.05;

interface TrafficEntity {
  active: boolean;
  x: number;
  z: number;
  lane: number;
  speedMps: number;
  type: 'sedan' | 'suv' | 'truck' | 'coupe';
  color: string;
  nearMissed: boolean;
}

interface ObstacleEntity {
  active: boolean;
  x: number;
  z: number;
  kind: 'barrier' | 'cones';
}

interface CoinEntity {
  active: boolean;
  x: number;
  z: number;
  spin: number;
}

interface PropEntity {
  z: number;
  side: -1 | 1;
  kind: 'tree' | 'building';
  height: number;
  width: number;
  color: string;
}

const TRAFFIC_COLORS = [
  '#e2e8f0',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#64748b',
  '#a855f7',
];

function computeGear(kmh: number): number {
  if (kmh < 55) return 1;
  if (kmh < 105) return 2;
  if (kmh < 165) return 3;
  if (kmh < 225) return 4;
  if (kmh < 290) return 5;
  return 6;
}

const HighwaySimulation: React.FC<RaceWorld3DProps> = ({
  car,
  paintColor,
  mode,
  environment,
  graphics,
  paused,
  runNonce,
  controlRef,
  onTelemetry,
  onFinish,
  onReady,
}) => {
  const { camera } = useThree();
  const isNight = environment === 'night';
  const showShadows = graphics !== 'low';

  const roadTex = useMemo(() => getRoadTexture(), []);
  const bldgTex = useMemo(() => getBuildingTexture(isNight), [isNight]);
  const shadowTex = useMemo(() => getCarShadowTexture(), []);

  // Player dynamic ref & visual state
  const playerGroupRef = useRef<THREE.Group | null>(null);
  const checkpointRef = useRef<THREE.Group | null>(null);
  const speedLinesRef = useRef<THREE.Group | null>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const playerLiveRef = useRef<CarLiveState>({
    steerAngle: 0,
    speedRatio: 0.35,
    isBraking: false,
    isNitro: false,
  });

  // Pools of Three.js group refs for zero-GC imperative movement
  const trafficPoolCount = graphics === 'low' ? 9 : 13;
  const obstaclePoolCount = 5;
  const coinPoolCount = 14;
  const lightPoleCount = 14;
  const sceneryCount = graphics === 'low' ? 16 : 24;

  const trafficRefs = useRef<(THREE.Group | null)[]>([]);
  const obstacleRefs = useRef<(THREE.Group | null)[]>([]);
  const coinRefs = useRef<(THREE.Group | null)[]>([]);
  const poleRefs = useRef<(THREE.Group | null)[]>([]);
  const sceneryRefs = useRef<(THREE.Group | null)[]>([]);

  // Mutable simulation state stored in ref
  const simRef = useRef({
    finished: false,
    playerX: 0,
    lateralVel: 0,
    steerVisual: 0,
    speedMps: 28, // Starts rolling at ~100 km/h
    distanceM: 0,
    score: 0,
    coins: 0,
    nitroCharge: 100,
    isNitro: false,
    isBraking: false,
    timeRemaining: mode.initialTimeSec,
    nearMisses: 0,
    topSpeedKmh: 0,
    nextCheckpointM: 750,
    checkpointZ: -200,
    checkpointActive: false,
    shakeTimer: 0,
    callout: null as string | null,
    calloutTimer: 0,
    hudTickTimer: 0,
    spawnTrafficTimer: 0.4,
    spawnCoinTimer: 0.8,
    spawnObstacleTimer: 2.5,
    traffic: [] as TrafficEntity[],
    obstacles: [] as ObstacleEntity[],
    coinsPool: [] as CoinEntity[],
    poles: [] as number[],
    scenery: [] as PropEntity[],
  });

  // Reset simulation whenever runNonce or mode changes
  useEffect(() => {
    const s = simRef.current;
    s.finished = false;
    s.playerX = 1.4;
    s.lateralVel = 0;
    s.steerVisual = 0;
    s.speedMps = 26;
    s.distanceM = 0;
    s.score = 0;
    s.coins = 0;
    s.nitroCharge = 100;
    s.isNitro = false;
    s.isBraking = false;
    s.timeRemaining = mode.initialTimeSec;
    s.nearMisses = 0;
    s.topSpeedKmh = 100;
    s.nextCheckpointM = 750;
    s.checkpointZ = -200;
    s.checkpointActive = false;
    s.shakeTimer = 0;
    s.callout = null;
    s.calloutTimer = 0;
    s.hudTickTimer = 0;
    s.spawnTrafficTimer = 0.5;
    s.spawnCoinTimer = 0.9;
    s.spawnObstacleTimer = 3.0;

    s.traffic = Array.from({ length: trafficPoolCount }, (_, i) => ({
      active: i < 4,
      x: LANES[i % 4],
      z: -65 - i * 32,
      lane: i % 4,
      speedMps: 20 + (i % 3) * 4,
      type: (['sedan', 'suv', 'coupe', 'truck'] as const)[i % 4],
      color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length],
      nearMissed: false,
    }));

    s.obstacles = Array.from({ length: obstaclePoolCount }, () => ({
      active: false,
      x: 0,
      z: -180,
      kind: 'barrier' as const,
    }));

    s.coinsPool = Array.from({ length: coinPoolCount }, () => ({
      active: false,
      x: 0,
      z: -180,
      spin: 0,
    }));

    s.poles = Array.from({ length: lightPoleCount }, (_, i) => -168 + i * 14);
    s.scenery = Array.from({ length: sceneryCount }, (_, i) => {
      const isBuilding = i % 3 !== 0;
      return {
        z: -175 + i * (200 / sceneryCount),
        side: (i % 2 === 0 ? -1 : 1) as -1 | 1,
        kind: isBuilding ? 'building' : 'tree',
        height: isBuilding ? 14 + (i % 5) * 6 : 6 + (i % 3) * 1.5,
        width: isBuilding ? 6 + (i % 3) * 2.5 : 3.2,
        color: isBuilding ? '#334155' : '#15803d',
      };
    });

    onReadyRef.current();
  }, [runNonce, mode.id, trafficPoolCount, sceneryCount]);

  // Pre-build reusable speed-streak positions
  const speedLines = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        x: (i % 2 === 0 ? -1 : 1) * (3.2 + (i % 4) * 1.4),
        y: 0.7 + (i % 3) * 0.85,
        z: -12 - i * 4.5,
      })),
    []
  );

  // Main 60fps Game Loop
  useFrame((_, rawDelta) => {
    const s = simRef.current;
    if (paused || s.finished) {
      racingAudio.updateEngine(0, false, false);
      return;
    }

    const dt = Math.min(0.05, rawDelta);
    const input = controlRef.current;

    const topMps = car.topSpeedKmh / 3.6;
    const accelForce = 14 + (car.accelStat / 100) * 24;
    const brakeForce = 28 + (car.brakingStat / 100) * 34;
    const handlingSpeed = 7.5 + (car.handlingStat / 100) * 6.5;

    // 1. Nitro Logic
    const wantsNitro = input.nitro && s.nitroCharge > 4;
    s.isNitro = wantsNitro;
    if (s.isNitro) {
      s.nitroCharge = Math.max(0, s.nitroCharge - 26 * dt);
    } else {
      s.nitroCharge = Math.min(100, s.nitroCharge + 4.8 * dt);
    }

    // 2. Longitudinal Speed Physics
    s.isBraking = input.brake && !s.isNitro;
    if (s.isNitro) {
      const nitroTop = topMps * 1.32;
      s.speedMps = Math.min(nitroTop, s.speedMps + accelForce * 1.75 * dt);
    } else if (input.brake) {
      s.speedMps = Math.max(12, s.speedMps - brakeForce * dt);
    } else if (input.accelerate) {
      const targetMax = topMps * (1 + Math.min(0.15, s.distanceM / 25000));
      s.speedMps = Math.min(targetMax, s.speedMps + accelForce * dt);
    } else {
      // Natural aerodynamic coasting down to comfortable highway cruise (85 km/h)
      const cruiseMps = 24;
      if (s.speedMps > cruiseMps) {
        s.speedMps = Math.max(cruiseMps, s.speedMps - 8.5 * dt);
      } else {
        s.speedMps = Math.min(cruiseMps, s.speedMps + 9 * dt);
      }
    }

    const speedKmh = Math.round(s.speedMps * 3.6);
    if (speedKmh > s.topSpeedKmh) s.topSpeedKmh = speedKmh;

    // 3. Lateral Steering Physics (Buttons + Swipe + Keyboard)
    let steerDir = 0;
    if (input.left) steerDir -= 1;
    if (input.right) steerDir += 1;
    if (Math.abs(input.swipeSteer) > 0.01) {
      steerDir += input.swipeSteer;
      // Decay transient swipe steer smoothly
      input.swipeSteer *= Math.exp(-12 * dt);
    }
    steerDir = Math.max(-1.25, Math.min(1.25, steerDir));

    const targetLatVel = steerDir * handlingSpeed;
    s.lateralVel = THREE.MathUtils.lerp(s.lateralVel, targetLatVel, 1 - Math.exp(-14 * dt));
    s.playerX = THREE.MathUtils.clamp(
      s.playerX + s.lateralVel * dt,
      -ROAD_HALF_LIMIT,
      ROAD_HALF_LIMIT
    );
    if (Math.abs(s.playerX) >= ROAD_HALF_LIMIT - 0.02) {
      s.lateralVel *= 0.25;
    }
    s.steerVisual = THREE.MathUtils.lerp(s.steerVisual, steerDir, 1 - Math.exp(-15 * dt));

    if (playerGroupRef.current) {
      playerGroupRef.current.position.x = s.playerX;
      playerGroupRef.current.rotation.y = -s.steerVisual * 0.14;
    }

    playerLiveRef.current.steerAngle = s.steerVisual;
    playerLiveRef.current.speedRatio = s.speedMps / topMps;
    playerLiveRef.current.isBraking = s.isBraking;
    playerLiveRef.current.isNitro = s.isNitro;

    // 4. Distance, Score & Timer
    const dDist = s.speedMps * dt;
    s.distanceM += dDist;
    s.score += Math.round(dDist * 1.4 * mode.scoreMultiplier * (s.isNitro ? 1.5 : 1));

    if (mode.hasTimer) {
      s.timeRemaining -= dt;
      if (s.timeRemaining <= 0) {
        s.timeRemaining = 0;
        s.finished = true;
        racingAudio.updateEngine(0, false, false);
        onFinish({
          mode: mode.id,
          carId: car.id,
          score: s.score,
          distanceM: Math.round(s.distanceM),
          coinsEarned: s.coins,
          nearMisses: s.nearMisses,
          topSpeedKmh: s.topSpeedKmh,
          reason: 'time_up',
        });
        return;
      }

      // Spawn checkpoint gantry every 750m
      if (!s.checkpointActive && s.distanceM >= s.nextCheckpointM - 155) {
        s.checkpointActive = true;
        s.checkpointZ = -170;
        s.nextCheckpointM += 750;
      }
      if (s.checkpointActive) {
        s.checkpointZ += dDist;
        if (checkpointRef.current) {
          checkpointRef.current.visible = true;
          checkpointRef.current.position.z = s.checkpointZ;
        }
        if (s.checkpointZ >= 0) {
          s.checkpointActive = false;
          if (checkpointRef.current) checkpointRef.current.visible = false;
          s.timeRemaining += 12;
          s.score += 250;
          s.callout = 'CHECKPOINT +12s!';
          s.calloutTimer = 1.6;
          racingAudio.playCheckpoint();
        }
      } else if (checkpointRef.current) {
        checkpointRef.current.visible = false;
      }
    }

    // 5. Scroll Road Texture & Scenery
    roadTex.offset.y += (dDist / 16.5);

    for (let i = 0; i < s.poles.length; i++) {
      s.poles[i] += dDist;
      if (s.poles[i] > 24) s.poles[i] -= lightPoleCount * 14;
      const g = poleRefs.current[i];
      if (g) g.position.z = s.poles[i];
    }

    for (let i = 0; i < s.scenery.length; i++) {
      const prop = s.scenery[i];
      prop.z += dDist;
      if (prop.z > 28) prop.z -= 200;
      const g = sceneryRefs.current[i];
      if (g) g.position.z = prop.z;
    }

    // 6. Traffic Spawning & Movement + AABB Collisions
    s.spawnTrafficTimer -= dt * mode.trafficDensity;
    if (s.spawnTrafficTimer <= 0) {
      s.spawnTrafficTimer = 0.65 + Math.random() * 0.75;
      const inactive = s.traffic.find((t) => !t.active);
      if (inactive) {
        const laneIdx = Math.floor(Math.random() * 4);
        const laneX = LANES[laneIdx];
        // Ensure lane isn't occupied near spawn point AND don't block all 4 lanes simultaneously
        const blockedNearby = s.traffic.some(
          (other) => other.active && other.lane === laneIdx && other.z < -118
        );
        const occupiedLanesFar = new Set(
          s.traffic.filter((o) => o.active && o.z < -125).map((o) => o.lane)
        );
        if (!blockedNearby && occupiedLanesFar.size < 3) {
          inactive.active = true;
          inactive.lane = laneIdx;
          inactive.x = laneX;
          inactive.z = -175 - Math.random() * 20;
          inactive.speedMps = 16 + Math.random() * 14;
          inactive.nearMissed = false;
        }
      }
    }

    const playerHalfW = 0.88;
    const playerHalfL = 1.98;

    for (let i = 0; i < s.traffic.length; i++) {
      const t = s.traffic[i];
      const mesh = trafficRefs.current[i];
      if (!t.active) {
        if (mesh) mesh.visible = false;
        continue;
      }

      // Traffic moves forward at t.speedMps, so relative approach toward camera is (playerSpeed - t.speedMps)
      t.z += (s.speedMps - t.speedMps) * dt;
      if (t.z > 24 || t.z < -230) {
        t.active = false;
        if (mesh) mesh.visible = false;
        continue;
      }

      if (mesh) {
        mesh.visible = true;
        mesh.position.set(t.x, 0, t.z);
      }

      const tHalfW = t.type === 'truck' ? 1.02 : 0.88;
      const tHalfL = t.type === 'truck' ? 3.1 : 2.0;

      const dx = Math.abs(s.playerX - t.x);
      const dz = Math.abs(t.z);

      // Collision Check
      if (dx < playerHalfW + tHalfW && dz < playerHalfL + tHalfL) {
        racingAudio.playCrash();
        if (mode.crashEndsRun) {
          s.finished = true;
          racingAudio.updateEngine(0, false, false);
          onFinish({
            mode: mode.id,
            carId: car.id,
            score: s.score,
            distanceM: Math.round(s.distanceM),
            coinsEarned: s.coins,
            nearMisses: s.nearMisses,
            topSpeedKmh: s.topSpeedKmh,
            reason: 'crash',
          });
          return;
        } else {
          // Free Drive bump recovery
          s.speedMps = Math.max(16, s.speedMps * 0.52);
          s.shakeTimer = 0.35;
          t.active = false;
          s.callout = 'BUMP!';
          s.calloutTimer = 0.8;
          if (mesh) mesh.visible = false;
        }
      } else if (!t.nearMissed && t.z > 1.8 && t.z < 5.5 && dx < 2.65 && speedKmh > 120) {
        t.nearMissed = true;
        s.nearMisses += 1;
        s.score += Math.round(75 * mode.scoreMultiplier);
        s.nitroCharge = Math.min(100, s.nitroCharge + 18);
        s.callout = 'NEAR MISS +75';
        s.calloutTimer = 1.0;
        racingAudio.playNearMiss();
      }
    }

    // 7. Road Obstacles (Barriers & Cones)
    s.spawnObstacleTimer -= dt * (mode.id === 'free' ? 0.4 : 0.9);
    if (s.spawnObstacleTimer <= 0) {
      s.spawnObstacleTimer = 3.2 + Math.random() * 2.8;
      const obsIdx = s.obstacles.findIndex((o) => !o.active);
      if (obsIdx !== -1) {
        const obs = s.obstacles[obsIdx];
        const laneX = LANES[Math.floor(Math.random() * 4)];
        const conflict = s.traffic.some(
          (t) => t.active && Math.abs(t.x - laneX) < 1.2 && t.z < -130
        );
        if (!conflict) {
          obs.active = true;
          obs.x = laneX;
          obs.z = -175;
          obs.kind = obsIdx % 2 === 0 ? 'cones' : 'barrier';
        }
      }
    }

    for (let i = 0; i < s.obstacles.length; i++) {
      const obs = s.obstacles[i];
      const mesh = obstacleRefs.current[i];
      if (!obs.active) {
        if (mesh) mesh.visible = false;
        continue;
      }
      obs.z += dDist;
      if (obs.z > 20) {
        obs.active = false;
        if (mesh) mesh.visible = false;
        continue;
      }
      if (mesh) {
        mesh.visible = true;
        mesh.position.set(obs.x, 0, obs.z);
      }

      const dx = Math.abs(s.playerX - obs.x);
      const dz = Math.abs(obs.z);
      if (dx < playerHalfW + 0.85 && dz < playerHalfL + 0.42) {
        obs.active = false;
        if (mesh) mesh.visible = false;
        if (obs.kind === 'cones') {
          s.speedMps = Math.max(15, s.speedMps * 0.78);
          s.shakeTimer = 0.22;
          s.callout = 'CONE HIT!';
          s.calloutTimer = 0.8;
          racingAudio.playCrash();
        } else {
          racingAudio.playCrash();
          if (mode.crashEndsRun) {
            s.finished = true;
            racingAudio.updateEngine(0, false, false);
            onFinish({
              mode: mode.id,
              carId: car.id,
              score: s.score,
              distanceM: Math.round(s.distanceM),
              coinsEarned: s.coins,
              nearMisses: s.nearMisses,
              topSpeedKmh: s.topSpeedKmh,
              reason: 'crash',
            });
            return;
          } else {
            s.speedMps = Math.max(15, s.speedMps * 0.55);
            s.shakeTimer = 0.35;
          }
        }
      }
    }

    // 8. Coins Spawning & Collection
    s.spawnCoinTimer -= dt;
    if (s.spawnCoinTimer <= 0) {
      s.spawnCoinTimer = 1.1 + Math.random() * 1.1;
      const laneX = LANES[Math.floor(Math.random() * 4)];
      let spawned = 0;
      for (let i = 0; i < s.coinsPool.length && spawned < 3; i++) {
        const c = s.coinsPool[i];
        if (!c.active) {
          c.active = true;
          c.x = laneX;
          c.z = -165 - spawned * 6;
          c.spin = spawned * 0.5;
          spawned++;
        }
      }
    }

    for (let i = 0; i < s.coinsPool.length; i++) {
      const c = s.coinsPool[i];
      const mesh = coinRefs.current[i];
      if (!c.active) {
        if (mesh) mesh.visible = false;
        continue;
      }
      c.z += dDist;
      c.spin += dt * 4.5;
      if (c.z > 16) {
        c.active = false;
        if (mesh) mesh.visible = false;
        continue;
      }
      if (mesh) {
        mesh.visible = true;
        mesh.position.set(c.x, 0.72, c.z);
        mesh.rotation.y = c.spin;
      }

      if (Math.abs(s.playerX - c.x) < 1.35 && Math.abs(c.z) < 2.2) {
        c.active = false;
        if (mesh) mesh.visible = false;
        s.coins += 10;
        s.score += 40;
        s.nitroCharge = Math.min(100, s.nitroCharge + 7);
        racingAudio.playCoin();
      }
    }

    // 9. Third-Person Follow Camera with Dynamic Nitro FOV & Shake
    const perspCam = camera as THREE.PerspectiveCamera;
    const targetFov = s.isNitro ? 70 : 54 + (s.speedMps / topMps) * 7;
    if (Math.abs(perspCam.fov - targetFov) > 0.05) {
      perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, targetFov, 1 - Math.exp(-6 * dt));
      perspCam.updateProjectionMatrix();
    }

    let shakeX = 0;
    let shakeY = 0;
    if (s.shakeTimer > 0) {
      s.shakeTimer -= dt;
      shakeX = (Math.random() - 0.5) * 0.25;
      shakeY = (Math.random() - 0.5) * 0.2;
    }

    const camTargetX = s.playerX * 0.76 + shakeX;
    const camTargetZ = (s.isNitro ? 7.6 : 6.9) + shakeY;
    perspCam.position.x = THREE.MathUtils.lerp(
      perspCam.position.x,
      camTargetX,
      1 - Math.exp(-9 * dt)
    );
    perspCam.position.y = THREE.MathUtils.lerp(
      perspCam.position.y,
      2.65 + shakeY,
      1 - Math.exp(-9 * dt)
    );
    perspCam.position.z = THREE.MathUtils.lerp(
      perspCam.position.z,
      camTargetZ,
      1 - Math.exp(-6 * dt)
    );
    perspCam.lookAt(s.playerX * 0.85, 0.9, -18);

    // Speed lines visibility during nitro / high speed
    if (speedLinesRef.current) {
      speedLinesRef.current.visible = s.isNitro || speedKmh > 255;
      speedLinesRef.current.children.forEach((child, idx) => {
        child.position.z += dDist * 1.45;
        if (child.position.z > 4) child.position.z = -50 - idx * 2;
      });
    }

    // 10. Audio Engine RPM Update
    racingAudio.updateEngine(s.speedMps / topMps, s.isNitro, true);

    // 11. Callout Timer & Throttled React HUD Sync (20Hz)
    if (s.calloutTimer > 0) {
      s.calloutTimer -= dt;
      if (s.calloutTimer <= 0) s.callout = null;
    }

    s.hudTickTimer += dt;
    if (s.hudTickTimer >= 0.05) {
      s.hudTickTimer = 0;
      onTelemetry({
        speedKmh,
        distanceM: Math.round(s.distanceM),
        score: s.score,
        coinsCollected: s.coins,
        nitroCharge: Math.round(s.nitroCharge),
        isNitroActive: s.isNitro,
        timeRemainingSec: Math.ceil(s.timeRemaining),
        nearMissCount: s.nearMisses,
        gear: computeGear(speedKmh),
        callout: s.callout,
      });
    }
  });

  const skyColor = isNight ? '#070a12' : '#7cc4fa';
  const groundColor = isNight ? '#0c131d' : '#2d4c2b';

  return (
    <>
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[skyColor, 46, 175]} />

      <Suspense fallback={null}>
        <Environment preset={isNight ? 'night' : 'sunset'} />
      </Suspense>

      <hemisphereLight
        args={[isNight ? '#334155' : '#e0f2fe', isNight ? '#090d16' : '#365314', isNight ? 0.55 : 0.85]}
      />
      <directionalLight
        position={[18, 28, 12]}
        intensity={isNight ? 0.9 : 2.1}
        color={isNight ? '#93c5fd' : '#fff7ed'}
        castShadow={showShadows}
        shadow-mapSize={graphics === 'high' ? [1024, 1024] : [512, 512]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={24}
        shadow-camera-bottom={-32}
      />

      {/* Surrounding Natural Horizon Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, -75]} receiveShadow>
        <planeGeometry args={[220, 240]} />
        <meshStandardMaterial color={groundColor} roughness={0.95} metalness={0.0} />
      </mesh>

      {/* Main 4-Lane Asphalt Highway */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -75]} receiveShadow>
        <planeGeometry args={[ROAD_WIDTH, 240]} />
        <meshStandardMaterial map={roadTex} roughness={0.78} metalness={0.06} />
      </mesh>

      {/* Highway Steel Guardrails */}
      <mesh position={[-ROAD_WIDTH * 0.5 - 0.35, 0.42, -75]}>
        <boxGeometry args={[0.25, 0.36, 240]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[ROAD_WIDTH * 0.5 + 0.35, 0.42, -75]}>
        <boxGeometry args={[0.25, 0.36, 240]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.35} />
      </mesh>

      {/* Street Light Poles Pool */}
      {Array.from({ length: lightPoleCount }).map((_, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (ROAD_WIDTH * 0.5 + 1.0);
        return (
          <group
            key={`pole_${i}`}
            ref={(el) => {
              poleRefs.current[i] = el;
            }}
            position={[x, 0, -168 + i * 14]}
          >
            <mesh position={[0, 2.7, 0]}>
              <cylinderGeometry args={[0.08, 0.12, 5.4, 8]} />
              <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.35} />
            </mesh>
            <mesh position={[-side * 0.75, 5.3, 0]}>
              <boxGeometry args={[1.6, 0.1, 0.14]} />
              <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.35} />
            </mesh>
            <mesh position={[-side * 1.4, 5.2, 0]}>
              <boxGeometry args={[0.45, 0.08, 0.25]} />
              <meshStandardMaterial
                color="#fef08a"
                emissive="#fde047"
                emissiveIntensity={isNight ? 3.5 : 0.4}
              />
            </mesh>
          </group>
        );
      })}

      {/* Roadside Trees & City Buildings Pool */}
      {Array.from({ length: sceneryCount }).map((_, i) => {
        const isBuilding = i % 3 !== 0;
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (isBuilding ? 15 + (i % 3) * 4 : 10.5 + (i % 2) * 2.5);
        const h = isBuilding ? 14 + (i % 5) * 6 : 6;
        const w = isBuilding ? 6 + (i % 3) * 2.2 : 3;
        return (
          <group
            key={`scenery_${i}`}
            ref={(el) => {
              sceneryRefs.current[i] = el;
            }}
            position={[x, 0, -175 + i * (200 / sceneryCount)]}
          >
            {isBuilding ? (
              <mesh position={[0, h / 2, 0]}>
                <boxGeometry args={[w, h, w]} />
                <meshStandardMaterial
                  map={bldgTex}
                  roughness={0.55}
                  metalness={0.25}
                  emissive={isNight ? '#1e293b' : '#000000'}
                  emissiveIntensity={isNight ? 0.5 : 0}
                />
              </mesh>
            ) : (
              <group>
                <mesh position={[0, 1.3, 0]}>
                  <cylinderGeometry args={[0.25, 0.35, 2.6, 8]} />
                  <meshStandardMaterial color="#5c4033" roughness={0.9} />
                </mesh>
                <mesh position={[0, 3.6, 0]}>
                  <coneGeometry args={[1.65, 3.4, 8]} />
                  <meshStandardMaterial color={isNight ? '#064e3b' : '#15803d'} roughness={0.85} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}

      {/* Time Challenge Checkpoint Gantry */}
      <group ref={checkpointRef} visible={false} position={[0, 0, -170]}>
        <mesh position={[-6.4, 2.8, 0]}>
          <boxGeometry args={[0.45, 5.6, 0.45]} />
          <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[6.4, 2.8, 0]}>
          <boxGeometry args={[0.45, 5.6, 0.45]} />
          <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[0, 5.4, 0]}>
          <boxGeometry args={[13.2, 0.7, 0.5]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={2.0} />
        </mesh>
      </group>

      {/* Animated Traffic Vehicles Pool */}
      {Array.from({ length: trafficPoolCount }).map((_, i) => {
        const type = (['sedan', 'suv', 'coupe', 'truck'] as const)[i % 4];
        const color = TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];
        const isTruck = type === 'truck';
        return (
          <group
            key={`traffic_${i}`}
            ref={(el) => {
              trafficRefs.current[i] = el;
            }}
            visible={false}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
              <planeGeometry args={[isTruck ? 2.6 : 2.2, isTruck ? 7.2 : 4.8]} />
              <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.65} />
            </mesh>
            {isTruck ? (
              <group>
                <mesh position={[0, 0.9, -2.0]} castShadow={showShadows}>
                  <boxGeometry args={[1.95, 1.5, 1.7]} />
                  <meshStandardMaterial color={color} roughness={0.4} metalness={0.35} />
                </mesh>
                <mesh position={[0, 1.35, 1.1]} castShadow={showShadows}>
                  <boxGeometry args={[2.05, 2.2, 4.3]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
                </mesh>
                <mesh position={[0, 0.65, 3.26]}>
                  <boxGeometry args={[1.6, 0.14, 0.04]} />
                  <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.2} />
                </mesh>
              </group>
            ) : (
              <group>
                <mesh position={[0, 0.45, 0]} castShadow={showShadows}>
                  <boxGeometry args={[1.76, 0.52, 3.9]} />
                  <meshPhysicalMaterial
                    color={color}
                    metalness={0.55}
                    roughness={0.28}
                    clearcoat={0.7}
                  />
                </mesh>
                <mesh position={[0, 0.85, 0.15]}>
                  <boxGeometry args={[1.38, 0.42, 1.85]} />
                  <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.3} />
                </mesh>
                <mesh position={[0, 0.48, 1.96]}>
                  <boxGeometry args={[1.45, 0.12, 0.04]} />
                  <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2.2} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}

      {/* Road Obstacles Pool */}
      {Array.from({ length: obstaclePoolCount }).map((_, i) => {
        const isCones = i % 2 === 0;
        return (
          <group
            key={`obs_${i}`}
            ref={(el) => {
              obstacleRefs.current[i] = el;
            }}
            visible={false}
          >
            {isCones ? (
              <group>
                {[-0.48, 0.48].map((cx, idx) => (
                  <group key={idx} position={[cx, 0, 0]}>
                    <mesh position={[0, 0.04, 0]}>
                      <boxGeometry args={[0.42, 0.08, 0.42]} />
                      <meshStandardMaterial color="#18181b" roughness={0.8} />
                    </mesh>
                    <mesh position={[0, 0.36, 0]} castShadow={showShadows}>
                      <coneGeometry args={[0.16, 0.58, 12]} />
                      <meshStandardMaterial color="#f97316" roughness={0.45} />
                    </mesh>
                    <mesh position={[0, 0.38, 0]}>
                      <cylinderGeometry args={[0.11, 0.13, 0.12, 12]} />
                      <meshStandardMaterial color="#f8fafc" emissive="#f8fafc" emissiveIntensity={0.45} />
                    </mesh>
                  </group>
                ))}
              </group>
            ) : (
              <group>
                <mesh position={[0, 0.48, 0]} castShadow={showShadows}>
                  <boxGeometry args={[1.8, 0.88, 0.45]} />
                  <meshStandardMaterial color="#f97316" roughness={0.5} />
                </mesh>
                <mesh position={[0, 0.55, 0.24]}>
                  <boxGeometry args={[1.55, 0.24, 0.04]} />
                  <meshStandardMaterial color="#f8fafc" emissive="#f8fafc" emissiveIntensity={0.4} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}

      {/* Collectible Gold Coins Pool */}
      {Array.from({ length: coinPoolCount }).map((_, i) => (
        <group
          key={`coin_${i}`}
          ref={(el) => {
            coinRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.46, 0.46, 0.12, 16]} />
            <meshStandardMaterial
              color="#facc15"
              emissive="#f59e0b"
              emissiveIntensity={0.75}
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* High-Speed Nitro Streak Lines */}
      <group ref={speedLinesRef} visible={false}>
        {speedLines.map((sl, i) => (
          <mesh key={i} position={[sl.x, sl.y, sl.z]}>
            <boxGeometry args={[0.04, 0.04, 4.5]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.55} />
          </mesh>
        ))}
      </group>

      {/* Player 3D Sports Car */}
      <group ref={playerGroupRef} position={[1.4, 0, 0]}>
        <SportsCar3D
          car={car}
          paintColor={paintColor}
          liveStateRef={playerLiveRef}
          isNight={isNight}
          castShadow={showShadows}
        />
      </group>
    </>
  );
};

export const RaceCanvas3D: React.FC<RaceWorld3DProps> = (props) => {
  const [contextLost, setContextLost] = useState(false);

  const isSoftwareGl = useMemo(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }, []);

  if (contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0b0d12] text-slate-200 p-6 text-center">
        <p className="text-lg font-bold">3D Graphics Context Interrupted</p>
        <p className="text-sm text-slate-400 mt-1">
          Please restart the race or reload to restore WebGL rendering.
        </p>
      </div>
    );
  }

  const dpr: [number, number] = isSoftwareGl
    ? [1, 1]
    : props.graphics === 'high'
    ? [1, 2]
    : props.graphics === 'medium'
    ? [1, 1.5]
    : [1, 1];

  return (
    <Canvas
      shadows={!isSoftwareGl && props.graphics !== 'low'}
      dpr={dpr}
      camera={{ position: [1.4, 2.65, 6.9], fov: 56, near: 0.1, far: 210 }}
      gl={{
        antialias: !isSoftwareGl && props.graphics !== 'low',
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setContextLost(true);
        });
      }}
    >
      <HighwaySimulation {...props} />
    </Canvas>
  );
};
