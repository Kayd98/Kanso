import { Component, Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { SCENARIO_MAP } from '../../config/scenarios';
import { computeSessionMetrics, useKansoStore } from '../../store/useKansoStore';
import { AtmosphereController } from './AtmosphereController';
import { BlenderDiorama } from './BlenderDiorama';
import { CameraRig } from './CameraRig';
import { LowPolyDiorama } from './LowPolyDiorama';
import { SpaceBackgroundShader } from './SpaceBackgroundShader';
import { WindBackgroundShader } from './WindBackgroundShader';
import './SceneStage.css';

class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div className="scene-fallback" role="status">
          <p>No se pudo inicializar la vista 3D en este navegador.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function SceneStage() {
  const scenarioId = useKansoStore((s) => s.scenario);
  const ambience = useKansoStore((s) => s.ambience);
  const tasks = useKansoStore((s) => s.tasks);
  const isRunning = useKansoStore((s) => s.isRunning);
  const previewProgress = useKansoStore((s) => s.previewProgress);
  const reducedMotion = useKansoStore((s) => s.preferences.reducedMotion);

  const scenario = SCENARIO_MAP[scenarioId] ?? SCENARIO_MAP.verde;
  const { progress, phase } = useMemo(
    () => computeSessionMetrics(tasks, previewProgress),
    [tasks, previewProgress]
  );

  const placeholderDiorama = (
    <LowPolyDiorama
      scenarioId={scenario.id}
      scenarioConfig={scenario.threeConfig}
      progress={progress}
      phase={phase}
      isRunning={isRunning}
      reducedMotion={reducedMotion}
    />
  );

  return (
    <div
      className={`scene-stage ${isRunning ? 'is-running' : 'is-resting'}`}
      style={{
        '--sky-top': scenario.sceneColors.skyTop,
        '--sky-bottom': scenario.sceneColors.skyBottom,
      }}
    >
      <SceneErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [8.6, 5.0, 9.4], fov: 36 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <AtmosphereController
            scenarioConfig={scenario.threeConfig}
            dayCycle={scenario.dayCycle}
            progress={progress}
            isRunning={isRunning}
            reducedMotion={reducedMotion}
          />

          {scenario.id === 'neon' ? (
            <SpaceBackgroundShader
              progress={progress}
              isRunning={isRunning}
              reducedMotion={reducedMotion}
            />
          ) : (
            <WindBackgroundShader
              dayCycle={scenario.dayCycle}
              progress={progress}
              ambience={ambience}
              isRunning={isRunning}
              reducedMotion={reducedMotion}
            />
          )}

          {scenario.modelUrl ? (
            <SceneErrorBoundary key={scenario.modelUrl} fallback={placeholderDiorama}>
              <Suspense fallback={placeholderDiorama}>
                <BlenderDiorama
                  modelUrl={scenario.modelUrl}
                  scenarioConfig={scenario.threeConfig}
                  progress={progress}
                  phase={phase}
                  isRunning={isRunning}
                  reducedMotion={reducedMotion}
                />
              </Suspense>
            </SceneErrorBoundary>
          ) : (
            placeholderDiorama
          )}

          <CameraRig isRunning={isRunning} reducedMotion={reducedMotion} />
        </Canvas>
      </SceneErrorBoundary>

      <div className="scene-atmosphere-veil" aria-hidden="true" />
    </div>
  );
}
