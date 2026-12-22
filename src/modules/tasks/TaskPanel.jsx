import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sprout,
  Trash2,
  X,
} from 'lucide-react';
import {
  clampDuration,
  computeSessionMetrics,
  MAX_TASK_MINUTES,
  MAX_TASKS,
  MIN_TASK_MINUTES,
  useKansoStore,
} from '../../store/useKansoStore';
import { ambienceEngine } from '../audio/ambienceEngine';
import './TaskPanel.css';

const QUICK_DURATIONS = [15, 25, 45, 60];

export function TaskPanel() {
  const blockTitle = useKansoStore((s) => s.blockTitle);
  const tasks = useKansoStore((s) => s.tasks);
  const activeTaskId = useKansoStore((s) => s.activeTaskId);
  const isRunning = useKansoStore((s) => s.isRunning);
  const isSidebarCollapsed = useKansoStore((s) => s.isSidebarCollapsed);
  const previewProgress = useKansoStore((s) => s.previewProgress);
  const setBlockTitle = useKansoStore((s) => s.setBlockTitle);
  const setActiveTask = useKansoStore((s) => s.setActiveTask);
  const toggleTaskTimer = useKansoStore((s) => s.toggleTaskTimer);
  const adjustTaskDuration = useKansoStore((s) => s.adjustTaskDuration);
  const addTask = useKansoStore((s) => s.addTask);
  const addSubtask = useKansoStore((s) => s.addSubtask);
  const toggleSubtask = useKansoStore((s) => s.toggleSubtask);
  const deleteSubtask = useKansoStore((s) => s.deleteSubtask);
  const deleteTask = useKansoStore((s) => s.deleteTask);
  const reorderTasks = useKansoStore((s) => s.reorderTasks);
  const toggleTaskCompleted = useKansoStore((s) => s.toggleTaskCompleted);
  const resetSession = useKansoStore((s) => s.resetSession);
  const toggleSidebar = useKansoStore((s) => s.toggleSidebar);

  const listRef = useRef(null);
  const cardRefs = useRef({});
  const dragRef = useRef(null);
  const [draggingTaskId, setDraggingTaskId] = useState(null);

  const [isEditingBlockTitle, setIsEditingBlockTitle] = useState(false);
  const [blockTitleDraft, setBlockTitleDraft] = useState('');
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDuration, setNewDuration] = useState(15);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false
  );
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);

  useEffect(() => {
    setSubtaskDraft('');
  }, [activeTaskId]);

  const applyDraggedTransform = () => {
    const drag = dragRef.current;
    if (!drag) return;
    const el = cardRefs.current[drag.taskId];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const naturalTop = rect.top - drag.offsetY;
    const nextOffsetY = drag.lastClientY - drag.grabOffsetY - naturalTop;
    drag.offsetY = nextOffsetY;
    el.style.transform = `translate3d(0, ${nextOffsetY}px, 0)`;
  };

  useLayoutEffect(() => {
    if (draggingTaskId) {
      applyDraggedTransform();
    }
  }, [tasks, draggingTaskId]);

  useEffect(() => {
    return () => {
      const drag = dragRef.current;
      if (!drag) return;
      window.removeEventListener('pointermove', drag.onMove);
      window.removeEventListener('pointerup', drag.onEnd);
      window.removeEventListener('pointercancel', drag.onEnd);
      const el = cardRefs.current[drag.taskId];
      if (el) el.style.transform = '';
      document.body.style.userSelect = drag.prevUserSelect;
      dragRef.current = null;
    };
  }, []);

  const finishDrag = () => {
    const drag = dragRef.current;
    if (!drag) return;
    window.removeEventListener('pointermove', drag.onMove);
    window.removeEventListener('pointerup', drag.onEnd);
    window.removeEventListener('pointercancel', drag.onEnd);
    const el = cardRefs.current[drag.taskId];
    if (el) el.style.transform = '';
    document.body.style.userSelect = drag.prevUserSelect;
    dragRef.current = null;
    setDraggingTaskId(null);
  };

  const handleDragMove = (event) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag.lastClientY = event.clientY;

    const listEl = listRef.current;
    if (listEl) {
      const listRect = listEl.getBoundingClientRect();
      if (event.clientY < listRect.top + 36) {
        listEl.scrollTop -= 8;
      } else if (event.clientY > listRect.bottom - 36) {
        listEl.scrollTop += 8;
      }
    }

    const currentTasks = useKansoStore.getState().tasks;
    const currentIndex = currentTasks.findIndex((t) => t.id === drag.taskId);
    if (currentIndex > 0) {
      const prevEl = cardRefs.current[currentTasks[currentIndex - 1].id];
      if (prevEl) {
        const prevRect = prevEl.getBoundingClientRect();
        if (event.clientY < prevRect.top + prevRect.height * 0.5) {
          reorderTasks(currentIndex, currentIndex - 1);
          applyDraggedTransform();
          return;
        }
      }
    }
    if (currentIndex >= 0 && currentIndex < currentTasks.length - 1) {
      const nextEl = cardRefs.current[currentTasks[currentIndex + 1].id];
      if (nextEl) {
        const nextRect = nextEl.getBoundingClientRect();
        if (event.clientY > nextRect.top + nextRect.height * 0.5) {
          reorderTasks(currentIndex, currentIndex + 1);
          applyDraggedTransform();
          return;
        }
      }
    }

    applyDraggedTransform();
  };

  const handleDragStart = (event, taskId) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    const cardEl = cardRefs.current[taskId];
    if (!cardEl) return;
    const rect = cardEl.getBoundingClientRect();
    const onMove = (e) => handleDragMove(e);
    const onEnd = () => finishDrag();
    dragRef.current = {
      taskId,
      pointerId: event.pointerId,
      grabOffsetY: event.clientY - rect.top,
      lastClientY: event.clientY,
      offsetY: 0,
      prevUserSelect: document.body.style.userSelect,
      onMove,
      onEnd,
    };
    document.body.style.userSelect = 'none';
    setDraggingTaskId(taskId);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  const handleDragKeyDown = (event, index) => {
    if (event.key === 'ArrowUp' && index > 0) {
      event.preventDefault();
      reorderTasks(index, index - 1);
    } else if (event.key === 'ArrowDown' && index < tasks.length - 1) {
      event.preventDefault();
      reorderTasks(index, index + 1);
    }
  };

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
  const hasReachedTaskLimit = tasks.length >= MAX_TASKS;
  const isCollapsed = isMobile ? false : isSidebarCollapsed;

  const displayBlockTitle = blockTitle.trim();

  const commitBlockTitle = () => {
    setBlockTitle(blockTitleDraft.trim());
    setIsEditingBlockTitle(false);
  };

  const cancelBlockTitle = () => {
    setBlockTitleDraft(blockTitle);
    setIsEditingBlockTitle(false);
  };

  const handleAddSubmit = (event) => {
    event.preventDefault();
    if (!newTitle.trim() || hasReachedTaskLimit) return;
    addTask(newTitle, newDuration);
    setNewTitle('');
    setNewDuration(15);
    setIsAdding(false);
  };

  const handleAddSubtask = (event, taskId) => {
    event.preventDefault();
    if (!subtaskDraft.trim()) return;
    addSubtask(taskId, subtaskDraft);
    setSubtaskDraft('');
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
          <span
            className="task-mobile-trigger-label"
            title={displayBlockTitle || 'Bloques'}
          >
            {displayBlockTitle || 'Bloques'}
          </span>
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
          <div className="task-panel-header-main">
            <span className="task-panel-overline">BLOQUE DE TRABAJO</span>
            {isEditingBlockTitle ? (
              <form
                className="task-panel-title-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  commitBlockTitle();
                }}
              >
                <input
                  type="text"
                  className="task-panel-title-input"
                  value={blockTitleDraft}
                  onChange={(e) => setBlockTitleDraft(e.target.value)}
                  onBlur={commitBlockTitle}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      cancelBlockTitle();
                    }
                  }}
                  placeholder="Ej. Entrega TFG, Estudio..."
                  maxLength={50}
                  autoFocus
                  aria-label="Nombre del bloque de trabajo"
                />
              </form>
            ) : (
              <button
                type="button"
                className="task-panel-title-btn"
                onClick={() => {
                  setBlockTitleDraft(blockTitle);
                  setIsEditingBlockTitle(true);
                }}
                title="Cambiar nombre del bloque"
                aria-label="Cambiar nombre del bloque"
              >
                <h2 className="task-panel-title">
                  {displayBlockTitle || 'Un paso cada vez'}
                </h2>
                <Pencil size={13} className="task-panel-title-edit-icon" aria-hidden="true" />
              </button>
            )}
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
          <div className="task-list kanso-scroll" ref={listRef}>
            {tasks.length === 0 ? (
              <div className="task-empty">
                <p>Sin bloques todavía. Añade uno pequeño para empezar sin presión.</p>
              </div>
            ) : (
              tasks.map((task, index) => {
                const isActive = task.id === activeTaskId;
                const isTaskRunning = isActive && isRunning;
                const canRunTask = !task.completed && task.remainingSeconds > 0;
                const hasElapsed = task.remainingSeconds < task.durationMinutes * 60;
                const isDragging = task.id === draggingTaskId;
                const subtasks = task.subtasks || [];
                const doneSubtasks = subtasks.filter((sub) => sub.done).length;
                return (
                  <div
                    key={task.id}
                    ref={(el) => {
                      if (el) cardRefs.current[task.id] = el;
                      else delete cardRefs.current[task.id];
                    }}
                    className={`task-card ${isActive ? 'is-active' : ''} ${
                      isTaskRunning ? 'is-running' : ''
                    } ${task.completed ? 'is-completed' : ''} ${isDragging ? 'is-dragging' : ''}`}
                  >
                    <div className="task-card-row">
                      {tasks.length > 1 && (
                        <button
                          type="button"
                          className="task-drag-handle"
                          onPointerDown={(e) => handleDragStart(e, task.id)}
                          onKeyDown={(e) => handleDragKeyDown(e, index)}
                          aria-label={`Reordenar ${task.title}. Arrastra o usa flechas arriba y abajo`}
                          title="Arrastrar para reordenar"
                        >
                          <GripVertical size={14} aria-hidden="true" />
                        </button>
                      )}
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
                        {subtasks.length > 0 && (
                          <span
                            className={`task-subtask-badge ${
                              doneSubtasks === subtasks.length ? 'is-all-done' : ''
                            }`}
                          >
                            {doneSubtasks}/{subtasks.length}
                          </span>
                        )}
                        <span className="task-chevron">
                          {isActive ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </span>
                      </button>
                      {canRunTask && (
                        <button
                          type="button"
                          className={`task-play-btn ${isTaskRunning ? 'is-running' : ''}`}
                          onClick={() => {
                            ambienceEngine.unlock();
                            toggleTaskTimer(task.id);
                          }}
                          aria-label={
                            isTaskRunning
                              ? `Pausar ${task.title}`
                              : hasElapsed
                                ? `Reanudar ${task.title}`
                                : `Comenzar ${task.title}`
                          }
                          title={isTaskRunning ? 'Pausar' : hasElapsed ? 'Reanudar' : 'Comenzar'}
                        >
                          {isTaskRunning ? (
                            <Pause size={12} fill="currentColor" aria-hidden="true" />
                          ) : (
                            <Play size={12} fill="currentColor" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>

                    {isActive && (
                      <div className="task-card-details">
                        <div className="task-duration-row">
                          <button
                            type="button"
                            className="stepper-btn"
                            onClick={() => adjustTaskDuration(task.id, -5)}
                            disabled={task.completed || task.durationMinutes <= MIN_TASK_MINUTES}
                            aria-label="Restar 5 minutos"
                          >
                            -5
                          </button>

                          <button
                            type="button"
                            className="stepper-btn"
                            onClick={() => adjustTaskDuration(task.id, -1)}
                            disabled={task.completed || task.durationMinutes <= MIN_TASK_MINUTES}
                            aria-label="Restar 1 minuto"
                          >
                            -1
                          </button>

                          <span className="stepper-value">
                            {task.durationMinutes} min
                          </span>

                          <button
                            type="button"
                            className="stepper-btn"
                            onClick={() => adjustTaskDuration(task.id, 1)}
                            disabled={task.completed || task.durationMinutes >= MAX_TASK_MINUTES}
                            aria-label="Sumar 1 minuto"
                          >
                            +1
                          </button>

                          <button
                            type="button"
                            className="stepper-btn"
                            onClick={() => adjustTaskDuration(task.id, 5)}
                            disabled={task.completed || task.durationMinutes >= MAX_TASK_MINUTES}
                            aria-label="Sumar 5 minutos"
                          >
                            +5
                          </button>
                        </div>

                        <div className="task-checklist">
                          {subtasks.length > 0 && (
                            <>
                              <div className="task-checklist-header">
                                <span>Subtareas</span>
                                <span>
                                  {doneSubtasks}/{subtasks.length}
                                </span>
                              </div>
                              <ul className="subtask-list">
                                {subtasks.map((sub) => (
                                  <li
                                    key={sub.id}
                                    className={`subtask-item ${sub.done ? 'is-done' : ''}`}
                                  >
                                    <button
                                      type="button"
                                      role="checkbox"
                                      aria-checked={sub.done}
                                      className="subtask-toggle"
                                      onClick={() => toggleSubtask(task.id, sub.id)}
                                    >
                                      <span className="subtask-box" aria-hidden="true">
                                        {sub.done && <Check size={11} strokeWidth={2.8} />}
                                      </span>
                                      <span className="subtask-text">{sub.text}</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="subtask-remove-btn"
                                      onClick={() => deleteSubtask(task.id, sub.id)}
                                      aria-label={`Eliminar subtarea ${sub.text}`}
                                    >
                                      <X size={12} />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            </>
                          )}

                          <form
                            className="subtask-add-row"
                            onSubmit={(e) => handleAddSubtask(e, task.id)}
                          >
                            <input
                              type="text"
                              className="subtask-add-input"
                              placeholder="Añadir subtarea..."
                              value={subtaskDraft}
                              onChange={(e) => setSubtaskDraft(e.target.value)}
                              maxLength={80}
                              aria-label="Nueva subtarea"
                            />
                            <button
                              type="submit"
                              className="subtask-add-btn"
                              disabled={!subtaskDraft.trim()}
                              aria-label="Añadir subtarea"
                            >
                              <Plus size={13} />
                            </button>
                          </form>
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

            {isAdding && !hasReachedTaskLimit ? (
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

                <div className="task-duration-row is-form">
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => setNewDuration((prev) => clampDuration(prev - 5))}
                    disabled={newDuration <= MIN_TASK_MINUTES}
                    aria-label="Restar 5 minutos"
                  >
                    -5
                  </button>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => setNewDuration((prev) => clampDuration(prev - 1))}
                    disabled={newDuration <= MIN_TASK_MINUTES}
                    aria-label="Restar 1 minuto"
                  >
                    -1
                  </button>
                  <span className="stepper-value">{newDuration} min</span>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => setNewDuration((prev) => clampDuration(prev + 1))}
                    disabled={newDuration >= MAX_TASK_MINUTES}
                    aria-label="Sumar 1 minuto"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => setNewDuration((prev) => clampDuration(prev + 5))}
                    disabled={newDuration >= MAX_TASK_MINUTES}
                    aria-label="Sumar 5 minutos"
                  >
                    +5
                  </button>
                </div>

                <div className="task-add-buttons">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setIsAdding(false);
                      setNewTitle('');
                      setNewDuration(15);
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
                {hasReachedTaskLimit ? (
                  <p className="task-limit-note">
                    Máximo {MAX_TASKS} tareas por bloque para cuidar tu foco.
                  </p>
                ) : (
                  <button
                    type="button"
                    className="task-add-trigger"
                    onClick={() => setIsAdding(true)}
                  >
                    <Plus size={14} />
                    <span>Añadir bloque</span>
                  </button>
                )}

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
