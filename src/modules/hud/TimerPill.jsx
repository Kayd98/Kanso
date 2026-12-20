import { useEffect } from 'react';
import { Pause, Play } from 'lucide-react';
import { useKansoStore } from '../../store/useKansoStore';
import { ambienceEngine } from '../audio/ambienceEngine';
import './TimerPill.css';

function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function TimerPill() {
  const tasks = useKansoStore((s) => s.tasks);
  const activeTaskId = useKansoStore((s) => s.activeTaskId);
  const isRunning = useKansoStore((s) => s.isRunning);
  const toggleTimer = useKansoStore((s) => s.toggleTimer);
  const tickTimer = useKansoStore((s) => s.tickTimer);

  const activeTask = tasks.find((task) => task.id === activeTaskId);
  const canRun = Boolean(activeTask && !activeTask.completed && activeTask.remainingSeconds > 0);

  useEffect(() => {
    if (!isRunning) return undefined;
    const intervalId = window.setInterval(() => {
      tickTimer();
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [isRunning, tickTimer]);

  const label = activeTask
    ? activeTask.completed
      ? 'Bloque completado'
      : activeTask.title
    : 'Sin bloque activo';

  const displayTime = activeTask ? formatTime(activeTask.remainingSeconds) : '00:00';

  return (
    <div className="timer-pill kanso-hud-interactive" aria-label="Temporizador de foco">
      <div className="timer-info">
        <span className="timer-task-label" title={label}>
          {label}
        </span>
        <span className="timer-countdown">{displayTime}</span>
      </div>

      <button
        type="button"
        className={`timer-toggle-btn ${isRunning ? 'is-running' : ''}`}
        onClick={() => {
          ambienceEngine.unlock();
          toggleTimer();
        }}
        disabled={!canRun}
        aria-label={isRunning ? 'Pausar bloque' : 'Iniciar bloque'}
        title={isRunning ? 'Pausar' : 'Comenzar'}
      >
        {isRunning ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
      </button>
    </div>
  );
}
