import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const THRUSTER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uMotion;
  uniform float uSeed;

  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Aleteo orgánico progresivo desde la boquilla (uv.y = 0) hacia la punta (uv.y = 1)
    float tipFactor = pow(uv.y, 1.35) * uMotion;
    float waveA = sin(uv.y * 8.0 - uTime * 14.0 + uSeed * 6.2831);
    float waveB = cos(uv.y * 6.5 - uTime * 10.5 + uSeed * 4.1);
    pos.x += waveA * 0.08 * tipFactor;
    pos.z += waveB * 0.08 * tipFactor;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vNormalDir = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const THRUSTER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uIntensity;
  uniform float uSeed;
  uniform float uCoreMix;
  uniform vec3 uColOuter;
  uniform vec3 uColMid;
  uniform vec3 uColHot;

  varying vec2 vUv;
  varying vec3 vNormalDir;
  varying vec3 vViewDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * noise2D(p);
      p *= 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Coordenadas radiales continuas para evitar costura en uv.x = 0/1
    float angle = vUv.x * 6.2831853;
    vec2 flowUv = vec2(sin(angle) * 1.4 + cos(angle) * 0.7, vUv.y * 3.8 - uTime * uSpeed);
    float turb = fbm(flowUv + vec2(uSeed * 7.3, 0.0));
    float detail = fbm(flowUv * 1.9 - vec2(0.0, uTime * uSpeed * 0.7));

    // Difuminado suave en los bordes laterales del cono (Fresnel invertido)
    float fresnel = pow(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 0.72);

    // Entrada pegada a la boquilla y desvanecimiento largo en la punta
    float baseFade = smoothstep(0.0, 0.09, vUv.y);
    float tipThreshold = 0.45 + turb * 0.55;
    float tipFade = 1.0 - smoothstep(0.18, tipThreshold, vUv.y);

    float flicker = 0.86 + 0.14 * sin(uTime * 19.0 + uSeed * 15.0);
    float energy = clamp((0.55 + turb * 0.45 + detail * 0.25) * tipFade * baseFade * fresnel, 0.0, 1.0);

    // Paleta configurable (fuego naranja o plasma azul/cian)
    vec3 colWhite = vec3(0.98, 0.99, 1.0);

    vec3 color = mix(uColOuter, uColMid, smoothstep(0.15, 0.55, energy));
    color = mix(color, uColHot, smoothstep(0.45, 0.85, energy + (1.0 - vUv.y) * 0.35));
    color = mix(color, colWhite, uCoreMix * smoothstep(0.25, 0.85, energy));

    float alpha = energy * uIntensity * flicker;
    if (alpha < 0.008) discard;

    gl_FragColor = vec4(color * (1.25 + uCoreMix * 0.65), alpha);
  }
