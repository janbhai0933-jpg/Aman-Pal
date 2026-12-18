import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { getShowroomFloorTexture } from '../engine/racingTextures';
import { CarSpec, EnvironmentTime } from '../types/racing';
import { SportsCar3D } from './SportsCar3D';

interface ShowroomCanvas3DProps {
  car: CarSpec;
  paintColor?: string;
  environment?: EnvironmentTime;
  interactive?: boolean;
  autoRotateSpeed?: number;
}

const ShowroomFloor: React.FC = () => {
  const floorTex = useMemo(() => getShowroomFloorTexture(), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <circleGeometry args={[8.5, 64]} />
      <meshStandardMaterial
        map={floorTex}
        roughness={0.42}
        metalness={0.28}
      />
    </mesh>
  );
};

export const ShowroomCanvas3D: React.FC<ShowroomCanvas3DProps> = ({
  car,
  paintColor,
  environment = 'night',
  interactive = true,
  autoRotateSpeed = 1.1,
}) => {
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

  useEffect(() => {
    setContextLost(false);
  }, [car.id]);

  if (contextLost) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#0d1018] text-slate-300 text-sm p-6 text-center">
        3D Car Showroom graphics paused. Reload or tap Play to race.
      </div>
    );
  }

  const isNight = environment === 'night';
  const bg = isNight ? '#0b0e16' : '#1e293b';

  return (
    <div className="w-full h-full relative">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        camera={{ position: [3.8, 1.85, 4.4], fov: 42, near: 0.1, far: 60 }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <color attach="background" args={[bg]} />
        <fog attach="fog" args={[bg, 9, 24]} />

        <Suspense fallback={null}>
          <Environment preset={isNight ? 'night' : 'sunset'} />
        </Suspense>

        <hemisphereLight args={['#dbeafe', '#1e293b', 0.65]} />
        <directionalLight
          position={[5, 8, 5]}
          intensity={2.1}
          color="#fff4e0"
          castShadow={!isSoftwareGl}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
        />
        <directionalLight position={[-5, 3, -5]} intensity={1.1} color="#38bdf8" />

        <ShowroomFloor />

        <SportsCar3D
          car={car}
          paintColor={paintColor}
          isNight={isNight}
          speedRatio={0.25}
          castShadow={!isSoftwareGl}
        />

        <OrbitControls
          enablePan={false}
          enableZoom={interactive}
          enableRotate={interactive}
          autoRotate
          autoRotateSpeed={autoRotateSpeed}
          minDistance={3.2}
          maxDistance={8.5}
          minPolarAngle={0.3}
          maxPolarAngle={Math.PI * 0.47}
          target={[0, 0.52, 0]}
        />
      </Canvas>
    </div>
  );
};
