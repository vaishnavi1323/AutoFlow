import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Float,
  Html,
  Lightformer,
  Line,
  OrbitControls,
  RoundedBox,
} from '@react-three/drei';
import * as THREE from 'three';
import { useTheme } from '../../context/ThemeContext';

const MODULES = [
  { id: 'webhook', code: 'TRG-01', label: 'Webhook API', meta: 'HMAC-SHA256', pos: [-2.45, 0.92, 0.55], role: 'trigger' },
  { id: 'cron', code: 'TRG-02', label: 'Cron Timer', meta: 'BullMQ Repeat', pos: [-2.25, -0.92, -0.5], role: 'trigger' },
  { id: 'redis', code: 'QUE-01', label: 'Redis Lock', meta: '24h NX TTL', pos: [0.0, 1.72, -0.45], role: 'core' },
  { id: 'http', code: 'ACT-01', label: 'HTTP Action', meta: 'SSRF Guard', pos: [2.42, 0.95, -0.25], role: 'action' },
  { id: 'email', code: 'ACT-02', label: 'Email Dispatch', meta: 'Resend / SMTP', pos: [2.35, -0.82, 0.6], role: 'action' },
  { id: 'dlq', code: 'AI-01', label: 'Failure Doctor', meta: 'Redacted DLQ', pos: [0.08, -1.68, 0.55], role: 'doctor' },
];

function SignalPulse({ from, to, speed = 0.28, offset = 0, color }) {
  const ref = useRef();
  const a = useMemo(() => new THREE.Vector3(...from), [from]);
  const b = useMemo(() => new THREE.Vector3(...to), [to]);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = (clock.getElapsedTime() * speed + offset) % 1;
    // Smooth ease-in-out curve along path
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    ref.current.position.lerpVectors(a, b, ease);
    ref.current.scale.setScalar(0.036 + Math.sin(t * Math.PI) * 0.018);
  });

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[1, 14, 14]} />
      <meshBasicMaterial color={color} transparent opacity={0.92} />
    </mesh>
  );
}

function PrecisionModule({ mod, isDark, onSelect, isActive }) {
  const [hovered, setHovered] = useState(false);
  const bodyRef = useRef();
  const active = hovered || isActive;

  useFrame((_, delta) => {
    if (!bodyRef.current) return;
    const s = active ? 1.12 : 1.0;
    bodyRef.current.scale.lerp(new THREE.Vector3(s, s, s), 0.14);
    bodyRef.current.rotation.y += delta * (active ? 0.45 : 0.08);
  });

  const accent =
    mod.role === 'doctor'
      ? isDark ? '#B87352' : '#A85F44'
      : mod.role === 'core'
        ? isDark ? '#C8F169' : '#6A8320'
        : isDark ? '#C8F169' : '#1E332D';

  const shellColor = isDark ? '#1A1E24' : '#FAF9F5';
  const ringColor = active ? accent : isDark ? '#323842' : '#B9B8AF';

  return (
    <group position={mod.pos}>
      <Float speed={1.2} rotationIntensity={0.08} floatIntensity={0.18}>
        <group
          ref={bodyRef}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = '';
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.(mod);
          }}
        >
          {/* Machined beveled block */}
          <RoundedBox args={[0.48, 0.34, 0.24]} radius={0.045} smoothness={4}>
            <meshStandardMaterial
              color={shellColor}
              metalness={isDark ? 0.72 : 0.18}
              roughness={isDark ? 0.28 : 0.38}
            />
          </RoundedBox>
          {/* Precision metallic bezel accent */}
          <RoundedBox args={[0.5, 0.06, 0.26]} position={[0, 0.14, 0]} radius={0.015} smoothness={2}>
            <meshStandardMaterial color={ringColor} metalness={0.8} roughness={0.25} />
          </RoundedBox>
          {/* Status LED indicator */}
          <mesh position={[-0.14, -0.02, 0.125]}>
            <sphereGeometry args={[0.028, 12, 12]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={active ? 1.4 : 0.7} />
          </mesh>
        </group>

        {/* Clean typographic identification label */}
        <Html center distanceFactor={9.2} position={[0, -0.44, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 shadow-sm transition-all"
            style={{
              backgroundColor: isDark ? 'rgba(18, 20, 24, 0.92)' : 'rgba(250, 249, 245, 0.95)',
              borderColor: active
                ? accent
                : isDark
                  ? 'rgba(234,232,222,0.12)'
                  : 'rgba(32,36,33,0.14)',
              color: isDark ? '#EBE9E1' : '#1C201D',
            }}
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: accent }}
            />
            <span className="font-mono text-[8.5px] font-semibold tracking-wider opacity-60">
              {mod.code}
            </span>
            <span className="text-[9.5px] font-semibold tracking-tight">{mod.label}</span>
          </div>
        </Html>
      </Float>
    </group>
  );
}

