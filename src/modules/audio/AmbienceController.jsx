import { useEffect, useRef } from 'react';
import { useKansoStore } from '../../store/useKansoStore';
import { ambienceEngine } from './ambienceEngine';

export function AmbienceController() {
  const ambience = useKansoStore((s) => s.ambience);
  const muted = useKansoStore((s) => s.muted);
  const volume = useKansoStore((s) => s.volume);
  const isRunning = useKansoStore((s) => s.isRunning);
  const isCheckInOpen = useKansoStore((s) => s.isCheckInOpen);
  const timerCompletedSignal = useKansoStore((s) => s.timerCompletedSignal);

  const prevSignalRef = useRef(timerCompletedSignal);

  // Desbloquear AudioContext en la primera interacción del usuario
  useEffect(() => {
    const handleFirstGesture = () => {
      ambienceEngine.unlock();
    };

    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  // Sincronizar motor de audio con el estado de la sesión
  useEffect(() => {
    ambienceEngine.sync({
      ambience,
      muted,
      volume,
      isRunning,
      isCheckInOpen,
    });
  }, [ambience, muted, volume, isRunning, isCheckInOpen]);

  // Campana suave al completar un bloque
  useEffect(() => {
    if (timerCompletedSignal > prevSignalRef.current) {
      ambienceEngine.playBlockCompleteChime(muted);
    }
    prevSignalRef.current = timerCompletedSignal;
  }, [timerCompletedSignal, muted]);

  return null;
}
