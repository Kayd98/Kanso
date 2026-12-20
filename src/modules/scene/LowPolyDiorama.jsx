import { useEffect, useMemo, useRef } from 'react';
import { Sparkles } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { PhaseGroup } from './PhaseGroup';

function LowPolyTree({ position, scale = 1, canopyMat, trunkMat, variant = 'round' }) {
  return (
    <group position={position} scale={scale}>
      {/* Pivote en y=0 a ras de suelo para que brote hacia arriba */}
      <mesh position={[0, 0.32, 0]} material={trunkMat} castShadow receiveShadow>
        <cylinderGeometry args={[0.07, 0.11, 0.64, 6]} />
      </mesh>
      {variant === 'pine' ? (
        <>
          <mesh position={[0, 0.85, 0]} material={canopyMat} castShadow receiveShadow>
            <coneGeometry args={[0.48, 0.78, 6]} />
          </mesh>
          <mesh position={[0, 1.28, 0]} material={canopyMat} castShadow receiveShadow>
            <coneGeometry args={[0.35, 0.62, 6]} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, 0.92, 0]} material={canopyMat} castShadow receiveShadow>
          <icosahedronGeometry args={[0.45, 0]} />
        </mesh>
      )}
    </group>
  );
}

function LowPolyRock({ position, scale = [1, 1, 1], rotation = [0, 0, 0], rockMat }) {
  return (
    <mesh
      position={[position[0], position[1] + 0.14 * scale[1], position[2]]}
      scale={scale}
      rotation={rotation}
      material={rockMat}
      castShadow
      receiveShadow
    >
      <dodecahedronGeometry args={[0.26, 0]} />
    </mesh>
  );
}

function Lantern({ position, trunkMat, glowMat }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} material={trunkMat} castShadow>
        <cylinderGeometry args={[0.04, 0.055, 0.5, 6]} />
      </mesh>
      <mesh position={[0, 0.54, 0]} material={glowMat}>
        <octahedronGeometry args={[0.11, 0]} />
      </mesh>
    </group>
  );
}