function OrchestrationAssembly({ isDark, selectedId, onSelect }) {
  const rigRef = useRef();
  const ringARef = useRef();
  const ringBRef = useRef();
  const coreRef = useRef();

  useFrame(({ clock, pointer }, delta) => {
    const t = clock.getElapsedTime();
    if (rigRef.current) {
      rigRef.current.rotation.y = THREE.MathUtils.lerp(
        rigRef.current.rotation.y,
        pointer.x * 0.2 + t * 0.055,
        0.045
      );
      rigRef.current.rotation.x = THREE.MathUtils.lerp(
        rigRef.current.rotation.x,
        -pointer.y * 0.12 + 0.08,
        0.045
      );
    }
    if (ringARef.current) ringARef.current.rotation.z += delta * 0.14;
    if (ringBRef.current) {
      ringBRef.current.rotation.z -= delta * 0.1;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.12;
    }
  });

  const accent = isDark ? '#C8F169' : '#6A8320';
  const copper = isDark ? '#B87352' : '#A85F44';
  const body = isDark ? '#14191D' : '#243C35';
  const lineBase = isDark ? '#434C52' : '#A7A69C';

  return (
    <group ref={rigRef}>
      {/* Central Machined Orchestration Core (layered brushed housing + frosted glass chamber) */}
      <group ref={coreRef}>
        {/* Outer frosted glass shell */}
        <RoundedBox args={[1.18, 1.18, 1.18]} radius={0.18} smoothness={5}>
          <meshPhysicalMaterial
            color={isDark ? '#1E2A2A' : '#DCE4DF'}
            transmission={0.55}
            transparent
            opacity={isDark ? 0.58 : 0.72}
            roughness={0.18}
            metalness={0.1}
            thickness={1.2}
            ior={1.45}
          />
        </RoundedBox>
        {/* Solid anodized core chassis inside */}
        <RoundedBox args={[0.72, 0.72, 0.72]} radius={0.12} smoothness={4}>
          <meshStandardMaterial
            color={body}
            metalness={0.78}
            roughness={0.26}
          />
        </RoundedBox>
        {/* Equatorial copper data band */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.64, 0.022, 16, 64]} />
          <meshStandardMaterial color={copper} metalness={0.86} roughness={0.24} />
        </mesh>
        {/* Core heartbeat indicator */}
        <mesh position={[0, 0, 0.37]}>
          <boxGeometry args={[0.24, 0.045, 0.02]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.15} />
        </mesh>
      </group>

      {/* Precision Machined Gimbal Rings */}
      <mesh ref={ringARef} rotation={[Math.PI / 2.25, 0.28, 0]}>
        <torusGeometry args={[1.38, 0.014, 16, 96]} />
        <meshStandardMaterial color={isDark ? '#3F484F' : '#8A8C84'} metalness={0.88} roughness={0.24} />
      </mesh>
      <mesh ref={ringBRef} rotation={[Math.PI / 3.1, -0.45, 0.2]}>
        <torusGeometry args={[1.12, 0.012, 16, 96]} />
        <meshStandardMaterial color={copper} metalness={0.86} roughness={0.28} />
      </mesh>

      {/* Fine engineered leader paths + subtle directional signal pulses */}
      {MODULES.map((mod, i) => {
        const active = selectedId === mod.id;
        return (
          <group key={mod.id}>
            <Line
              points={[[0, 0, 0], mod.pos]}
              color={active ? accent : lineBase}
              lineWidth={active ? 1.6 : 1.0}
              transparent
              opacity={active ? 0.9 : 0.45}
            />
            <SignalPulse
              from={mod.role === 'trigger' ? mod.pos : [0, 0, 0]}
              to={mod.role === 'trigger' ? [0, 0, 0] : mod.pos}
              speed={0.22 + (i % 3) * 0.06}
              offset={i * 0.19}
              color={mod.role === 'doctor' ? copper : accent}
            />
            <PrecisionModule
              mod={mod}
              isDark={isDark}
              isActive={active}
              onSelect={(m) => onSelect?.(m)}
            />
          </group>
        );
      })}
    </group>
  );
}

