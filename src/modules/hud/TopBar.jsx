import { useMemo } from 'react';
import { LogOut, Settings, Sprout, Volume2, VolumeX } from 'lucide-react';
import { SCENARIO_MAP } from '../../config/scenarios';
import { computeSessionMetrics, useKansoStore } from '../../store/useKansoStore';
import { ambienceEngine } from '../audio/ambienceEngine';
import './TopBar.css';

export function TopBar() {
  const blockTitle = useKansoStore((s) => s.blockTitle);
  const tasks = useKansoStore((s) => s.tasks);
  const isRunning = useKansoStore((s) => s.isRunning);
  const muted = useKansoStore((s) => s.muted);
  const ambience = useKansoStore((s) => s.ambience);
  const scenarioId = useKansoStore((s) => s.scenario);
  const previewProgress = useKansoStore((s) => s.previewProgress);
  const toggleMute = useKansoStore((s) => s.toggleMute);
  const openCheckIn = useKansoStore((s) => s.openCheckIn);
  const openPreferences = useKansoStore((s) => s.openPreferences);

  const { phase, completedCount, totalCount } = useMemo(
    () => computeSessionMetrics(tasks, previewProgress),
    [tasks, previewProgress]
  );

  const scenario = SCENARIO_MAP[scenarioId] ?? SCENARIO_MAP.verde;
  const isAllDone = totalCount > 0 && completedCount === totalCount;
  const isAudioMuted = muted || ambience === 'silence';
  const trimmedBlockTitle = blockTitle.trim();

  let statusLabel = trimmedBlockTitle
    ? `${trimmedBlockTitle} · En reposo`
    : 'Tu entorno está en reposo';
  let statusKind = 'resting';

  if (typeof previewProgress === 'number') {
    statusLabel = `Vista previa · Fase ${phase}/4`;
    statusKind = 'active';
  } else if (isAllDone) {
    statusLabel = trimmedBlockTitle
      ? `${trimmedBlockTitle} · Completado`
      : 'Sesión completada · Buen descanso';
    statusKind = 'done';
  } else if (isRunning) {
    statusLabel = trimmedBlockTitle
      ? `${trimmedBlockTitle} · En foco (${phase}/4)`
      : `En foco · Fase ${phase}/4`;
    statusKind = 'active';
  }

  return (
    <header className="topbar">
      <div className="topbar-left kanso-hud-interactive">
        <div className="brand-pill" aria-label="Kanso">
          <span className="brand-badge" style={{ backgroundColor: scenario.sceneColors.accent }}>
            <Sprout size={15} strokeWidth={2} />
          </span>
          <span className="brand-name">Kanso</span>
        </div>

        <div className={`status-pill status-${statusKind}`} role="status" aria-live="polite">
          <span className="status-dot" />
          <span>{statusLabel}</span>
        </div>
      </div>

      <div className="topbar-actions kanso-hud-interactive">
        <button
          type="button"
          className="topbar-icon-btn"
          onClick={() => {
            if (isAudioMuted) {
              ambienceEngine.unlock();
            }
            toggleMute();
          }}
          aria-label={isAudioMuted ? 'Activar sonido ambiente' : 'Silenciar sonido ambiente'}
          title={isAudioMuted ? 'Activar sonido' : 'Silenciar'}
        >
          {isAudioMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>

        <button
          type="button"
          className="topbar-icon-btn"
          onClick={openPreferences}
          aria-label="Abrir preferencias y accesibilidad"
          title="Preferencias y accesibilidad"
        >
          <Settings size={17} />
        </button>

        <button
          type="button"
          className="topbar-icon-btn"
          onClick={openCheckIn}
          aria-label="Abrir check-in previo"
          title="Abrir check-in previo"
        >
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
}
