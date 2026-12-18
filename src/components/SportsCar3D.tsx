import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getCarShadowTexture } from '../engine/racingTextures';
import { CarSpec } from '../types/racing';

export interface CarLiveState {
  steerAngle: number;
  speedRatio: number;
  isBraking: boolean;
  isNitro: boolean;
}

interface SportsCar3DProps {
  car: CarSpec;
  paintColor?: string;
  steerAngle?: number;
  speedRatio?: number;
  isBraking?: boolean;
  isNitro?: boolean;
  isNight?: boolean;
  castShadow?: boolean;
  liveStateRef?: React.MutableRefObject<CarLiveState>;
}

export const SportsCar3D: React.FC<SportsCar3DProps> = ({
  car,
  paintColor,
  steerAngle = 0,
  speedRatio = 0,
  isBraking = false,
  isNitro = false,
  isNight = false,
  castShadow = true,
  liveStateRef,
}) => {
  const color = paintColor || car.defaultColor;
  const shadowTex = useMemo(() => getCarShadowTexture(), []);

  const flWheelRef = useRef<THREE.Group | null>(null);
  const frWheelRef = useRef<THREE.Group | null>(null);
  const rlWheelRef = useRef<THREE.Group | null>(null);
  const rrWheelRef = useRef<THREE.Group | null>(null);
  const flameLRef = useRef<THREE.Mesh | null>(null);
  const flameRRef = useRef<THREE.Mesh | null>(null);
  const chassisRef = useRef<THREE.Group | null>(null);
  const taillightMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const isWide =
    car.bodyStyle === 'drift_widebody' ||
    car.bodyStyle === 'track_wing' ||
    car.bodyStyle === 'zenith_flagship';
  const bodyWidth = isWide ? 1.98 : 1.84;
  const bodyLen =
    car.bodyStyle === 'lemans_proto' || car.bodyStyle === 'zenith_flagship'
      ? 4.45
      : 4.18;
  const isOpenTop = car.bodyStyle === 'spyder_roadster';

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const live = liveStateRef?.current;
    const curSpeedRatio = live ? live.speedRatio : speedRatio;
    const curSteer = live ? live.steerAngle : steerAngle;
    const curBraking = live ? live.isBraking : isBraking;
    const curNitro = live ? live.isNitro : isNitro;

    const spin = curSpeedRatio * 28 * dt;

    [flWheelRef.current, frWheelRef.current, rlWheelRef.current, rrWheelRef.current].forEach(
      (w) => {
        if (w) w.rotation.x -= spin;
      }
    );

    if (flWheelRef.current && flWheelRef.current.parent) {
      flWheelRef.current.parent.rotation.y = THREE.MathUtils.lerp(
        flWheelRef.current.parent.rotation.y,
        curSteer * 0.42,
        1 - Math.exp(-14 * dt)
      );
    }
    if (frWheelRef.current && frWheelRef.current.parent) {
      frWheelRef.current.parent.rotation.y = THREE.MathUtils.lerp(
        frWheelRef.current.parent.rotation.y,
        curSteer * 0.42,
        1 - Math.exp(-14 * dt)
      );
    }

    if (chassisRef.current) {
      const targetPitch = curBraking ? -0.028 : curNitro ? 0.032 : 0;
      const targetRoll = -curSteer * 0.055;
      chassisRef.current.rotation.x = THREE.MathUtils.lerp(
        chassisRef.current.rotation.x,
        targetPitch,
        1 - Math.exp(-10 * dt)
      );
      chassisRef.current.rotation.z = THREE.MathUtils.lerp(
        chassisRef.current.rotation.z,
        targetRoll,
        1 - Math.exp(-12 * dt)
      );
    }

    if (taillightMatRef.current) {
      taillightMatRef.current.emissiveIntensity = curBraking ? 4.8 : isNight ? 2.2 : 1.2;
    }

    // Flicker nitro exhaust flames
    const flicker = 0.85 + Math.random() * 0.4;
    if (flameLRef.current) {
      flameLRef.current.visible = curNitro;
      flameLRef.current.scale.set(1, flicker, 1);
    }
    if (flameRRef.current) {
      flameRRef.current.visible = curNitro;
      flameRRef.current.scale.set(1, flicker, 1);
    }
  });

  const wheelPositions: { pos: [number, number, number]; front: boolean; left: boolean }[] = [
    { pos: [-bodyWidth * 0.48, 0.34, -bodyLen * 0.31], front: true, left: true },
    { pos: [bodyWidth * 0.48, 0.34, -bodyLen * 0.31], front: true, left: false },
    { pos: [-bodyWidth * 0.49, 0.36, bodyLen * 0.31], front: false, left: true },
    { pos: [bodyWidth * 0.49, 0.36, bodyLen * 0.31], front: false, left: false },
  ];

  return (
    <group>
      {/* Grounded Soft Contact Shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} renderOrder={1}>
        <planeGeometry args={[bodyWidth * 1.45, bodyLen * 1.25]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          depthWrite={false}
          opacity={0.72}
        />
      </mesh>

      {/* Suspended Body Chassis Group */}
      <group ref={chassisRef}>
        {/* 1. Carbon Lower Splitter, Side Skirts & Diffuser */}
        <mesh position={[0, 0.21, 0]} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[bodyWidth + 0.06, 0.14, bodyLen + 0.14]} />
          <meshStandardMaterial color="#18181b" roughness={0.55} metalness={0.35} />
        </mesh>

        {/* 2. Main Painted Sculpted Body Shell */}
        <mesh position={[0, 0.44, 0.04]} castShadow={castShadow} receiveShadow>
          <boxGeometry args={[bodyWidth, 0.38, bodyLen * 0.96]} />
          <meshPhysicalMaterial
            color={color}
            metalness={0.72}
            roughness={0.22}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* 3. Sloped Aerodynamic Nose / Hood */}
        <mesh
          position={[0, 0.42, -bodyLen * 0.31]}
          rotation={[0.14, 0, 0]}
          castShadow={castShadow}
        >
          <boxGeometry args={[bodyWidth * 0.9, 0.22, bodyLen * 0.36]} />
          <meshPhysicalMaterial
            color={color}
            metalness={0.72}
            roughness={0.22}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* Hood Aero Accent Stripe */}
        <mesh position={[0, 0.54, -bodyLen * 0.27]} rotation={[0.14, 0, 0]}>
          <boxGeometry args={[0.38, 0.02, bodyLen * 0.34]} />
          <meshStandardMaterial color={car.accentColor} roughness={0.35} metalness={0.5} />
        </mesh>

        {/* 4. Cockpit Canopy / Roadster Cabin */}
        {!isOpenTop ? (
          <mesh position={[0, 0.78, 0.18]} castShadow={castShadow}>
            <boxGeometry args={[bodyWidth * 0.68, 0.34, bodyLen * 0.44]} />
            <meshPhysicalMaterial
              color="#0f172a"
              metalness={0.2}
              roughness={0.08}
              clearcoat={1.0}
            />
          </mesh>
        ) : (
          <>
            {/* Open Roadster Windshield + Twin Roll Hoops */}
            <mesh position={[0, 0.72, -0.35]} rotation={[-0.55, 0, 0]}>
              <boxGeometry args={[bodyWidth * 0.66, 0.28, 0.06]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.08} metalness={0.2} />
            </mesh>
            <mesh position={[-0.36, 0.74, 0.62]}>
              <cylinderGeometry args={[0.06, 0.07, 0.26, 12]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[0.36, 0.74, 0.62]}>
              <cylinderGeometry args={[0.06, 0.07, 0.26, 12]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} />
            </mesh>
          </>
        )}

        {/* Roof Scoop (on race/hyper models) */}
        {car.hasRoofScoop && !isOpenTop && (
          <mesh position={[0, 0.98, 0.28]} castShadow={castShadow}>
            <boxGeometry args={[0.32, 0.1, 0.68]} />
            <meshStandardMaterial color={car.accentColor} roughness={0.3} metalness={0.5} />
          </mesh>
        )}

        {/* 5. Side Mirrors */}
        <mesh position={[-bodyWidth * 0.52, 0.65, -0.45]}>
          <boxGeometry args={[0.18, 0.09, 0.14]} />
          <meshStandardMaterial color={color} metalness={0.6} roughness={0.25} />
        </mesh>
        <mesh position={[bodyWidth * 0.52, 0.65, -0.45]}>
          <boxGeometry args={[0.18, 0.09, 0.14]} />
          <meshStandardMaterial color={color} metalness={0.6} roughness={0.25} />
        </mesh>

        {/* 6. Rear Wing Spoiler Variants */}
        {car.spoilerStyle === 'ducktail' && (
          <mesh position={[0, 0.69, bodyLen * 0.45]} rotation={[-0.35, 0, 0]} castShadow>
            <boxGeometry args={[bodyWidth * 0.88, 0.06, 0.24]} />
            <meshStandardMaterial color={color} metalness={0.7} roughness={0.2} />
          </mesh>
        )}
        {(car.spoilerStyle === 'gt_wing' || car.spoilerStyle === 'swan_neck') && (
          <group position={[0, 0.88, bodyLen * 0.44]}>
            <mesh position={[-0.45, -0.14, 0]}>
              <boxGeometry args={[0.05, 0.26, 0.2]} />
              <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh position={[0.45, -0.14, 0]}>
              <boxGeometry args={[0.05, 0.26, 0.2]} />
              <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.35} />
            </mesh>
            <mesh castShadow>
              <boxGeometry args={[bodyWidth * 0.98, 0.05, 0.34]} />
              <meshStandardMaterial
                color={car.spoilerStyle === 'swan_neck' ? '#18181b' : color}
                metalness={0.7}
                roughness={0.22}
              />
            </mesh>
            {/* Wing Endplates */}
            <mesh position={[-bodyWidth * 0.49, 0, 0]}>
              <boxGeometry args={[0.04, 0.18, 0.36]} />
              <meshStandardMaterial color={car.accentColor} metalness={0.5} roughness={0.3} />
            </mesh>
            <mesh position={[bodyWidth * 0.49, 0, 0]}>
              <boxGeometry args={[0.04, 0.18, 0.36]} />
              <meshStandardMaterial color={car.accentColor} metalness={0.5} roughness={0.3} />
            </mesh>
          </group>
        )}
        {car.spoilerStyle === 'twin_fin' && (
          <group position={[0, 0.82, bodyLen * 0.43]}>
            <mesh position={[-0.55, 0, 0]} rotation={[0, 0, -0.18]}>
              <boxGeometry args={[0.06, 0.32, 0.44]} />
              <meshStandardMaterial color={car.accentColor} metalness={0.6} roughness={0.25} />
            </mesh>
            <mesh position={[0.55, 0, 0]} rotation={[0, 0, 0.18]}>
              <boxGeometry args={[0.06, 0.32, 0.44]} />
              <meshStandardMaterial color={car.accentColor} metalness={0.6} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.1, 0]}>
              <boxGeometry args={[1.25, 0.05, 0.28]} />
              <meshStandardMaterial color={color} metalness={0.75} roughness={0.2} />
            </mesh>
          </group>
        )}

        {/* 7. Headlights + Night Beam Cones */}
        {[-bodyWidth * 0.34, bodyWidth * 0.34].map((hx, idx) => (
          <group key={idx} position={[hx, 0.42, -bodyLen * 0.49]}>
            <mesh>
              <boxGeometry args={[0.32, 0.1, 0.05]} />
              <meshStandardMaterial
                color="#fef9c3"
                emissive="#fef08a"
                emissiveIntensity={isNight ? 3.2 : 1.1}
              />
            </mesh>
            {isNight && (
              <mesh position={[0, -0.12, -3.4]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.95, 6.8, 12, 1, true]} />
                <meshBasicMaterial
                  color="#fef9c3"
                  transparent
                  opacity={0.11}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            )}
          </group>
        ))}

        {/* 8. Rear LED Taillight Bar (brightens on Brake!) */}
        <mesh position={[0, 0.47, bodyLen * 0.49]}>
          <boxGeometry args={[bodyWidth * 0.86, 0.09, 0.04]} />
          <meshStandardMaterial
            ref={taillightMatRef}
            color="#ef4444"
            emissive="#ef4444"
            emissiveIntensity={isBraking ? 4.5 : isNight ? 2.2 : 1.2}
          />
        </mesh>

        {/* 9. Exhaust Tips & Dynamic Nitro Flames */}
        {[-0.36, 0.36].map((ex, idx) => (
          <group key={idx} position={[ex, 0.24, bodyLen * 0.51]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.14, 12]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.92} roughness={0.18} />
            </mesh>
            <mesh
              ref={idx === 0 ? flameLRef : flameRRef}
              position={[0, 0, 0.42]}
              rotation={[Math.PI / 2, 0, 0]}
              visible={false}
            >
              <coneGeometry args={[0.11, 0.78, 10]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.9} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 10. Four Wheels with Alloy Rims & Brake Calipers */}
      {wheelPositions.map((w, idx) => {
        const wheelRef =
          idx === 0
            ? flWheelRef
            : idx === 1
            ? frWheelRef
            : idx === 2
            ? rlWheelRef
            : rrWheelRef;
        return (
          <group key={idx} position={w.pos}>
            <group ref={wheelRef}>
              {/* Rubber Tire */}
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow={castShadow}>
                <cylinderGeometry args={[0.34, 0.34, 0.26, 20]} />
                <meshStandardMaterial color="#111827" roughness={0.85} metalness={0.05} />
              </mesh>
              {/* Metallic Alloy Rim */}
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.21, 0.21, 0.27, 14]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
              </mesh>
              {/* Center Lug Cap */}
              <mesh
                position={[w.left ? -0.14 : 0.14, 0, 0]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[0.07, 0.07, 0.02, 10]} />
                <meshStandardMaterial color={car.accentColor} metalness={0.8} roughness={0.2} />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
};
