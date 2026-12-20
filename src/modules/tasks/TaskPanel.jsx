import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  RotateCcw,
  Sprout,
  Trash2,
} from 'lucide-react';
import { computeSessionMetrics, useKansoStore } from '../../store/useKansoStore';
import './TaskPanel.css';

const QUICK_DURATIONS = [10, 15, 25];

export function TaskPanel() {
  const tasks = useKansoStore((s) => s.tasks);
  const activeTaskId = useKansoStore((s) => s.activeTaskId);
  const isSidebarCollapsed = useKansoStore((s) => s.isSidebarCollapsed);
  const previewProgress = useKansoStore((s) => s.previewProgress);
  const setActiveTask = useKansoStore((s) => s.setActiveTask);
  const adjustTaskDuration = useKansoStore((s) => s.adjustTaskDuration);
  const addTask = useKansoStore((s) => s.addTask);
  const deleteTask = useKansoStore((s) => s.deleteTask);
  const toggleTaskCompleted = useKansoStore((s) => s.toggleTaskCompleted);
  const resetSession = useKansoStore((s) => s.resetSession);
  const toggleSidebar = useKansoStore((s) => s.toggleSidebar);

  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDuration, setNewDuration] = useState(15);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false
  );
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(max-width: 768px)');
    const handleChange = (e) => {
      setIsMobile(e.matches);
      if (!e.matches) {
        setIsMobileSheetOpen(false);
      }
    };
    setIsMobile(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const { progress, completedCount, totalCount } = useMemo(
    () => computeSessionMetrics(tasks, previewProgress),
    [tasks, previewProgress]
  );

  const allCompleted = totalCount > 0 && completedCount === totalCount;
  const isCollapsed = isMobile ? false : isSidebarCollapsed;

  const handleAddSubmit = (event) => {
    event.preventDefault();
    if (!newTitle.trim()) return;
    addTask(newTitle, newDuration);
    setNewTitle('');
    setNewDuration(15);
    setIsAdding(false);
  };

  if (isMobile && !isMobileSheetOpen) {
    return (
      <button
        type="button"
        className="task-mobile-trigger kanso-hud-interactive"
        onClick={() => setIsMobileSheetOpen(true)}
        aria-label="Abrir bloques de enfoque"
      >
        <div className="task-mobile-trigger-copy">
          <span className="task-mobile-trigger-label">Bloques</span>
          <span className="task-mobile-trigger-count">
            {completedCount}/{totalCount}
          </span>
        </div>
        <ChevronUp size={16} />
      </button>
    );
  }

  return (
    <>
      {isMobile && (
        <div
          className="task-mobile-backdrop kanso-hud-interactive"
          onPointerDown={() => setIsMobileSheetOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`task-panel kanso-hud-interactive ${
          isMobile ? 'is-mobile-sheet' : isCollapsed ? 'is-collapsed' : ''
        }`}
        aria-label="Bloques de enfoque"
      >
        <div className="task-panel-header">
          <div>
            <span className="task-panel-overline">SESIÓN DE HOY</span>
            <h2 className="task-panel-title">Un paso cada vez</h2>
            <p className="task-panel-subtitle">
              {completedCount}/{totalCount} bloques · Sólo uno cada vez.
            </p>
          </div>

          <button
            type="button"
            className="task-collapse-btn"
            onClick={isMobile ? () => setIsMobileSheetOpen(false) : toggleSidebar}
            aria-expanded={!isCollapsed}
            aria-label={
              isMobile
                ? 'Cerrar panel de bloques'
                : isCollapsed
                  ? 'Expandir panel'
                  : 'Contraer panel'
            }
            title={isMobile ? 'Cerrar' : isCollapsed ? 'Expandir' : 'Contraer'}
          >
            {isMobile || !isCollapsed ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronUp size={16} />
            )}
          </button>
        </div>

        {/* Barra fina de progreso continuo */}
        <div className="task-progress-track" aria-hidden="true">
          <div
            className="task-progress-fill"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>

        {!isCollapsed && (
        <>
          <div className="task-list kanso-scroll">
            {tasks.length === 0 ? (
              <div className="task-empty">
                <p>Sin bloques todavía. Añade uno pequeño para empezar sin presión.</p>
              </div>
            ) : (
              tasks.map((task, index) => {
                const isActive = task.id === activeTaskId;
                return (
                  <div
                    key={task.id}
                    className={`task-card ${isActive ? 'is-active' : ''} ${
                      task.completed ? 'is-completed' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="task-card-trigger"
                      onClick={() => setActiveTask(task.id)}
                      aria-expanded={isActive}
                    >
                      <span className="task-index">
                        {task.completed ? <Check size={12} strokeWidth={2.5} /> : index + 1}
                      </span>
                      <span className="task-title">{task.title}</span>
                      <span className="task-chevron">
                        {isActive ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </span>
                    </button>

                    {isActive && (
                      <div className="task-card-details">
                        <div className="task-duration-row">
                          <button
                            type="button"
                            className="stepper-btn"
                            onClick={() => adjustTaskDuration(task.id, -5)}
                            disabled={task.completed || task.durationMinutes <= 5}
                            aria-label="Restar 5 minutos"
                          >
                            <Minus size={12} />
                          </button>

                          <span className="stepper-value">
                            {task.durationMinutes} min
                          </span>

                          <button
                            type="button"
                            className="stepper-btn"
                            onClick={() => adjustTaskDuration(task.id, 5)}
                            disabled={task.completed || task.durationMinutes >= 90}
                            aria-label="Sumar 5 minutos"
                          >
                            <Plus size={12} />
                          </button>
                        </div>

                        <div className="task-inline-actions">
                          <button
                            type="button"
                            className="task-action-link"
                            onClick={() => toggleTaskCompleted(task.id)}
                          >
                            <Check size={13} />
                            <span>{task.completed ? 'Reabrir' : 'Marcar hecha'}</span>
                          </button>

                          <button
                            type="button"
                            className="task-action-link is-danger"
                            onClick={() => deleteTask(task.id)}
                            aria-label={`Eliminar ${task.title}`}
                          >
                            <Trash2 size={13} />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {isAdding ? (
              <form className="task-add-form" onSubmit={handleAddSubmit}>
                <input
                  type="text"
                  className="task-add-input"
                  placeholder="Ej. Leer 10 páginas..."
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  maxLength={60}
                  autoFocus
                />

                <div className="task-add-durations">
                  {QUICK_DURATIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      className={`duration-chip ${
                        newDuration === mins ? 'is-selected' : ''
                      }`}
                      onClick={() => setNewDuration(mins)}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>

                <div className="task-add-buttons">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setIsAdding(false);
                      setNewTitle('');
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={!newTitle.trim()}
                  >
                    Añadir
                  </button>
                </div>
              </form>
            ) : (
              <div className="task-list-footer-actions">
                <button
                  type="button"
                  className="task-add-trigger"
                  onClick={() => setIsAdding(true)}
                >
                  <Plus size={14} />
                  <span>Añadir bloque</span>
                </button>

                {allCompleted && (
                  <button
                    type="button"
                    className="task-reset-trigger"
                    onClick={resetSession}
                  >
                    <RotateCcw size={13} />
                    <span>Reiniciar sesión</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <footer className="task-panel-footer">
            <Sprout size={15} className="footer-sprout" />
            <p>
              <strong>Aquí no se pierde progreso.</strong> Si necesitas parar, el
              paisaje simplemente descansará hasta que vuelvas.
            </p>
          </footer>
          </>
        )}
      </aside>
    </>
  );
}