export function LowPolyDiorama({
  scenarioConfig,
  progress,
  phase,
  isRunning,
  reducedMotion = false,
}) {
  const dioramaRef = useRef(null);
  const sanctuaryLightRef = useRef(null);

  // Materiales compartidos actualizados con GSAP al cambiar de escenario
  const materials = useMemo(
    () => ({
      terrain: new THREE.MeshStandardMaterial({
        color: scenarioConfig.terrain,
        flatShading: true,
        roughness: 0.92,
      }),
      terrainUnder: new THREE.MeshStandardMaterial({
        color: scenarioConfig.terrainUnder,
        flatShading: true,
        roughness: 0.95,
      }),
      path: new THREE.MeshStandardMaterial({
        color: scenarioConfig.path,
        flatShading: true,
        roughness: 0.88,
      }),
      mountainFar: new THREE.MeshStandardMaterial({
        color: scenarioConfig.mountainFar,
        flatShading: true,
        roughness: 0.94,
      }),
      mountainNear: new THREE.MeshStandardMaterial({
        color: scenarioConfig.mountainNear,
        flatShading: true,
        roughness: 0.92,
      }),
      water: new THREE.MeshStandardMaterial({
        color: scenarioConfig.water,
        flatShading: true,
        roughness: 0.24,
        metalness: 0.12,
      }),
      canopy: new THREE.MeshStandardMaterial({
        color: scenarioConfig.treeCanopy,
        flatShading: true,
        roughness: 0.88,
      }),
      canopyAlt: new THREE.MeshStandardMaterial({
        color: scenarioConfig.treeCanopyAlt,
        flatShading: true,
        roughness: 0.86,
      }),
      trunk: new THREE.MeshStandardMaterial({
        color: scenarioConfig.treeTrunk,
        flatShading: true,
        roughness: 0.92,
      }),
      rock: new THREE.MeshStandardMaterial({
        color: scenarioConfig.rock,
        flatShading: true,
        roughness: 0.94,
      }),
      structure: new THREE.MeshStandardMaterial({
        color: scenarioConfig.structure,
        flatShading: true,
        roughness: 0.84,
      }),
      structureRoof: new THREE.MeshStandardMaterial({
        color: scenarioConfig.structureRoof,
        flatShading: true,
        roughness: 0.78,
      }),
      glow: new THREE.MeshStandardMaterial({
        color: scenarioConfig.accentGlow,
        emissive: scenarioConfig.accentGlow,
        emissiveIntensity: scenarioConfig.emissiveIntensity,
        flatShading: true,
        roughness: 0.4,
      }),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Limpiar materiales al desmontar
  useEffect(() => {
    return () => {
      Object.values(materials).forEach((mat) => mat.dispose());
    };
  }, [materials]);

  // Transición suave de paleta con GSAP cuando cambia el escenario
  useEffect(() => {
    const duration = 0.85;
    const pairs = [
      [materials.terrain.color, scenarioConfig.terrain],
      [materials.terrainUnder.color, scenarioConfig.terrainUnder],
      [materials.path.color, scenarioConfig.path],
      [materials.mountainFar.color, scenarioConfig.mountainFar],
      [materials.mountainNear.color, scenarioConfig.mountainNear],
      [materials.water.color, scenarioConfig.water],
      [materials.canopy.color, scenarioConfig.treeCanopy],
      [materials.canopyAlt.color, scenarioConfig.treeCanopyAlt],
      [materials.trunk.color, scenarioConfig.treeTrunk],
      [materials.rock.color, scenarioConfig.rock],
      [materials.structure.color, scenarioConfig.structure],
      [materials.structureRoof.color, scenarioConfig.structureRoof],
      [materials.glow.color, scenarioConfig.accentGlow],
      [materials.glow.emissive, scenarioConfig.accentGlow],
    ];

    const tweens = pairs.map(([colorObj, hex]) => {
      const target = new THREE.Color(hex);
      return gsap.to(colorObj, {
        r: target.r,
        g: target.g,
        b: target.b,
        duration,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    });

    tweens.push(
      gsap.to(materials.glow, {
        emissiveIntensity: scenarioConfig.emissiveIntensity,
        duration,
        ease: 'power2.out',
        overwrite: 'auto',
      })
    );

    return () => {
      tweens.forEach((t) => t.kill());
    };
  }, [materials, scenarioConfig]);

  // Respiración muy sutil del diorama y luz cálida del refugio en fase 3+
  useFrame((state, delta) => {
    if (dioramaRef.current) {
      if (reducedMotion) {
        dioramaRef.current.position.y = 0;
      } else {
        const speed = isRunning ? 0.55 : 0.18;
        const amp = isRunning ? 0.045 : 0.015;
        dioramaRef.current.position.y = Math.sin(state.clock.elapsedTime * speed) * amp;
      }
    }

    if (sanctuaryLightRef.current) {
      const targetIntensity = phase >= 3 ? (isRunning ? 1.45 : 0.85) : 0;
      const damp = 1 - Math.exp(-3 * delta);
      sanctuaryLightRef.current.intensity = THREE.MathUtils.lerp(
        sanctuaryLightRef.current.intensity,
        targetIntensity,
        damp
      );
    }
  });

  return (
    <group ref={dioramaRef}>
      {/* =========================================================
          FASE 0 — base_terrain (siempre visible)
         ========================================================= */}
      <group name="base_terrain">
        {/* Meseta superior low-poly */}
        <mesh position={[0, -0.22, 0]} material={materials.terrain} receiveShadow>
          <cylinderGeometry args={[5.4, 4.9, 0.44, 9]} />
        </mesh>

        {/* Base rocosa inferior facetada */}
        <mesh position={[0, -1.15, 0]} material={materials.terrainUnder}>
          <coneGeometry args={[4.85, 1.5, 9]} />
        </mesh>

        {/* Montañas icónicas en forma de V/M al fondo (fiel al wireframe) */}
        <mesh
          position={[-2.1, 1.85, -2.55]}
          rotation={[0, 0.4, 0]}
          material={materials.mountainFar}
          castShadow
          receiveShadow
        >
          <coneGeometry args={[2.15, 3.7, 5]} />
        </mesh>
        <mesh
          position={[1.95, 1.65, -2.65]}
          rotation={[0, -0.35, 0]}
          material={materials.mountainFar}
          castShadow
          receiveShadow
        >
          <coneGeometry args={[2.05, 3.3, 5]} />
        </mesh>

        {/* Colinas medias laterales */}
        <mesh
          position={[-3.15, 0.88, -0.95]}
          rotation={[0, 0.7, 0]}
          material={materials.mountainNear}
          castShadow
          receiveShadow
        >
          <coneGeometry args={[1.45, 1.76, 6]} />
        </mesh>
        <mesh
          position={[3.1, 0.72, -1.25]}
          rotation={[0, 0.2, 0]}
          material={materials.mountainNear}
          castShadow
          receiveShadow
        >
          <coneGeometry args={[1.35, 1.44, 6]} />
        </mesh>

        {/* Sendero / terraza diagonal al frente */}
        <mesh
          position={[0.75, 0.015, 1.65]}
          rotation={[0, -0.42, 0]}
          material={materials.path}
          receiveShadow
        >
          <boxGeometry args={[1.45, 0.04, 4.3]} />
        </mesh>
      </group>

      {/* =========================================================
          FASE 1 — Primeros brotes (25%+)
         ========================================================= */}
      <PhaseGroup name="phase_1" phaseIndex={1} currentPhase={phase}>
        {/* Piedras del camino */}
        <LowPolyRock position={[0.1, 0, 2.7]} scale={[0.9, 0.35, 0.7]} rockMat={materials.rock} />
        <LowPolyRock position={[0.45, 0, 1.95]} scale={[0.85, 0.32, 0.65]} rockMat={materials.rock} />
        <LowPolyRock position={[0.8, 0, 1.2]} scale={[0.8, 0.3, 0.65]} rockMat={materials.rock} />

        {/* Grupo de rocas cerca de la colina izquierda */}
        <LowPolyRock
          position={[-2.15, 0, 1.2]}
          scale={[1.4, 0.95, 1.2]}
          rotation={[0.1, 0.4, 0]}
          rockMat={materials.rock}
        />
        <LowPolyRock
          position={[-1.72, 0, 1.45]}
          scale={[0.85, 0.65, 0.8]}
          rotation={[0, 1.1, 0.1]}
          rockMat={materials.rock}
        />

        {/* Primeros brotes de árboles */}
        <LowPolyTree
          position={[-2.45, 0, 0.35]}
          scale={0.78}
          canopyMat={materials.canopy}
          trunkMat={materials.trunk}
        />
        <LowPolyTree
          position={[-1.55, 0, 0.72]}
          scale={0.68}
          canopyMat={materials.canopyAlt}
          trunkMat={materials.trunk}
        />
        <LowPolyTree
          position={[-0.95, 0, 2.1]}
          scale={0.62}
          canopyMat={materials.canopy}
          trunkMat={materials.trunk}
          variant="pine"
        />
      </PhaseGroup>

      {/* =========================================================
          FASE 2 — Crecimiento y agua (50%+)
         ========================================================= */}
      <PhaseGroup name="phase_2" phaseIndex={2} currentPhase={phase}>
        {/* Estanque sereno low-poly */}
        <mesh position={[-1.35, 0.02, -0.35]} material={materials.water} receiveShadow>
          <cylinderGeometry args={[1.18, 1.26, 0.05, 7]} />
        </mesh>

        {/* Árboles medianos en el valle */}
        <LowPolyTree
          position={[-2.9, 0, -0.45]}
          scale={1.0}
          canopyMat={materials.canopyAlt}
          trunkMat={materials.trunk}
          variant="pine"
        />
        <LowPolyTree
          position={[-0.25, 0, -1.25]}
          scale={0.95}
          canopyMat={materials.canopy}
          trunkMat={materials.trunk}
        />
        <LowPolyTree
          position={[2.55, 0, 0.85]}
          scale={0.92}
          canopyMat={materials.canopyAlt}
          trunkMat={materials.trunk}
          variant="pine"
        />

        {/* Pequeñas rocas junto al estanque */}
        <LowPolyRock
          position={[-0.35, 0, -0.15]}
          scale={[0.85, 0.6, 0.8]}
          rockMat={materials.rock}
        />
      </PhaseGroup>

      {/* =========================================================
          FASE 3 — Refugio y vida (75%+)
         ========================================================= */}
      <PhaseGroup name="phase_3" phaseIndex={3} currentPhase={phase}>
        {/* Pequeño santuario / pabellón minimalista low-poly */}
        <group position={[1.75, 0, -0.45]} rotation={[0, -0.55, 0]}>
          {/* Base */}
          <mesh position={[0, 0.08, 0]} material={materials.rock} castShadow receiveShadow>
            <boxGeometry args={[1.35, 0.16, 1.15]} />
          </mesh>
          {/* Cuerpo */}
          <mesh position={[0, 0.52, 0]} material={materials.structure} castShadow receiveShadow>
            <boxGeometry args={[1.05, 0.72, 0.88]} />
          </mesh>
          {/* Tejado piramidal */}
          <mesh
            position={[0, 1.12, 0]}
            rotation={[0, Math.PI / 4, 0]}
            material={materials.structureRoof}
            castShadow
          >
            <coneGeometry args={[0.92, 0.52, 4]} />
          </mesh>
          {/* Ventana cálida / neón */}
          <mesh position={[0, 0.52, 0.45]} material={materials.glow}>
            <boxGeometry args={[0.32, 0.28, 0.04]} />
          </mesh>

          <pointLight
            ref={sanctuaryLightRef}
            position={[0, 0.65, 0.95]}
            color={scenarioConfig.accentGlow}
            intensity={0}
            distance={4.5}
          />
        </group>

        {/* Árboles altos que enmarcan el refugio */}
        <LowPolyTree
          position={[2.85, 0, -0.1]}
          scale={1.18}
          canopyMat={materials.canopy}
          trunkMat={materials.trunk}
        />
        <LowPolyTree
          position={[0.75, 0, -1.65]}
          scale={1.12}
          canopyMat={materials.canopyAlt}
          trunkMat={materials.trunk}
          variant="pine"
        />
      </PhaseGroup>

      {/* =========================================================
          FASE 4 — Plenitud y atmósfera viva (100%)
         ========================================================= */}
      <PhaseGroup name="phase_4" phaseIndex={4} currentPhase={phase}>
        {/* Faroles a lo largo del sendero */}
        <Lantern position={[1.3, 0, 2.35]} trunkMat={materials.trunk} glowMat={materials.glow} />
        <Lantern position={[1.45, 0, 0.65]} trunkMat={materials.trunk} glowMat={materials.glow} />
        <Lantern position={[-0.55, 0, 0.35]} trunkMat={materials.trunk} glowMat={materials.glow} />

        {/* Pequeños brotes luminosos / flores en el claro */}
        <mesh position={[-1.95, 0.12, 2.05]} material={materials.glow}>
          <octahedronGeometry args={[0.12, 0]} />
        </mesh>
        <mesh position={[2.25, 0.12, 1.75]} material={materials.glow}>
          <octahedronGeometry args={[0.1, 0]} />
        </mesh>

        {/* Partículas ambientales suaves */}
        <Sparkles
          count={26}
          scale={[7.5, 2.8, 7.5]}
          position={[0, 1.6, 0]}
          size={2.4 + progress * 0.8}
          speed={reducedMotion ? 0 : isRunning ? 0.32 : 0.1}
          opacity={0.75}
          color={scenarioConfig.particleColor}
        />
      </PhaseGroup>
    </group>
  );
}
