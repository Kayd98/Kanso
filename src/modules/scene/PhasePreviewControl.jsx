import { useMemo, useState } from 'react';
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { computeSessionMetrics, useKansoStore } from '../../store/useKansoStore';
import './PhasePreviewControl.css';

const PHASE_PRESETS = [
  { label: 'F0', value: 0 },
  { label: 'F1', value: 0.26 },
  { label: 'F2', value: 0.52 },
  { label: 'F3', value: 0.77 },
  { label: 'F4', value: 1 },
];

export function PhasePreviewControl() {
  const tasks = useKansoStore((s) => s.tasks);
  const previewProgress = useKansoStore((s) => s.previewProgress);
  const setPreviewProgress = useKansoStore((s) => s.setPreviewProgress);

  const [isOpen, setIsOpen] = useState(false);

  const { progress, phase } = useMemo(
    () => computeSessionMetrics(tasks, previewProgress),
    [tasks, previewProgress]
  );

  const isOverride = typeof previewProgress === 'number';
  const percent = Math.round(progress * 100);

  if (!isOpen) {
    return (
      <div className="phase-preview-anchor kanso-hud-interactive">
        <button
          type="button"
          className={`phase-preview-pill ${isOverride ? 'is-override' : ''}`}
          onClick={() => setIsOpen(true)}
          title="Simular progreso para revisar las fases 3D"
        >
          <SlidersHorizontal size={13} />
          <span>Probar fases (3D)</span>
          {isOverride && <span className="phase-badge">F{phase}</span>}
        </button>
      </div>
    );
  }

  return (
    <div
      className="phase-preview-anchor kanso-hud-interactive"
      role="region"
      aria-label="Simulador de fases 3D"
    >
      <div className="phase-preview-panel">
        <div className="phase-preview-header">
          <span className="phase-preview-title">
            Vista previa 3D · <strong>Fase {phase}/4</strong> ({percent}%)
          </span>
          <button
            type="button"
            className="phase-preview-close"
            onClick={() => setIsOpen(false)}
            aria-label="Cerrar simulador de fases"
          >
            <X size={14} />
          </button>
        </div>

        <input
          type="range"
          min="0"
          max="100"
          value={percent}
          onChange={(e) => setPreviewProgress(Number(e.target.value) / 100)}
          className="phase-preview-slider"
          aria-label="Porcentaje de progreso simulado"
        />

        <div className="phase-preview-actions">
          <div className="phase-preset-group">
            {PHASE_PRESETS.map((preset) => {
              const active =
                (preset.value === 0 && phase === 0) ||
                (preset.value > 0 &&
                  preset.value < 1 &&
                  Math.abs(progress - preset.value) < 0.08) ||
                (preset.value === 1 && phase === 4);
              return (
                <button
                  key={preset.label}
                  type="button"
                  className={`phase-preset-btn ${active ? 'is-active' : ''}`}
                  onClick={() => setPreviewProgress(preset.value)}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {isOverride && (
            <button
              type="button"
              className="phase-reset-btn"
              onClick={() => setPreviewProgress(null)}
              title="Volver al progreso real de tus bloques"
            >
              <RotateCcw size={12} />
              <span>Progreso real</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
