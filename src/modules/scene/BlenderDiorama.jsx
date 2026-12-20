import { useEffect, useMemo, useRef } from 'react';
import { Sparkles, useGLTF } from '@react-three/drei';
import { createPortal, useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { GreenRingThruster, ThrusterPlume } from './ThrusterFireShader';

const PHASE_NAMES = ['base_terrain', 'phase_1', 'phase_2', 'phase_3', 'phase_4'];

function isReducedMotionActive(reducedMotionProp) {
  if (reducedMotionProp) return true;
  if (typeof window === 'undefined') return false;
  return (
    document.documentElement.dataset.reducedMotion === 'true' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function signatureFor(obj) {
  const baseName = (obj.name || '').replace(/\.\d+$/, '');
  const x = Math.round(obj.position.x * 10);
  const y = Math.round(obj.position.y * 10);
  const z = Math.round(obj.position.z * 10);
  return `${baseName}|${x},${y},${z}`;
}

export function BlenderDiorama({
  modelUrl,
  scenarioConfig,
  progress,
  phase,
  isRunning,
  reducedMotion = false,
}) {
  const outerRef = useRef(null);
  const prevPhaseRef = useRef(null);

  // Carga el .glb descomprimiendo Draco desde /draco/ en local
  const { scene } = useGLTF(modelUrl, '/draco/');

  // Clonamos y analizamos la jerarquía para no mutar el caché de useGLTF
  const prepared = useMemo(() => {
    const cloned = scene.clone(true);
    const clonedCustomMaterials = [];
    const customMatCache = new Map();
    const luzMaterials = [];
    const signMaterials = [];
    const thrusters = [];

    cloned.traverse((obj) => {
      if (obj.name && /^fx_(thruster|fire)_/i.test(obj.name)) {
        const lower = obj.name.toLowerCase();
        let config = {
          direction: [0, 1, 0],
          offset: [0, 0, 0],
          radius: 0.7,
          length: 2.8,
          showLight: false,
          seed: thrusters.length * 0.31 + 0.12,
        };

        if (/0?1$/.test(lower)) {
          // Motor principal (+X ligeramente inclinado hacia abajo, fuego naranja)
          config = {
            ...config,
            type: 'plume',
            direction: [0.993, -0.116, 0],
            offset: [0, 0, 0],
            radius: 0.78,
            length: 2.9,
            palette: 'orange',
            showLight: true,
          };
        } else if (/0?[23]$/.test(lower)) {
          // Propulsores traseros (eje -Y de Blender = +Z en Three.js, plasma azul)
          config = {
            ...config,
            type: 'plume',
            direction: [0, 0, 1],
            offset: [0, 0, -1.75],
            radius: 0.92,
            length: 4.4,
            palette: 'blue',
            showLight: true,
          };
        } else if (/0?4$/.test(lower)) {
          // Nave lejana 1 (fx_thruster_04): fuego naranja
          config = {
            ...config,
            type: 'plume',
            direction: [0.063, -0.159, 0.985],
            offset: [0, 0, 0],
            radius: 2.2,
            length: 9.5,
            palette: 'orange',
            showLight: true,
          };
        } else if (/0?5$/.test(lower)) {
          // Nave lejana 2 (fx_thruster_05): anillos verdes calmados con movimiento suave
          config = {
            ...config,
            type: 'green-ring',
            direction: [0.905, -0.181, 0.383],
            offset: [0, 0, 0],
            radius: 2.6,
            length: 8.5,
            showLight: true,
          };
        }

        thrusters.push({ node: obj, key: obj.uuid, ...config });
      }

      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const enhanceMaterial = (mat) => {
        if (!mat) return mat;
        if (mat.name === 'Cristal') {
          if (!customMatCache.has(mat.uuid)) {
            const glass = mat.clone();
            glass.color = new THREE.Color('#dcebf0');
            glass.transparent = true;
            glass.opacity = 0.36;
            glass.roughness = 0.14;
            glass.metalness = 0.08;
            glass.depthWrite = false;
            customMatCache.set(mat.uuid, glass);
            clonedCustomMaterials.push(glass);
          }
          return customMatCache.get(mat.uuid);
        }
        if (mat.name === 'Luz') {
          if (!customMatCache.has(mat.uuid)) {
            const luz = mat.clone();
            customMatCache.set(mat.uuid, luz);
            clonedCustomMaterials.push(luz);
            luzMaterials.push(luz);
          }
          return customMatCache.get(mat.uuid);
        }
        if (mat.name === 'Cartel_Ramen' && mat.map) {
          if (!customMatCache.has(mat.uuid)) {
            const sign = mat.clone();
            sign.emissiveMap = mat.map;
            sign.emissive = new THREE.Color('#ffffff');
            sign.emissiveIntensity = 0.9;
            customMatCache.set(mat.uuid, sign);
            clonedCustomMaterials.push(sign);
            signMaterials.push(sign);
          }
          return customMatCache.get(mat.uuid);
        }
        return mat;
      };

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(enhanceMaterial);
      } else {
        obj.material = enhanceMaterial(obj.material);
      }
    });

    const groups = PHASE_NAMES.map((name) => cloned.getObjectByName(name) || null);

    // Guardar la escala exacta original de cada hijo directo en cada fase
    groups.forEach((group) => {
      if (!group) return;
      group.children.forEach((child) => {
        child.userData.baseScale = child.scale.clone();
      });
    });

    // Detectar si las fases son acumulativas (duplican los objetos anteriores)
    // o aditivas (cada fase solo contiene elementos nuevos)
    let isCumulative = false;
    const baseGroup = groups[0];
    const phase1Group = groups[1];

    if (baseGroup && phase1Group && baseGroup.children.length > 0) {
      const phase1Signatures = new Set(phase1Group.children.map(signatureFor));
      let matches = 0;
      baseGroup.children.forEach((child) => {
        if (phase1Signatures.has(signatureFor(child))) {
          matches += 1;
        }
      });
      isCumulative = matches / baseGroup.children.length >= 0.5;
    }

    // Precalcular firmas de cada fase para transiciones suaves en ambas direcciones
    // (soporta saltos de varios pasos, por ejemplo F4 -> F1 o F1 -> F3).
    const signaturesByPhase = groups.map(
      (group) => new Set(group ? group.children.map(signatureFor) : [])
    );

    // Si el modelo tiene base_terrain y fases acumulativas, cualquier objeto suelto
    // en la raíz fuera de los 5 Empties suele ser una colección de assets de staging.
    const hideStrayRoots = Boolean(groups[0]) && isCumulative;
    const phaseNameSet = new Set(PHASE_NAMES);
    if (hideStrayRoots) {
      cloned.children.forEach((child) => {
        if (!phaseNameSet.has(child.name)) {
          child.visible = false;
        }
      });
    }

    // Calcular caja envolvente; si phase_4 contiene naves/nubes muy lejanas,
    // encuadramos sobre el núcleo principal para que la plataforma no se vea diminuta.
    groups.forEach((g) => {
      if (g) g.visible = true;
    });
    cloned.updateMatrixWorld(true);

    const fullBox = new THREE.Box3();
    const coreBox = new THREE.Box3();
    cloned.children.forEach((child) => {
      if (hideStrayRoots && !phaseNameSet.has(child.name)) return;
      fullBox.expandByObject(child);
      if (child.name !== 'phase_4') {
        coreBox.expandByObject(child);
      }
    });

    const fullSize = fullBox.getSize(new THREE.Vector3());
    const coreSize = coreBox.getSize(new THREE.Vector3());
    const fullHorizSpan = Math.max(fullSize.x, fullSize.z);
    const coreHorizSpan = Math.max(coreSize.x, coreSize.z);

    const useCoreBox = !coreBox.isEmpty() && coreHorizSpan > 0 && fullHorizSpan > coreHorizSpan * 1.8;
    const box = useCoreBox ? coreBox : fullBox;
    const size = useCoreBox ? coreSize : fullSize;
    const center = box.getCenter(new THREE.Vector3());

    const maxSpan = Math.max(size.x, size.z, size.y * 1.48, 1);
    const fitScale = 12.6 / maxSpan;
    const fitPosition = [
      -center.x * fitScale,
      -center.y * fitScale + 0.65,
      -center.z * fitScale,
    ];

    return {
      cloned,
      groups,
      isCumulative,
      hideStrayRoots,
      phaseNameSet,
      signaturesByPhase,
      fitScale,
      fitPosition,
      clonedCustomMaterials,
      luzMaterials,
      signMaterials,
      thrusters,
    };
  }, [scene]);

  useEffect(() => {
    return () => {
      prepared.clonedCustomMaterials.forEach((mat) => mat.dispose());
    };
  }, [prepared]);

  // Transiciones entre fases 0..4 con GSAP preservando baseScale
  useEffect(() => {
    const { groups, isCumulative, hideStrayRoots, phaseNameSet, signaturesByPhase } = prepared;
    const clampedPhase = Math.max(0, Math.min(4, phase));
    const prevPhase = prevPhaseRef.current;
    const isInitialMount = prevPhase === null;
    prevPhaseRef.current = clampedPhase;

    const reduced = isReducedMotionActive(reducedMotion);

    if (hideStrayRoots) {
      prepared.cloned.children.forEach((child) => {
        if (!phaseNameSet.has(child.name)) {
          child.visible = false;
        }
      });
    }

    // Cancelar tweens activos y restaurar escalas base antes de aplicar nuevo estado
    groups.forEach((group) => {
      if (!group) return;
      group.children.forEach((child) => {
        gsap.killTweensOf(child.scale);
        if (child.userData.baseScale) {
          child.scale.copy(child.userData.baseScale);
        }
      });
    });

    const ctx = gsap.context(() => {
      if (isCumulative) {
        const activeGroup = groups[clampedPhase];
        const prevGroup = prevPhase !== null ? groups[prevPhase] : null;

        if (isInitialMount || reduced || prevPhase === null || clampedPhase === prevPhase) {
          groups.forEach((group, idx) => {
            if (!group) return;
            group.visible = idx === clampedPhase;
          });
          return;
        }

        // Avance hacia delante (clampedPhase > prevPhase)
        if (clampedPhase > prevPhase) {
          groups.forEach((group, idx) => {
            if (!group) return;
            group.visible = idx === clampedPhase;
          });

          if (!activeGroup) return;
          const prevSignatures = signaturesByPhase[prevPhase] || new Set();
          const entering = activeGroup.children.filter(
            (child) => !prevSignatures.has(signatureFor(child))
          );
          const stepDelay = Math.min(0.045, 0.7 / Math.max(1, entering.length));

          entering.forEach((child, idx) => {
            const base = child.userData.baseScale || new THREE.Vector3(1, 1, 1);
            child.scale.set(base.x * 0.001, base.y * 0.001, base.z * 0.001);
            gsap.to(child.scale, {
              x: base.x,
              y: base.y,
              z: base.z,
              duration: 0.75,
              delay: idx * stepDelay,
              ease: 'back.out(1.2)',
              overwrite: 'auto',
            });
          });
          return;
        }

        // Retroceso (clampedPhase < prevPhase): animar salida sobre prevGroup antes de cambiar
        if (!prevGroup) {
          groups.forEach((group, idx) => {
            if (!group) return;
            group.visible = idx === clampedPhase;
          });
          return;
        }

        const nextSignatures = signaturesByPhase[clampedPhase] || new Set();
        const exiting = prevGroup.children.filter(
          (child) => !nextSignatures.has(signatureFor(child))
        );

        if (exiting.length === 0) {
          groups.forEach((group, idx) => {
            if (!group) return;
            group.visible = idx === clampedPhase;
          });
          return;
        }

        groups.forEach((group, idx) => {
          if (!group) return;
          group.visible = idx === prevPhase;
        });

        const stepDelay = Math.min(0.03, 0.42 / Math.max(1, exiting.length));
        const exitTl = gsap.timeline({
          onComplete: () => {
            prevGroup.visible = false;
            prevGroup.children.forEach((child) => {
              if (child.userData.baseScale) {
                child.scale.copy(child.userData.baseScale);
              }
            });
            if (activeGroup) {
              activeGroup.visible = true;
            }
          },
        });

        [...exiting].reverse().forEach((child, idx) => {
          const base = child.userData.baseScale || new THREE.Vector3(1, 1, 1);
          exitTl.to(
            child.scale,
            {
              x: base.x * 0.001,
              y: base.y * 0.001,
              z: base.z * 0.001,
              duration: 0.48,
              ease: 'back.in(1.1)',
              overwrite: 'auto',
            },
            idx * stepDelay
          );
        });
        return;
      }

      // Modo aditivo (por ejemplo luces_neon.glb sin duplicados entre fases)
      groups.forEach((group, idx) => {
        if (!group) return;
        const unlocked = idx <= clampedPhase;

        if (idx === 0) {
          group.visible = true;
          return;
        }

        const wasUnlocked = prevPhase !== null && idx <= prevPhase;
        if (unlocked && !wasUnlocked && !isInitialMount && !reduced) {
          group.visible = true;
          const targets = group.children;
          const stepDelay = Math.min(0.05, 0.7 / Math.max(1, targets.length));

          targets.forEach((child, cIdx) => {
            const base = child.userData.baseScale || new THREE.Vector3(1, 1, 1);
            child.scale.set(base.x * 0.001, base.y * 0.001, base.z * 0.001);
            gsap.to(child.scale, {
              x: base.x,
              y: base.y,
              z: base.z,
              duration: 0.78,
              delay: cIdx * stepDelay,
              ease: 'back.out(1.2)',
              overwrite: 'auto',
            });
          });
        } else if (!unlocked && wasUnlocked && !isInitialMount && !reduced) {
          group.visible = true;
          const targets = [...group.children].reverse();
          const stepDelay = Math.min(0.035, 0.42 / Math.max(1, targets.length));

          const exitTl = gsap.timeline({
            onComplete: () => {
              group.visible = false;
              group.children.forEach((child) => {
                if (child.userData.baseScale) {
                  child.scale.copy(child.userData.baseScale);
                }
              });
            },
          });

          targets.forEach((child, cIdx) => {
            const base = child.userData.baseScale || new THREE.Vector3(1, 1, 1);
            exitTl.to(
              child.scale,
              {
                x: base.x * 0.001,
                y: base.y * 0.001,
                z: base.z * 0.001,
                duration: 0.48,
                ease: 'back.in(1.1)',
                overwrite: 'auto',
              },
              cIdx * stepDelay
            );
          });
        } else {
          group.visible = unlocked;
        }
      });
    });

    return () => ctx.revert();
  }, [prepared, phase, reducedMotion]);

  // Flotación suave y brillo del faro / carteles según hora del día
  useFrame((state, delta) => {
    const damp = 1 - Math.exp(-3.5 * delta);

    if (prepared.luzMaterials.length > 0) {
      const targetEmissive = THREE.MathUtils.lerp(4.8, 1.6, progress);
      prepared.luzMaterials.forEach((mat) => {
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          targetEmissive,
          damp
        );
      });
    }

    if (prepared.signMaterials.length > 0) {
      const targetSignEmissive = THREE.MathUtils.lerp(0.95, 0.25, progress);
      prepared.signMaterials.forEach((mat) => {
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          targetSignEmissive,
          damp
        );
      });
    }

    if (!outerRef.current) return;
    if (reducedMotion) {
      outerRef.current.position.y = 0;
      return;
    }
    const speed = isRunning ? 0.52 : 0.18;
    const amp = isRunning ? 0.045 : 0.015;
    outerRef.current.position.y = Math.sin(state.clock.elapsedTime * speed) * amp;
  });

  return (
    <group ref={outerRef}>
      <group position={prepared.fitPosition} scale={prepared.fitScale}>
        <primitive object={prepared.cloned} />
      </group>

      {prepared.thrusters.map((t) =>
        createPortal(
          t.type === 'green-ring' ? (
            <GreenRingThruster
              key={t.key}
              direction={t.direction}
              offset={t.offset}
              radius={t.radius}
              length={t.length}
              seed={t.seed}
              isRunning={isRunning}
              reducedMotion={reducedMotion}
              showLight={t.showLight}
            />
          ) : (
            <ThrusterPlume
              key={t.key}
              direction={t.direction}
              offset={t.offset}
              radius={t.radius}
              length={t.length}
              seed={t.seed}
              palette={t.palette}
              isRunning={isRunning}
              reducedMotion={reducedMotion}
              showLight={t.showLight}
            />
          ),
          t.node
        )
      )}

      {phase >= 4 && (
        <Sparkles
          count={24}
          scale={[9.5, 3.2, 9.5]}
          position={[0, 1.8, 0]}
          size={2.2 + progress * 0.8}
          speed={reducedMotion ? 0 : isRunning ? 0.3 : 0.08}
          opacity={0.7}
          color={scenarioConfig.particleColor}
        />
      )}
    </group>
  );
}

useGLTF.preload('/models/verde_draco.glb', '/draco/');
useGLTF.preload('/models/luces_neon.glb', '/draco/');
