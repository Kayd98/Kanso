import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SCENARIO_MAP } from '../config/scenarios';

const createInitialTasks = () => [
  {
    id: 'task-blender',
    title: 'Bocetar en Blender',
    durationMinutes: 15,
    remainingSeconds: 15 * 60,
    completed: false,
    subtasks: [],
  },
  {
    id: 'task-js',
    title: 'Programar en JS',
    durationMinutes: 25,
    remainingSeconds: 25 * 60,
    completed: false,
    subtasks: [],
  },
  {
    id: 'task-mail',
    title: 'Escribir un mail',
    durationMinutes: 10,
    remainingSeconds: 10 * 60,
    completed: false,
    subtasks: [],
  },
];

const findNextIncompleteTaskId = (tasks, excludeId = null) => {
  const candidate = tasks.find((task) => !task.completed && task.id !== excludeId);
  return candidate ? candidate.id : null;
};

export const MAX_TASKS = 6;
export const MIN_TASK_MINUTES = 1;
export const MAX_TASK_MINUTES = 180;

export const clampDuration = (minutes) =>
  Math.min(
    MAX_TASK_MINUTES,
    Math.max(MIN_TASK_MINUTES, Math.round(Number(minutes) || MIN_TASK_MINUTES))
  );

function normalizeTasks(tasks) {
  if (!Array.isArray(tasks)) return createInitialTasks();
  return tasks.slice(0, MAX_TASKS).map((task) => ({
    ...task,
    durationMinutes: clampDuration(task.durationMinutes),
    subtasks: Array.isArray(task.subtasks)
      ? task.subtasks
          .filter((sub) => sub && typeof sub.text === 'string')
          .map((sub) => ({
            id: sub.id || `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: sub.text,
            done: Boolean(sub.done),
          }))
      : [],
  }));
}

function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeSessionMetrics(tasks, previewProgress = null) {
  const totalCount = tasks.length;
  let completedCount = 0;
  let totalSeconds = 0;
  let completedOrElapsedSeconds = 0;

  for (const task of tasks) {
    const planned = task.durationMinutes * 60;
    totalSeconds += planned;

    if (task.completed) {
      completedCount += 1;
      completedOrElapsedSeconds += planned;
    } else {
      const elapsed = Math.max(0, planned - task.remainingSeconds);
      completedOrElapsedSeconds += elapsed;
    }
  }

  let progress = 0;
  if (typeof previewProgress === 'number' && !Number.isNaN(previewProgress)) {
    progress = Math.min(1, Math.max(0, previewProgress));
  } else if (totalSeconds > 0) {
    progress = Math.min(1, Math.max(0, completedOrElapsedSeconds / totalSeconds));
  }

  let phase = 0;
  if (
    progress >= 0.999 ||
    (typeof previewProgress !== 'number' && totalCount > 0 && completedCount === totalCount)
  ) {
    phase = 4;
  } else if (progress >= 0.75) {
    phase = 3;
  } else if (progress >= 0.5) {
    phase = 2;
  } else if (progress >= 0.25) {
    phase = 1;
  }

  return { progress, phase, completedCount, totalCount };
}

export const useKansoStore = create(
  persist(
    (set, get) => ({
      blockTitle: '',
      tasks: createInitialTasks(),
      activeTaskId: 'task-blender',
      isRunning: false,
      scenario: 'verde',
      ambience: 'brown-noise',
      muted: false,
      volume: 0.55,
      isSidebarCollapsed: false,
      toastMessage: null,
      previewProgress: null,
      timerCompletedSignal: 0,
      lastCheckInDate: null,
      checkInResult: null,
      isCheckInOpen: true,
      showPostIt: false,
      postItText: '',
      showClock: false,
      preferences: {
        largeText: false,
        highContrast: false,
        lowGlare: false,
        reducedMotion: false,
        darkMode: false,
      },
      isPreferencesOpen: false,
      isZenMode: false,

      setBlockTitle: (title) => set({ blockTitle: String(title ?? '').slice(0, 60) }),

      setActiveTask: (id) =>
        set((state) => {
          const exists = state.tasks.some((task) => task.id === id);
          if (!exists || state.activeTaskId === id) return state;
          return {
            activeTaskId: id,
            isRunning: false,
          };
        }),

      toggleTimer: () =>
        set((state) => {
          const activeTask = state.tasks.find((task) => task.id === state.activeTaskId);
          if (!activeTask || activeTask.completed || activeTask.remainingSeconds <= 0) {
            return { isRunning: false };
          }
          return { isRunning: !state.isRunning };
        }),

      toggleTaskTimer: (id) =>
        set((state) => {
          const target = state.tasks.find((task) => task.id === id);
          if (!target || target.completed || target.remainingSeconds <= 0) {
            return state;
          }
          if (state.activeTaskId === id) {
            return { isRunning: !state.isRunning };
          }
          return {
            activeTaskId: id,
            isRunning: true,
          };
        }),

      tickTimer: () =>
        set((state) => {
          if (!state.isRunning || !state.activeTaskId) return state;

          let completedCurrent = false;
          const updatedTasks = state.tasks.map((task) => {
            if (task.id !== state.activeTaskId || task.completed) return task;
            const nextRemaining = Math.max(0, task.remainingSeconds - 1);
            if (nextRemaining === 0) {
              completedCurrent = true;
              return { ...task, remainingSeconds: 0, completed: true };
            }
            return { ...task, remainingSeconds: nextRemaining };
          });

          if (!completedCurrent) {
            return { tasks: updatedTasks };
          }

          const nextActiveId = findNextIncompleteTaskId(updatedTasks);
          return {
            tasks: updatedTasks,
            isRunning: false,
            activeTaskId: nextActiveId ?? state.activeTaskId,
            timerCompletedSignal: state.timerCompletedSignal + 1,
            toastMessage: 'Bloque completado. Puedes descansar o pasar al siguiente.',
          };
        }),

      adjustTaskDuration: (id, deltaMinutes) =>
        set((state) => ({
          tasks: state.tasks.map((task) => {
            if (task.id !== id || task.completed) return task;
            const nextMinutes = clampDuration(task.durationMinutes + deltaMinutes);
            if (nextMinutes === task.durationMinutes) return task;
            const actualDeltaSeconds = (nextMinutes - task.durationMinutes) * 60;
            const nextTotalSeconds = nextMinutes * 60;
            const minRemaining = Math.min(task.remainingSeconds, 10);
            const nextRemaining = Math.min(
              nextTotalSeconds,
              Math.max(minRemaining, task.remainingSeconds + actualDeltaSeconds)
            );

            return {
              ...task,
              durationMinutes: nextMinutes,
              remainingSeconds: nextRemaining,
            };
          }),
        })),

      addTask: (title, durationMinutes = 15) => {
        const trimmed = title.trim();
        if (!trimmed) return;
        const safeDuration = clampDuration(Number(durationMinutes) || 15);
        const newTask = {
          id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: trimmed,
          durationMinutes: safeDuration,
          remainingSeconds: safeDuration * 60,
          completed: false,
          subtasks: [],
        };

        set((state) => {
          if (state.tasks.length >= MAX_TASKS) return state;
          const updatedTasks = [...state.tasks, newTask];
          const activeTask = state.tasks.find((t) => t.id === state.activeTaskId);
          const shouldSelect = !activeTask || activeTask.completed;
          return {
            tasks: updatedTasks,
            activeTaskId: shouldSelect ? newTask.id : state.activeTaskId,
          };
        });
      },

      addSubtask: (taskId, text) => {
        const trimmed = String(text ?? '').trim();
        if (!trimmed) return;
        const newSubtask = {
          id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: trimmed.slice(0, 80),
          done: false,
        };
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === taskId
              ? { ...task, subtasks: [...(task.subtasks || []), newSubtask] }
              : task
          ),
        }));
      },

      toggleSubtask: (taskId, subtaskId) =>
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  subtasks: (task.subtasks || []).map((sub) =>
                    sub.id === subtaskId ? { ...sub, done: !sub.done } : sub
                  ),
                }
              : task
          ),
        })),

      deleteSubtask: (taskId, subtaskId) =>
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === taskId
              ? {
                  ...task,
                  subtasks: (task.subtasks || []).filter((sub) => sub.id !== subtaskId),
                }
              : task
          ),
        })),

      updateTaskTitle: (id, title) => {
        const trimmed = title.trim();
        if (!trimmed) return;
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === id ? { ...task, title: trimmed } : task
          ),
        }));
      },

      deleteTask: (id) =>
        set((state) => {
          const updatedTasks = state.tasks.filter((task) => task.id !== id);
          if (state.activeTaskId !== id) {
            return { tasks: updatedTasks };
          }
          const nextId =
            findNextIncompleteTaskId(updatedTasks) ?? updatedTasks[0]?.id ?? null;
          return {
            tasks: updatedTasks,
            activeTaskId: nextId,
            isRunning: false,
          };
        }),

      reorderTasks: (fromIndex, toIndex) =>
        set((state) => {
          if (
            fromIndex === toIndex ||
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= state.tasks.length ||
            toIndex >= state.tasks.length
          ) {
            return state;
          }
          const updatedTasks = [...state.tasks];
          const [moved] = updatedTasks.splice(fromIndex, 1);
          updatedTasks.splice(toIndex, 0, moved);
          return { tasks: updatedTasks };
        }),

      toggleTaskCompleted: (id) =>
        set((state) => {
          let toggledToCompleted = false;
          const updatedTasks = state.tasks.map((task) => {
            if (task.id !== id) return task;
            const nextCompleted = !task.completed;
            toggledToCompleted = nextCompleted;
            return {
              ...task,
              completed: nextCompleted,
              remainingSeconds: nextCompleted
                ? 0
                : Math.max(60, task.remainingSeconds || task.durationMinutes * 60),
            };
          });

          const isActive = state.activeTaskId === id;
          if (isActive && toggledToCompleted) {
            const nextId = findNextIncompleteTaskId(updatedTasks);
            return {
              tasks: updatedTasks,
              isRunning: false,
              activeTaskId: nextId ?? id,
            };
          }

          if (!toggledToCompleted) {
            const currentActive = updatedTasks.find((t) => t.id === state.activeTaskId);
            if (!currentActive || currentActive.completed) {
              return { tasks: updatedTasks, activeTaskId: id };
            }
          }

          return { tasks: updatedTasks };
        }),

      resetSession: () =>
        set((state) => {
          const resetTasks = state.tasks.map((task) => ({
            ...task,
            completed: false,
            remainingSeconds: task.durationMinutes * 60,
            subtasks: (task.subtasks || []).map((sub) => ({ ...sub, done: false })),
          }));
          return {
            tasks: resetTasks,
            activeTaskId: resetTasks[0]?.id ?? null,
            isRunning: false,
          };
        }),

      setScenario: (scenarioId) => set({ scenario: scenarioId }),

      setAmbience: (ambienceId) =>
        set((state) => ({
          ambience: ambienceId,
          muted: ambienceId === 'silence' ? state.muted : false,
        })),

      toggleMute: () => set((state) => ({ muted: !state.muted })),

      setVolume: (value) =>
        set({ volume: Math.min(1, Math.max(0, Number(value) || 0)) }),

      toggleSidebar: () =>
        set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),

      showToast: (message) => set({ toastMessage: message }),

      clearToast: () => set({ toastMessage: null }),

      setPreviewProgress: (value) => set({ previewProgress: value }),

      openCheckIn: () => set({ isCheckInOpen: true, isRunning: false }),

      completeCheckIn: (result, welcomeMessage = null) =>
        set({
          isCheckInOpen: false,
          lastCheckInDate: getTodayKey(),
          checkInResult: result,
          toastMessage: welcomeMessage,
        }),

      skipCheckIn: () =>
        set({
          isCheckInOpen: false,
          lastCheckInDate: getTodayKey(),
        }),

      togglePostIt: () => set((state) => ({ showPostIt: !state.showPostIt })),

      setPostItText: (text) => set({ postItText: text }),

      toggleClock: () => set((state) => ({ showClock: !state.showClock })),

      openPreferences: () => set({ isPreferencesOpen: true }),

      closePreferences: () => set({ isPreferencesOpen: false }),

      togglePreference: (key) =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            [key]: !state.preferences[key],
          },
        })),

      toggleZenMode: () =>
        set((state) => ({
          isZenMode: !state.isZenMode,
          isPreferencesOpen: false,
        })),

      setZenMode: (value) => set({ isZenMode: Boolean(value) }),
    }),
    {
      name: 'kanso-state-v1',
      partialize: (state) => ({
        blockTitle: state.blockTitle,
        tasks: state.tasks,
        activeTaskId: state.activeTaskId,
        scenario: state.scenario,
        ambience: state.ambience,
        muted: state.muted,
        volume: state.volume,
        isSidebarCollapsed: state.isSidebarCollapsed,
        lastCheckInDate: state.lastCheckInDate,
        showPostIt: state.showPostIt,
        postItText: state.postItText,
        showClock: state.showClock,
        preferences: state.preferences,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.tasks = normalizeTasks(state.tasks);
          if (!state.tasks.some((task) => task.id === state.activeTaskId)) {
            state.activeTaskId = state.tasks[0]?.id ?? null;
          }
          if (typeof state.blockTitle !== 'string') {
            state.blockTitle = '';
          }
          state.isRunning = false;
          state.toastMessage = null;
          state.previewProgress = null;
          state.timerCompletedSignal = 0;
          state.isPreferencesOpen = false;
          state.isZenMode = false;
          state.preferences = {
            largeText: false,
            highContrast: false,
            lowGlare: false,
            reducedMotion: false,
            darkMode: false,
            ...(state.preferences || {}),
          };
          if (!SCENARIO_MAP[state.scenario]) {
            state.scenario = 'verde';
          }
          state.isCheckInOpen = state.lastCheckInDate !== getTodayKey();
        }
      },
    }
  )
);
