import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uBottomColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunGlowColor;
  uniform float uNightFactor;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    float skyCurve = pow(clamp(dir.y + 0.15, 0.0, 1.0), 0.62);

    vec3 col = mix(uBottomColor, uTopColor, skyCurve);

    // Halo atmosférico suave alrededor del sol o la luna
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 10.0) * 0.34 + pow(sunDot, 48.0) * 0.32;
    col += uSunGlowColor * halo * smoothstep(-0.15, 0.35, dir.y);

    // Estrellas sutiles en la bóveda nocturna (se desvanecen al amanecer)
    if (uNightFactor > 0.01 && dir.y > 0.04) {
      vec3 starGrid = floor(dir * 135.0);
      float rnd = hash31(starGrid);
      if (rnd > 0.992) {
        vec3 cellCenter = normalize(starGrid + 0.5);
        float dist = length(dir - cellCenter) * 135.0;
        float twinkle = 0.65 + 0.35 * sin(uTime * 1.4 + rnd * 120.0);
        float star = smoothstep(0.32, 0.04, dist) * twinkle;
        float horizonFade = smoothstep(0.04, 0.32, dir.y);
        col += vec3(0.84, 0.91, 1.0) * star * horizonFade * uNightFactor * 0.85;
      }
    }

    // Ligerísimo suavizado en la parte inferior
    col = mix(uBottomColor * 0.92, col, smoothstep(0.0, 0.25, h));

    gl_FragColor = vec4(col, 1.0);
  }
