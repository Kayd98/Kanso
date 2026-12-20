import { useEffect } from 'react';
import { AmbienceController } from './modules/audio/AmbienceController';
import { CheckInModal } from './modules/checkin/CheckInModal';
import { BottomDock } from './modules/hud/BottomDock';
import { TimerPill } from './modules/hud/TimerPill';
import { TopBar } from './modules/hud/TopBar';
import { PreferencesModal } from './modules/preferences/PreferencesModal';
import { PhasePreviewControl } from './modules/scene/PhasePreviewControl';
import { SceneStage } from './modules/scene/SceneStage';
import { TaskPanel } from './modules/tasks/TaskPanel';
import { ClockWidget } from './modules/widgets/ClockWidget';
import { PostItWidget } from './modules/widgets/PostItWidget';
import { useKansoStore } from './store/useKansoStore';

export default function App() {
  const toastMessage = useKansoStore((s) => s.toastMessage);
  const clearToast = useKansoStore((s) => s.clearToast);
  const preferences = useKansoStore((s) => s.preferences);
  const isZenMode = useKansoStore((s) => s.isZenMode);
  const isCheckInOpen = useKansoStore((s) => s.isCheckInOpen);
  const isPreferencesOpen = useKansoStore((s) => s.isPreferencesOpen);
  const toggleZenMode = useKansoStore((s) => s.toggleZenMode);
  const setZenMode = useKansoStore((s) => s.setZenMode);

  // Sincronizar preferencias de accesibilidad con el elemento raíz
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.largeText = String(Boolean(preferences.largeText));
    root.dataset.highContrast = String(Boolean(preferences.highContrast));
    root.dataset.lowGlare = String(Boolean(preferences.lowGlare));
    root.dataset.reducedMotion = String(Boolean(preferences.reducedMotion));
    root.dataset.darkMode = String(Boolean(preferences.darkMode));
  }, [preferences]);

  // Atajo de teclado H para Modo Zen (y Escape para salir de Modo Zen)
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      const target = event.target;
      const isEditing =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isEditing) return;

      if (event.key === 'h' || event.key === 'H') {
        if (isCheckInOpen || isPreferencesOpen) return;
        event.preventDefault();
        toggleZenMode();
        return;
      }

      if (event.key === 'Escape' && isZenMode) {
        setZenMode(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCheckInOpen, isPreferencesOpen, isZenMode, toggleZenMode, setZenMode]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timerId = window.setTimeout(() => {
      clearToast();
    }, 3200);
    return () => window.clearTimeout(timerId);
  }, [toastMessage, clearToast]);

  return (
    <div className="kanso-app">
      {/* Motor de audio ambiente procedural (Módulo 4) */}
      <AmbienceController />

      {/* Escena 3D interactiva (React Three Fiber + GSAP) */}
      <SceneStage />

      {/* Interfaz minimalista flotante */}
      <main className={`kanso-hud ${isZenMode ? 'is-zen-hidden' : ''}`}>
        <TopBar />
        <ClockWidget />
        <PhasePreviewControl />
        <TaskPanel />
        <PostItWidget />
        <TimerPill />
        <BottomDock />
      </main>

      {isZenMode && (
        <button
          type="button"
          className="kanso-zen-exit-pill"
          onClick={() => setZenMode(false)}
          aria-label="Salir del modo zen"
        >
          Modo zen · Pulsa H para volver
        </button>
      )}

      {/* Check-in previo y activación suave (Módulo 3) */}
      <CheckInModal />

      {/* Preferencias y accesibilidad visual (Módulo 5) */}
      <PreferencesModal />

      {toastMessage && !isZenMode && (
        <div className="kanso-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
