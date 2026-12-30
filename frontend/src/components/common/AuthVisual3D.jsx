import React, { Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer, RoundedBox } from '@react-three/drei';
import { useTheme } from '../../context/ThemeContext';

function GyroAssembly({ isDark }) {
  const outerRef = useRef();
  const innerRef = useRef();
  const coreRef = useRef();

  useFrame((_, delta) => {
    if (outerRef.current) outerRef.current.rotation.y += delta * 0.16;
    if (innerRef.current) {
      innerRef.current.rotation.x += delta * 0.22;
      innerRef.current.rotation.z += delta * 0.08;
    }
    if (coreRef.current) coreRef.current.rotation.y -= delta * 0.2;
  });

  const accent = isDark ? '#C8F169' : '#6A8320';
  const copper = isDark ? '#B87352' : '#A85F44';
  const metal = isDark ? '#1A1F24' : '#243C35';

  return (
    <group ref={outerRef}>
      <mesh rotation={[Math.PI / 2.6, 0.2, 0]}>
        <torusGeometry args={[1.65, 0.018, 16, 96]} />
        <meshStandardMaterial color={isDark ? '#3F484F' : '#8A8C84'} metalness={0.86} roughness={0.26} />
      </mesh>
      <group ref={innerRef}>
        <mesh rotation={[0.45, 0.3, 0]}>
          <torusGeometry args={[1.28, 0.016, 16, 96]} />
          <meshStandardMaterial color={copper} metalness={0.85} roughness={0.24} />
        </mesh>
      </group>
      <group ref={coreRef}>
        <RoundedBox args={[0.92, 0.92, 0.92]} radius={0.14} smoothness={5}>
          <meshStandardMaterial color={metal} metalness={0.78} roughness={0.26} />
        </RoundedBox>
        <mesh position={[0, 0, 0.47]}>
          <boxGeometry args={[0.28, 0.05, 0.02]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.1} />
        </mesh>
      </group>
    </group>
  );
}

export function AuthVisual3D() {
  const { isDark } = useTheme();
  return (
    <div className="h-full w-full">
      <Suspense fallback={null}>
        <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 5.1], fov: 42 }} gl={{ alpha: true, antialias: true }}>
          <Environment resolution={128} frames={1}>
            <Lightformer form="rect" intensity={2} position={[4, 5, 4]} scale={[6, 4, 1]} color="#FFFFFF" />
            <Lightformer form="rect" intensity={1.1} position={[-4, 2, 2]} scale={[4, 3, 1]} color="#B87352" />
          </Environment>
          <ambientLight intensity={isDark ? 0.35 : 0.7} />
          <directionalLight position={[4, 5, 5]} intensity={1.1} />
          <GyroAssembly isDark={isDark} />
        </Canvas>
      </Suspense>
    </div>
  );
}