`;

const PALETTES = {
  orange: {
    outer: '#bf1f3d',
    mid: '#ff6b0a',
    hot: '#ffe094',
    light: '#ff7a29',
  },
  blue: {
    outer: '#1b4de0',
    mid: '#29c4ff',
    hot: '#c9f6ff',
    light: '#4dc9ff',
  },
};

export function ThrusterPlume({
  direction = [0, 1, 0],
  offset = [0, 0, 0],
  radius = 0.8,
  length = 3.2,
  seed = 0.15,
  palette = 'orange',
  isRunning = false,
  reducedMotion = false,
  showLight = true,
}) {
  const paletteColors = PALETTES[palette] ?? PALETTES.orange;
  const outerMeshRef = useRef(null);
  const innerMeshRef = useRef(null);
  const lightRef = useRef(null);
  const timeRef = useRef(seed * 10);

  const orientation = useMemo(() => {
    const dir = new THREE.Vector3(...direction).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }, [direction]);

  const outerGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(radius * 0.14, radius, length, 24, 16, true);
    geo.translate(0, length / 2, 0);
    return geo;
  }, [radius, length]);

  const innerGeo = useMemo(() => {
    const innerR = radius * 0.52;
    const innerL = length * 0.56;
    const geo = new THREE.CylinderGeometry(innerR * 0.12, innerR, innerL, 20, 12, true);
    geo.translate(0, innerL / 2, 0);
    return geo;
  }, [radius, length]);

  const outerMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: THRUSTER_VERTEX_SHADER,
        fragmentShader: THRUSTER_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: 3.4 },
          uIntensity: { value: 0.9 },
          uMotion: { value: 1 },
          uSeed: { value: seed },
          uCoreMix: { value: 0.15 },
          uColOuter: { value: new THREE.Color(paletteColors.outer) },
          uColMid: { value: new THREE.Color(paletteColors.mid) },
          uColHot: { value: new THREE.Color(paletteColors.hot) },
        },
      }),
    [seed, paletteColors]
  );

  const innerMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: THRUSTER_VERTEX_SHADER,
        fragmentShader: THRUSTER_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: 4.8 },
          uIntensity: { value: 1.05 },
          uMotion: { value: 0.65 },
          uSeed: { value: seed + 0.37 },
          uCoreMix: { value: 0.85 },
          uColOuter: { value: new THREE.Color(paletteColors.outer) },
          uColMid: { value: new THREE.Color(paletteColors.mid) },
          uColHot: { value: new THREE.Color(paletteColors.hot) },
        },
      }),
    [seed, paletteColors]
  );

  useEffect(() => {
    return () => {
      outerGeo.dispose();
      innerGeo.dispose();
      outerMat.dispose();
      innerMat.dispose();
    };
  }, [outerGeo, innerGeo, outerMat, innerMat]);

  useFrame((_, delta) => {
    const damp = 1 - Math.exp(-5 * delta);
    const activeFactor = isRunning ? 1.0 : 0.68;

    if (!reducedMotion) {
      timeRef.current += delta * (isRunning ? 1.15 : 0.72);
    }

    outerMat.uniforms.uTime.value = timeRef.current;
    innerMat.uniforms.uTime.value = timeRef.current;

    outerMat.uniforms.uMotion.value = reducedMotion ? 0 : activeFactor;
    innerMat.uniforms.uMotion.value = reducedMotion ? 0 : activeFactor * 0.65;

    const targetOuterInt = isRunning ? 0.95 : 0.72;
    const targetInnerInt = isRunning ? 1.1 : 0.85;
    outerMat.uniforms.uIntensity.value = THREE.MathUtils.lerp(
      outerMat.uniforms.uIntensity.value,
      targetOuterInt,
      damp
    );
    innerMat.uniforms.uIntensity.value = THREE.MathUtils.lerp(
      innerMat.uniforms.uIntensity.value,
      targetInnerInt,
      damp
    );

    const targetLenScale = isRunning ? 1.05 : 0.76;
    if (outerMeshRef.current) {
      outerMeshRef.current.scale.y = THREE.MathUtils.lerp(
        outerMeshRef.current.scale.y,
        targetLenScale,
        damp
      );
    }
    if (innerMeshRef.current) {
      innerMeshRef.current.scale.y = THREE.MathUtils.lerp(
        innerMeshRef.current.scale.y,
        targetLenScale,
        damp
      );
    }

    if (lightRef.current) {
      const flicker = reducedMotion
        ? 1
        : 0.9 + 0.1 * Math.sin(timeRef.current * 14.0 + seed * 8.0);
      const targetLight = (isRunning ? 3.2 : 1.9) * flicker;
      lightRef.current.intensity = THREE.MathUtils.lerp(
        lightRef.current.intensity,
        targetLight,
        damp
      );
    }
  });

  return (
    <group position={offset} quaternion={orientation}>
      <mesh ref={outerMeshRef} geometry={outerGeo} material={outerMat} renderOrder={4} />
      <mesh ref={innerMeshRef} geometry={innerGeo} material={innerMat} renderOrder={5} />
      {showLight && (
        <pointLight
          ref={lightRef}
          position={[0, length * 0.28, 0]}
          color={paletteColors.light}
          intensity={2.2}
          distance={6.5}
          decay={2}
        />
      )}
    </group>
  );
}

const GREEN_RING_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GREEN_RING_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSeed;

  varying vec2 vUv;

  void main() {
    // Onda orbital suave recorriendo la circunferencia del anillo
    float angle = vUv.x * 6.2831853;
    float pulse = 0.65 + 0.35 * sin(angle * 2.0 - uTime * 2.6 + uSeed * 6.2831);
    float shimmer = 0.8 + 0.2 * sin(angle * 5.0 + uTime * 3.8);

    vec3 colOuter = vec3(0.07, 0.72, 0.45);
    vec3 colMid   = vec3(0.39, 1.0, 0.75);
    vec3 colCore  = vec3(0.91, 1.0, 0.96);

    vec3 color = mix(colOuter, colMid, pulse);
    color = mix(color, colCore, smoothstep(0.65, 1.0, pulse * shimmer) * 0.7);

    float alpha = clamp(uOpacity * (0.68 + 0.32 * pulse * shimmer), 0.0, 1.0);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(color * 1.35, alpha);
  }
`;

