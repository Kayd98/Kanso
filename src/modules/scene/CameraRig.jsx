import { useEffect } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';

export function CameraRig({ isRunning, reducedMotion = false }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  const aspect = size.width / Math.max(1, size.height);
  const isPortrait = aspect < 0.85;

  useEffect(() => {
    const targetFov = isPortrait ? 46 : 36;
    if (camera.fov !== targetFov) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  }, [camera, isPortrait]);

  return (
    <OrbitControls
      makeDefault
      enableDamping={!reducedMotion}
      dampingFactor={0.05}
      enablePan={false}
      minDistance={5.5}
      maxDistance={isPortrait ? 24 : 18}
      minPolarAngle={Math.PI / 5.5}
      maxPolarAngle={Math.PI / 2.25}
      target={isPortrait ? [0, 0.45, 0] : [0, 0.75, 0]}
      autoRotate={isRunning && !reducedMotion}
      autoRotateSpeed={0.28}
    />
  );
}
