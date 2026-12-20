import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const NEBULA_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);

    return mix(nxy0, nxy1, f.z);
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 3; i++) {
      v += a * noise3D(p);
      p *= 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    vec3 drift = vec3(uTime * 0.018, uTime * 0.008, -uTime * 0.025);

    float n1 = fbm(dir * 2.6 + drift);
    float n2 = fbm(dir * 3.8 - drift * 0.7 + vec3(4.2, 1.7, 2.5));

    // Banda galáctica suave inclinada cruzando el cielo
    float band = exp(-pow((dir.y + dir.x * 0.28) * 2.3, 2.0));
    float cloudCyan = smoothstep(0.42, 0.82, n1) * band;
    float cloudMagenta = smoothstep(0.46, 0.86, n2) * (0.45 + 0.55 * band);

    vec3 colIndigo  = vec3(0.18, 0.16, 0.45);
    vec3 colCyan    = vec3(0.22, 0.82, 0.92);
    vec3 colMagenta = vec3(0.85, 0.36, 0.77);

    vec3 col = colIndigo * (0.25 * band) + colCyan * cloudCyan * 0.7 + colMagenta * cloudMagenta * 0.65;
    float alpha = clamp((cloudCyan + cloudMagenta) * 0.55 + band * 0.1, 0.0, 1.0) * uOpacity;

    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const STARDUST_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;

  uniform float uDrift;
  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vColor = aColor;

    vec3 pos = position;
    // Deriva suave hacia +Z (opuesto al avance de la nave, acorde a los propulsores azules)
    float speedFactor = 0.65 + aSeed * 0.85;
    float wrappedZ = mod(pos.z + uDrift * speedFactor + 34.0, 68.0) - 34.0;
    pos.z = wrappedZ;

    // Suave flotación vertical imperceptible
    pos.y += sin(uTime * 0.7 + aSeed * 20.0) * 0.25;

    // Desvanecimiento suave al entrar y salir de los extremos ±34
    float edgeFade = smoothstep(-34.0, -22.0, wrappedZ) * (1.0 - smoothstep(22.0, 34.0, wrappedZ));
    float twinkle = 0.72 + 0.28 * sin(uTime * 1.9 + aSeed * 35.0);
    vAlpha = edgeFade * twinkle;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (26.0 / max(1.0, -mvPos.z)), 1.5, 9.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STARDUST_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    float glow = smoothstep(0.5, 0.04, dist);
    float core = smoothstep(0.22, 0.0, dist);
    float alpha = (glow * 0.72 + core * 0.5) * vAlpha * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

function createStardustGeometry(count = 230) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color('#eef6ff'), // blanco estrella
    new THREE.Color('#8ef2ff'), // cian suave
    new THREE.Color('#f0a8e6'), // lavanda / rosa
    new THREE.Color('#ffe8b8'), // oro pálido
  ];

  const pseudoRand = (seed) => {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  let idx = 0;
  let attempt = 0;
  while (idx < count && attempt < count * 4) {
    attempt += 1;
    const rx = pseudoRand(attempt * 1.13);
    const ry = pseudoRand(attempt * 2.41);
    const rz = pseudoRand(attempt * 3.79);
    const rs = pseudoRand(attempt * 5.07);
    const rc = pseudoRand(attempt * 7.19);

    const x = (rx * 2 - 1) * 28;
    const y = ry * 36 - 14;
    const z = (rz * 2 - 1) * 34;

    // Dejar un corredor despejado alrededor del restaurante para no atravesar el interior
    const coreDist = Math.hypot(x, y * 0.75);
    if (coreDist < 6.8) continue;

    positions[idx * 3] = x;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = z;

    sizes[idx] = 1.6 + rs * 2.8;
    seeds[idx] = rs;

    const c = palette[Math.floor(rc * palette.length) % palette.length];
    colors[idx * 3] = c.r;
    colors[idx * 3 + 1] = c.g;
    colors[idx * 3 + 2] = c.b;

    idx += 1;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions.slice(0, idx * 3), 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes.slice(0, idx), 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds.slice(0, idx), 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors.slice(0, idx * 3), 3));
  return geometry;
}

export function SpaceBackgroundShader({
  progress = 0,
  isRunning = false,
  reducedMotion = false,
}) {
  const driftRef = useRef(0);
  const timeRef = useRef(0);

  const dustGeo = useMemo(() => createStardustGeometry(230), []);

  const nebulaMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: NEBULA_VERTEX_SHADER,
        fragmentShader: NEBULA_FRAGMENT_SHADER,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.48 },
        },
      }),
    []
  );

  const dustMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STARDUST_VERTEX_SHADER,
        fragmentShader: STARDUST_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uDrift: { value: 0 },
          uTime: { value: 0 },
          uOpacity: { value: 0.78 },
          uPixelRatio: {
            value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
          },
        },
      }),
    []
  );

  useEffect(() => {
    return () => {
      dustGeo.dispose();
      nebulaMat.dispose();
      dustMat.dispose();
    };
  }, [dustGeo, nebulaMat, dustMat]);

  useFrame((_, delta) => {
    const damp = 1 - Math.exp(-3.2 * delta);

    if (!reducedMotion) {
      timeRef.current += delta;
      const driftSpeed = isRunning ? 2.4 : 0.65;
      driftRef.current += delta * driftSpeed;
    }

    nebulaMat.uniforms.uTime.value = timeRef.current;
    dustMat.uniforms.uTime.value = timeRef.current;
    dustMat.uniforms.uDrift.value = driftRef.current;

    // Nebulosa más vibrante de noche/alba y delicada de día
    const targetNebulaOpacity = THREE.MathUtils.lerp(0.54, 0.2, progress);
    nebulaMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      nebulaMat.uniforms.uOpacity.value,
      targetNebulaOpacity,
      damp
    );

    const targetDustOpacity = reducedMotion
      ? 0.55
      : THREE.MathUtils.lerp(0.88, 0.52, progress) * (isRunning ? 1.0 : 0.78);
    dustMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      dustMat.uniforms.uOpacity.value,
      targetDustOpacity,
      damp
    );
  });

  return (
    <group>
      {/* Velo de nebulosa cósmica suave en la bóveda */}
      <mesh material={nebulaMat} renderOrder={-8}>
        <sphereGeometry args={[46, 32, 24]} />
      </mesh>

      {/* Deriva lenta de polvo estelar acompañando el viaje */}
      <points geometry={dustGeo} material={dustMat} renderOrder={1} />
    </group>
  );
}