`;

function sampleCycleColor(out, cNight, cDawn, cDay, t, scratch) {
  if (t <= 0.5) {
    const local = t * 2;
    out.set(cNight);
    scratch.set(cDawn);
    return out.lerp(scratch, local);
  }
  const local = (t - 0.5) * 2;
  out.set(cDawn);
  scratch.set(cDay);
  return out.lerp(scratch, local);
}

function sampleCycleNumber(n, d, day, t) {
  if (t <= 0.5) {
    return THREE.MathUtils.lerp(n, d, t * 2);
  }
  return THREE.MathUtils.lerp(d, day, (t - 0.5) * 2);
}

export function AtmosphereController({
  scenarioConfig,
  dayCycle,
  progress,
  isRunning,
  reducedMotion = false,
}) {
  const bgRef = useRef(null);
  const fogRef = useRef(null);
  const ambientRef = useRef(null);
  const hemiRef = useRef(null);
  const sunLightRef = useRef(null);
  const sunGroupRef = useRef(null);
  const sunMatRef = useRef(null);

  const fogBlendRef = useRef({ factor: 1 });
  const mountedRef = useRef(false);

  // Colores reutilizables sin asignaciones en cada frame
  const scratchRef = useRef({
    skyTop: new THREE.Color(),
    skyBottom: new THREE.Color(),
    fog: new THREE.Color(),
    ambient: new THREE.Color(),
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    sun: new THREE.Color(),
    sunMesh: new THREE.Color(),
    temp: new THREE.Color(),
    sunDir: new THREE.Vector3(-0.4, 0.45, -0.8),
  });

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTopColor: { value: new THREE.Color(dayCycle.night.skyTop) },
          uBottomColor: { value: new THREE.Color(dayCycle.night.skyBottom) },
          uSunDir: { value: new THREE.Vector3(-0.4, 0.35, -0.85) },
          uSunGlowColor: { value: new THREE.Color(dayCycle.night.sunMeshColor) },
          uNightFactor: { value: 1 },
          uTime: { value: 0 },
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
    };
  }, [skyMaterial]);

  const initialBg = useMemo(
    () => new THREE.Color(dayCycle.night.fogColor),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Pulso sutil de niebla al cambiar entre Verde / Nevado / Luces de neón
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return undefined;
    }

    const fogTl = gsap.timeline();
    fogTl
      .to(fogBlendRef.current, {
        factor: 0.56,
        duration: 0.34,
        ease: 'power2.inOut',
      })
      .to(fogBlendRef.current, {
        factor: 1,
        duration: 0.66,
        ease: 'power2.out',
      });

    return () => {
      fogTl.kill();
    };
  }, [dayCycle]);

  // Ciclo continuo Noche (0.0) -> Amanecer (0.5) -> Día soleado (1.0)
  useFrame((state, delta) => {
    const damp = 1 - Math.exp(-3.2 * delta);
    const s = scratchRef.current;
    const t = THREE.MathUtils.clamp(progress, 0, 1);

    const { night, dawn, day } = dayCycle;

    // 1. Cúpula celeste GLSL + estrellas nocturnas
    sampleCycleColor(s.skyTop, night.skyTop, dawn.skyTop, day.skyTop, t, s.temp);
    sampleCycleColor(s.skyBottom, night.skyBottom, dawn.skyBottom, day.skyBottom, t, s.temp);
    sampleCycleColor(
      s.sunMesh,
      night.sunMeshColor,
      dawn.sunMeshColor,
      day.sunMeshColor,
      t,
      s.temp
    );

    skyMaterial.uniforms.uTopColor.value.lerp(s.skyTop, damp);
    skyMaterial.uniforms.uBottomColor.value.lerp(s.skyBottom, damp);
    skyMaterial.uniforms.uSunGlowColor.value.lerp(s.sunMesh, damp);

    const targetNightFactor = 1 - THREE.MathUtils.smoothstep(t, 0.05, 0.52);
    skyMaterial.uniforms.uNightFactor.value = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uNightFactor.value,
      targetNightFactor,
      damp
    );
    if (!reducedMotion) {
      skyMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    }

    // 2. Color de fondo / niebla
    sampleCycleColor(s.fog, night.fogColor, dawn.fogColor, day.fogColor, t, s.temp);
    if (bgRef.current) {
      bgRef.current.lerp(s.fog, damp);
    }
    if (fogRef.current) {
      fogRef.current.color.lerp(s.fog, damp);
      const targetNear = (scenarioConfig.fogNear + 2 + t * 5) * fogBlendRef.current.factor;
      const targetFar = (scenarioConfig.fogFar + 8 + t * 12) * fogBlendRef.current.factor;
      fogRef.current.near = THREE.MathUtils.lerp(fogRef.current.near, targetNear, damp);
      fogRef.current.far = THREE.MathUtils.lerp(fogRef.current.far, targetFar, damp);
    }

    // 3. Luces ambientales y hemisférica
    if (ambientRef.current) {
      sampleCycleColor(s.ambient, night.ambientColor, dawn.ambientColor, day.ambientColor, t, s.temp);
      ambientRef.current.color.lerp(s.ambient, damp);
      const targetAmbientInt = sampleCycleNumber(
        night.ambientIntensity,
        dawn.ambientIntensity,
        day.ambientIntensity,
        t
      );
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        targetAmbientInt,
        damp
      );
    }

    if (hemiRef.current) {
      sampleCycleColor(s.hemiSky, night.hemiSky, dawn.hemiSky, day.hemiSky, t, s.temp);
      sampleCycleColor(s.hemiGround, night.hemiGround, dawn.hemiGround, day.hemiGround, t, s.temp);
      hemiRef.current.color.lerp(s.hemiSky, damp);
      hemiRef.current.groundColor.lerp(s.hemiGround, damp);
      const targetHemiInt = sampleCycleNumber(
        night.hemiIntensity,
        dawn.hemiIntensity,
        day.hemiIntensity,
        t
      );
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        targetHemiInt,
        damp
      );
    }

    // 4. Arco solar/lunar y luz principal con sombras
    const arcX = THREE.MathUtils.lerp(-9.5, 4.2, t);
    const arcY = 4.6 + Math.sin(t * Math.PI * 0.78) * 6.4 + t * 2.4;
    const arcZ = THREE.MathUtils.lerp(-14.5, -11.5, t);

    if (sunGroupRef.current) {
      sunGroupRef.current.position.x = THREE.MathUtils.lerp(
        sunGroupRef.current.position.x,
        arcX,
        damp
      );
      sunGroupRef.current.position.y = THREE.MathUtils.lerp(
        sunGroupRef.current.position.y,
        arcY,
        damp
      );
      sunGroupRef.current.position.z = THREE.MathUtils.lerp(
        sunGroupRef.current.position.z,
        arcZ,
        damp
      );

      s.sunDir.copy(sunGroupRef.current.position).normalize();
      skyMaterial.uniforms.uSunDir.value.copy(s.sunDir);
    }

    if (sunMatRef.current) {
      sunMatRef.current.color.lerp(s.sunMesh, damp);
      sunMatRef.current.emissive.lerp(s.sunMesh, damp);
      const targetEmissive = THREE.MathUtils.lerp(0.85, 1.3, t);
      sunMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(
        sunMatRef.current.emissiveIntensity,
        targetEmissive,
        damp
      );
    }

    if (sunLightRef.current) {
      sampleCycleColor(s.sun, night.sunColor, dawn.sunColor, day.sunColor, t, s.temp);
      sunLightRef.current.color.lerp(s.sun, damp);

      const restMultiplier = isRunning ? 1 : 0.92;
      const targetSunInt =
        sampleCycleNumber(night.sunIntensity, dawn.sunIntensity, day.sunIntensity, t) *
        restMultiplier;
      sunLightRef.current.intensity = THREE.MathUtils.lerp(
        sunLightRef.current.intensity,
        targetSunInt,
        damp
      );

      // Mover suavemente la dirección de sombras acompañando el ciclo
      sunLightRef.current.position.x = THREE.MathUtils.lerp(
        sunLightRef.current.position.x,
        THREE.MathUtils.lerp(-6, 7.5, t),
        damp
      );
      sunLightRef.current.position.y = THREE.MathUtils.lerp(
        sunLightRef.current.position.y,
        THREE.MathUtils.lerp(7.5, 12.5, t),
        damp
      );
      sunLightRef.current.position.z = THREE.MathUtils.lerp(
        sunLightRef.current.position.z,
        THREE.MathUtils.lerp(5, 6.5, t),
        damp
      );
    }
  });

  return (
    <>
      <color ref={bgRef} attach="background" args={[initialBg]} />
      <fog
        ref={fogRef}
        attach="fog"
        args={[dayCycle.night.fogColor, scenarioConfig.fogNear + 2, scenarioConfig.fogFar + 8]}
      />

      {/* Bóveda celeste con gradiente noche -> amanecer -> día y estrellas */}
      <mesh material={skyMaterial} renderOrder={-10}>
        <sphereGeometry args={[55, 32, 24]} />
      </mesh>

      <ambientLight
        ref={ambientRef}
        color={dayCycle.night.ambientColor}
        intensity={dayCycle.night.ambientIntensity}
      />

      <hemisphereLight
        ref={hemiRef}
        args={[dayCycle.night.hemiSky, dayCycle.night.hemiGround, dayCycle.night.hemiIntensity]}
      />

      <directionalLight
        ref={sunLightRef}
        position={[-6, 8, 5]}
        color={dayCycle.night.sunColor}
        intensity={dayCycle.night.sunIntensity}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={36}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.0005}
      />

      {/* Disco celeste (Luna al inicio -> Sol al completar) */}
      <group ref={sunGroupRef} position={[-9.5, 4.6, -14.5]}>
        <mesh>
          <icosahedronGeometry args={[1.05, 1]} />
          <meshStandardMaterial
            ref={sunMatRef}
            color={dayCycle.night.sunMeshColor}
            emissive={dayCycle.night.sunMeshColor}
            emissiveIntensity={0.9}
            flatShading
            roughness={0.8}
          />
        </mesh>
      </group>
    </>
  );
}