class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function HeroFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="af-panel w-72 rounded-2xl p-6 text-center">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-af-copper">
          Engine Architecture
        </p>
        <p className="mt-2 font-display text-lg font-bold text-af-text">AutoFlow Core</p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-left font-mono text-[10px] text-af-muted">
          {MODULES.slice(0, 4).map((m) => (
            <div key={m.id} className="rounded border border-af-border bg-af-bg px-2 py-1.5">
              <span className="text-af-accent">{m.code}</span> {m.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HeroScene3D() {
  const { isDark } = useTheme();
  const [isMobile, setIsMobile] = useState(false);
  const [selected, setSelected] = useState(MODULES[0]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    setIsMobile(mq.matches);
    const listener = (e) => setIsMobile(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  if (isMobile) return <HeroFallback />;

  return (
    <div className="relative h-full w-full">
      <SceneErrorBoundary fallback={<HeroFallback />}>
        <Suspense fallback={<HeroFallback />}>
          <Canvas
            dpr={[1, 1.75]}
            camera={{ position: [0, 0.2, 6.1], fov: 40 }}
            gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
          >
            {/* Studio Softbox Environment Lighting (no harsh neon washes) */}
            <Environment resolution={256} frames={1}>
              <Lightformer form="rect" intensity={2.2} position={[4, 5, 4]} scale={[6, 4, 1]} color="#FFFFFF" />
              <Lightformer form="rect" intensity={1.4} position={[-5, 2, 2]} scale={[5, 3, 1]} color={isDark ? '#C8F169' : '#E7F0D6'} />
              <Lightformer form="rect" intensity={1.2} position={[2, -4, 3]} scale={[5, 3, 1]} color="#B87352" />
            </Environment>

            <ambientLight intensity={isDark ? 0.3 : 0.65} />
            <directionalLight position={[5, 7, 5]} intensity={1.15} color="#FFFFFF" />
            <directionalLight position={[-4, -2, -3]} intensity={0.4} color={isDark ? '#C8F169' : '#D9E4DC'} />

            <OrchestrationAssembly
              isDark={isDark}
              selectedId={selected?.id}
              onSelect={(mod) => setSelected(mod)}
            />

            <ContactShadows
              position={[0, -2.35, 0]}
              opacity={isDark ? 0.45 : 0.18}
              scale={9}
              blur={2.4}
              far={4}
              color={isDark ? '#000000' : '#202421'}
            />

            <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={Math.PI / 2.8} maxPolarAngle={Math.PI / 1.7} />
          </Canvas>
        </Suspense>
      </SceneErrorBoundary>

      {/* Crisp Inspector Readout Legend — identifies whichever 3D node is selected */}
      {selected && (
        <div className="af-panel-glass absolute bottom-3 left-4 right-4 flex items-center justify-between gap-3 rounded-lg px-3.5 py-2 sm:left-auto sm:right-4 sm:min-w-[270px]">
          <div className="min-w-0">
            <p className="font-mono text-[9px] font-semibold uppercase tracking-widest text-af-dim">
              {selected.code} • SELECTED MODULE
            </p>
            <p className="truncate font-display text-xs font-semibold text-af-text">
              {selected.label}{' '}
              <span className="font-mono text-[10px] font-normal text-af-muted">
                — {selected.meta}
              </span>
            </p>
          </div>
          <span className="h-2 w-2 shrink-0 rounded-full bg-af-accent" />
        </div>
      )}
    </div>
  );
}