/**
 * Propulsor calmado de anillos verdes (para fx_thruster_05):
 * aro principal brillante + 3 anillos expansivos suaves avanzando en la dirección del empuje.
 */
export function GreenRingThruster({
  direction = [0, 1, 0],
  offset = [0, 0, 0],
  radius = 2.6,
  length = 8.5,
  seed = 0.4,
  isRunning = false,
  reducedMotion = false,
  showLight = true,
}) {
  const driftRefs = useRef([]);
  const lightRef = useRef(null);
  const timeRef = useRef(seed * 6);

  const orientation = useMemo(() => {
    const dir = new THREE.Vector3(...direction).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }, [direction]);

  const coreGeo = useMemo(
    () => new THREE.TorusGeometry(radius, radius * 0.14, 14, 40),
    [radius]
  );

  const driftGeo = useMemo(
    () => new THREE.TorusGeometry(radius, radius * 0.085, 12, 36),
    [radius]
  );

  const coreMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GREEN_RING_VERTEX_SHADER,
        fragmentShader: GREEN_RING_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.9 },
          uSeed: { value: seed },
        },
      }),
    [seed]
  );

  const driftMats = useMemo(
    () =>
      [0, 1, 2].map(
        (idx) =>
          new THREE.ShaderMaterial({
            vertexShader: GREEN_RING_VERTEX_SHADER,
            fragmentShader: GREEN_RING_FRAGMENT_SHADER,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            uniforms: {
              uTime: { value: 0 },
              uOpacity: { value: 0.5 },
              uSeed: { value: seed + idx * 0.33 },
            },
          })
      ),
    [seed]
  );

  useEffect(() => {
    return () => {
      coreGeo.dispose();
      driftGeo.dispose();
      coreMat.dispose();
      driftMats.forEach((m) => m.dispose());
    };
  }, [coreGeo, driftGeo, coreMat, driftMats]);

  useFrame((_, delta) => {
    if (!reducedMotion) {
      timeRef.current += delta * (isRunning ? 1.15 : 0.72);
    }

    coreMat.uniforms.uTime.value = timeRef.current;
    coreMat.uniforms.uOpacity.value = isRunning ? 0.92 : 0.74;

    driftMats.forEach((mat, idx) => {
      mat.uniforms.uTime.value = timeRef.current;
      const cycle = reducedMotion
        ? (idx + 0.5) / 3
        : (timeRef.current * 0.34 + idx / 3) % 1;

      const mesh = driftRefs.current[idx];
      if (mesh) {
        mesh.position.y = cycle * length;
        const s = THREE.MathUtils.lerp(0.85, 1.38, cycle);
        mesh.scale.set(s, s, 1);
      }

      const fade = Math.sin(cycle * Math.PI);
      mat.uniforms.uOpacity.value = fade * (isRunning ? 0.72 : 0.52);
    });

    if (lightRef.current) {
      const breath = reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(timeRef.current * 2.2);
      lightRef.current.intensity = (isRunning ? 3.2 : 2.1) * breath;
    }
  });

  return (
    <group position={offset} quaternion={orientation}>
      {/* Aro principal en la boquilla */}
      <mesh
        geometry={coreGeo}
        material={coreMat}
        rotation={[Math.PI / 2, 0, 0]}
        renderOrder={4}
      />

      {/* 3 anillos expansivos suaves */}
      {[0, 1, 2].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            driftRefs.current[idx] = el;
          }}
          geometry={driftGeo}
          material={driftMats[idx]}
          rotation={[Math.PI / 2, 0, 0]}
          renderOrder={4}
        />
      ))}

      {showLight && (
        <pointLight
          ref={lightRef}
          position={[0, radius * 0.35, 0]}
          color="#45f5a8"
          intensity={2.4}
          distance={14}
          decay={2}
        />
      )}
    </group>
  );
}
