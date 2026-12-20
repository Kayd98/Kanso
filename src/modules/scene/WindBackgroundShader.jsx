import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const WIND_VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  attribute float aSpeed;

  uniform float uTime;
  uniform float uMotion;

  varying vec2 vUv;
  varying float vPhase;
  varying float vSpeed;

  void main() {
    vUv = uv;
    vPhase = aPhase;
    vSpeed = aSpeed;

    vec3 pos = position;
    float wave = sin(uv.x * 7.5 - uTime * (1.2 + aSpeed * 0.5) + aPhase * 6.2831);
    pos.y += wave * 0.14 * uMotion * sin(uv.x * 3.14159);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const WIND_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uFlowSpeed;

  varying vec2 vUv;
  varying float vPhase;
  varying float vSpeed;

  void main() {
    // Suavizado en los bordes transversales de cada estela
    float crossMask = pow(sin(vUv.y * 3.14159265), 1.6);

    // Suavizado en entrada y salida del arco
    float endMask = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);

    // Pulso viajero con cabeza suave y cola larga
    float t = fract(vUv.x * 1.25 - uTime * uFlowSpeed * vSpeed + vPhase);
    float head = smoothstep(0.55, 0.92, t) * (1.0 - smoothstep(0.92, 1.0, t));
    float tail = smoothstep(0.12, 0.85, t) * 0.55;
    float streak = max(head, tail);

    float alpha = crossMask * endMask * streak * uOpacity;
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(uColor, alpha);
  }
`;

function createWindRibbonsGeometry() {
  const ribbonCount = 18;
  const segments = 38;

  const positions = [];
  const uvs = [];
  const phases = [];
  const speeds = [];
  const indices = [];

  let vertexOffset = 0;

  // Semilla determinista para distribuir las ráfagas con armonía
  const pseudoRand = (seed) => {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  for (let r = 0; r < ribbonCount; r++) {
    const r1 = pseudoRand(r + 1);
    const r2 = pseudoRand(r + 21);
    const r3 = pseudoRand(r + 43);
    const r4 = pseudoRand(r + 67);

    const radius = 6.8 + r1 * 8.2;
    const baseAngle = -Math.PI * 0.85 + r2 * Math.PI * 1.4;
    const arcSpan = 0.65 + r3 * 0.7;
    const baseY = 0.6 + r4 * 6.0;
    const halfWidth = 0.045 + r3 * 0.055;
    const phase = r1;
    const speed = 0.72 + r2 * 0.62;

    const controlPoints = [];
    for (let p = 0; p < 5; p++) {
      const f = p / 4;
      const angle = baseAngle + f * arcSpan;
      const radialDrift = Math.sin(f * Math.PI) * (0.8 - r4 * 1.4);
      const rad = radius + radialDrift;
      const y = baseY + Math.sin(f * Math.PI * 1.5 + r3 * 3.0) * 0.55;
      controlPoints.push(
        new THREE.Vector3(Math.cos(angle) * rad, y, Math.sin(angle) * rad)
      );
    }

    const curve = new THREE.CatmullRomCurve3(controlPoints);
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const pt = curve.getPoint(u);
      const tangent = curve.getTangent(u).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize();

      // Ensanchamiento suave en el centro de la cinta
      const widthScale = Math.sin(u * Math.PI) * 0.75 + 0.25;
      const offset = side.multiplyScalar(halfWidth * widthScale);

      const topPt = pt.clone().add(new THREE.Vector3(offset.x * 0.35, halfWidth * widthScale, offset.z * 0.35));
      const botPt = pt.clone().sub(new THREE.Vector3(offset.x * 0.35, halfWidth * widthScale, offset.z * 0.35));

      positions.push(topPt.x, topPt.y, topPt.z);
      positions.push(botPt.x, botPt.y, botPt.z);

      uvs.push(u, 1);
      uvs.push(u, 0);

      phases.push(phase, phase);
      speeds.push(speed, speed);

      if (i < segments) {
        const a = vertexOffset + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    vertexOffset += (segments + 1) * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  geometry.setAttribute('aSpeed', new THREE.Float32BufferAttribute(speeds, 1));
  geometry.setIndex(indices);
  return geometry;
}

function sampleWindColor(out, cNight, cDawn, cDay, t, scratch) {
  if (t <= 0.5) {
    out.set(cNight);
    scratch.set(cDawn);
    return out.lerp(scratch, t * 2);
  }
  out.set(cDawn);
  scratch.set(cDay);
  return out.lerp(scratch, (t - 0.5) * 2);
}

export function WindBackgroundShader({
  dayCycle,
  progress,
  ambience,
  isRunning,
  reducedMotion = false,
}) {
  const clockAccumRef = useRef(0);
  const scratchRef = useRef({
    targetColor: new THREE.Color(),
    temp: new THREE.Color(),
  });

  const geometry = useMemo(() => createWindRibbonsGeometry(), []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: WIND_VERTEX_SHADER,
        fragmentShader: WIND_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(dayCycle.night.windColor) },
          uOpacity: { value: 0.28 },
          uFlowSpeed: { value: 0.22 },
          uMotion: { value: 1 },
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    const damp = 1 - Math.exp(-3.5 * delta);
    const t = Math.min(1, Math.max(0, progress));
    const { night, dawn, day } = dayCycle;

    sampleWindColor(
      scratchRef.current.targetColor,
      night.windColor,
      dawn.windColor,
      day.windColor,
      t,
      scratchRef.current.temp
    );
    material.uniforms.uColor.value.lerp(scratchRef.current.targetColor, damp);

    const isWindAmbience = ambience === 'subtle-wind';
    const baseOpacity = isWindAmbience ? 0.42 : 0.26;
    const targetOpacity = reducedMotion
      ? baseOpacity * 0.45
      : baseOpacity * (isRunning ? 1.0 : 0.72);

    const targetFlow = reducedMotion
      ? 0
      : (isWindAmbience ? 0.3 : 0.2) * (isRunning ? 1.0 : 0.65);

    material.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      material.uniforms.uOpacity.value,
      targetOpacity,
      damp
    );
    material.uniforms.uFlowSpeed.value = THREE.MathUtils.lerp(
      material.uniforms.uFlowSpeed.value,
      targetFlow,
      damp
    );
    material.uniforms.uMotion.value = THREE.MathUtils.lerp(
      material.uniforms.uMotion.value,
      reducedMotion ? 0 : 1,
      damp
    );

    if (!reducedMotion) {
      clockAccumRef.current += delta;
      material.uniforms.uTime.value = clockAccumRef.current;
    }
  });

  return <mesh geometry={geometry} material={material} renderOrder={2} />;
}
