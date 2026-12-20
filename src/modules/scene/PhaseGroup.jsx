import { useEffect, useRef } from 'react';
import gsap from 'gsap';

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return (
    document.documentElement.dataset.reducedMotion === 'true' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Contenedor reutilizable para fases discretas (`phase_1` .. `phase_4`).
 * Funciona tanto con los placeholders actuales (Módulo 2) como con los
 * grupos exportados desde Blender en un `.glb` (Módulo 6).
 */
export function PhaseGroup({ name, phaseIndex, currentPhase, children }) {
  const groupRef = useRef(null);
  const mountedRef = useRef(false);
  const prevUnlockedRef = useRef(false);

  const isUnlocked = currentPhase >= phaseIndex;

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return undefined;

    const reduced = prefersReducedMotion();

    if (!mountedRef.current) {
      mountedRef.current = true;
      prevUnlockedRef.current = isUnlocked;
      group.visible = isUnlocked;
      group.scale.setScalar(isUnlocked ? 1 : 0.001);
      return undefined;
    }

    if (prevUnlockedRef.current === isUnlocked) {
      return undefined;
    }
    prevUnlockedRef.current = isUnlocked;

    gsap.killTweensOf(group.scale);
    const childScales = group.children.map((child) => child.scale);
    gsap.killTweensOf(childScales);

    if (isUnlocked) {
      group.visible = true;
      group.scale.setScalar(1);

      if (reduced) {
        childScales.forEach((s) => s.setScalar(1));
        return undefined;
      }

      if (childScales.length > 0) {
        childScales.forEach((s) => s.setScalar(0.001));
        const tween = gsap.to(childScales, {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.85,
          stagger: 0.07,
          ease: 'back.out(1.25)',
          overwrite: 'auto',
        });
        return () => tween.kill();
      }

      group.scale.setScalar(0.001);
      const tween = gsap.to(group.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.85,
        ease: 'back.out(1.25)',
        overwrite: 'auto',
      });
      return () => tween.kill();
    }

    if (reduced) {
      group.scale.setScalar(0.001);
      group.visible = false;
      return undefined;
    }

    const tween = gsap.to(group.scale, {
      x: 0.001,
      y: 0.001,
      z: 0.001,
      duration: 0.35,
      ease: 'power2.in',
      overwrite: 'auto',
      onComplete: () => {
        group.visible = false;
        childScales.forEach((s) => s.setScalar(1));
      },
    });
    return () => tween.kill();
  }, [isUnlocked]);

  return (
    <group ref={groupRef} name={name}>
      {children}
    </group>
  );
}
