import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Sprout, Volume2, VolumeX, X } from 'lucide-react';
import { SCENARIO_MAP } from '../../config/scenarios';
import { useKansoStore } from '../../store/useKansoStore';
import {
  playCompletionChime,
  playSoftClick,
  speakCue,
  stopSpeech,
} from './activationAudio';
import { StretchIllustration } from './StretchIllustration';
import {
  BODY_NEED_OPTIONS,
  ENERGY_OPTIONS,
  MOVEMENT_OPTIONS,
  STRETCH_EXERCISES,
  TOTAL_ACTIVATION_SECONDS,
} from './stretches';
import './CheckInModal.css';

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function ModalArtwork({ colors }) {
  return (
    <svg
      className="checkin-artwork-svg"
      viewBox="0 0 320 500"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="checkin-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colors.skyTop} />
          <stop offset="100%" stopColor={colors.skyBottom} />
        </linearGradient>
        <linearGradient id="checkin-mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colors.skyBottom} stopOpacity="0" />
          <stop offset="75%" stopColor={colors.skyBottom} stopOpacity="0.72" />
          <stop offset="100%" stopColor={colors.ground} stopOpacity="0.28" />
        </linearGradient>
      </defs>

      <rect width="320" height="500" fill="url(#checkin-sky)" />
      <circle cx="242" cy="76" r="22" fill={colors.sun} opacity="0.85" />

      {/* Picos característicos de Kanso */}
      <polygon points="-20,340 88,65 198,340" fill={colors.mountainFar} opacity="0.88" />
      <polygon points="120,340 240,86 350,340" fill={colors.mountainFar} opacity="0.95" />
      <polygon points="-30,360 110,210 260,360" fill={colors.mountainNear} opacity="0.86" />

      <rect x="0" y="245" width="320" height="125" fill="url(#checkin-mist)" />

      {/* Pradera y sendero */}
      <polygon points="0,335 320,315 320,500 0,500" fill={colors.ground} />
      <polygon points="168,500 220,326 290,320 282,500" fill={colors.groundPath} opacity="0.8" />

      {/* Árboles y piedritas */}
      <g transform="translate(88 378)">
        <rect x="-2.5" y="0" width="5" height="22" rx="2.5" fill={colors.treeTrunk} />
        <circle cx="0" cy="-12" r="17" fill={colors.treeCanopy} />
      </g>
      <g transform="translate(152 365) scale(0.86)">
        <rect x="-2.5" y="0" width="5" height="22" rx="2.5" fill={colors.treeTrunk} />
        <circle cx="0" cy="-12" r="16" fill={colors.treeCanopy} />
      </g>
      <g transform="translate(178 395) scale(0.95)">
        <rect x="-2.5" y="0" width="5" height="22" rx="2.5" fill={colors.treeTrunk} />
        <circle cx="0" cy="-12" r="17" fill={colors.treeCanopy} />
      </g>
      <g transform="translate(278 360) scale(0.8)">
        <rect x="-2.5" y="0" width="5" height="22" rx="2.5" fill={colors.treeTrunk} />
        <circle cx="0" cy="-12" r="16" fill={colors.treeCanopy} />
      </g>

      {[0, 1, 2].map((i) => (
        <ellipse
          key={i}
          cx={118 + i * 18}
          cy={446}
          rx={4}
          ry={7.5}
          fill={colors.sun}
          opacity="0.55"
        />
      ))}
    </svg>
  );
}

export function CheckInModal() {
  const isCheckInOpen = useKansoStore((s) => s.isCheckInOpen);
  const scenarioId = useKansoStore((s) => s.scenario);
  const muted = useKansoStore((s) => s.muted);
  const completeCheckIn = useKansoStore((s) => s.completeCheckIn);
  const skipCheckIn = useKansoStore((s) => s.skipCheckIn);

  const [step, setStep] = useState(1); // 1 | 2 | 3 | 'activation'
  const [energy, setEnergy] = useState(null);
  const [bodyNeed, setBodyNeed] = useState(null);
  const [movement, setMovement] = useState(null);

  const [activationRemaining, setActivationRemaining] = useState(TOTAL_ACTIVATION_SECONDS);
  const [isActivationPaused, setIsActivationPaused] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(!muted);

  const prevExerciseIdxRef = useRef(-1);
  const completedChimePlayedRef = useRef(false);

  const scenario = SCENARIO_MAP[scenarioId] ?? SCENARIO_MAP.verde;

  // Reiniciar estado interno cada vez que se abre el modal
  useEffect(() => {
    if (!isCheckInOpen) {
      stopSpeech();
      return undefined;
    }
    setStep(1);
    setEnergy(null);
    setBodyNeed(null);
    setMovement(null);
    setActivationRemaining(TOTAL_ACTIVATION_SECONDS);
    setIsActivationPaused(false);
    setVoiceEnabled(!muted);
    prevExerciseIdxRef.current = -1;
    completedChimePlayedRef.current = false;
    return () => stopSpeech();
  }, [isCheckInOpen, muted]);

  // Atajo Escape para saltar sin fricción
  useEffect(() => {
    if (!isCheckInOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        stopSpeech();
        skipCheckIn();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCheckInOpen, skipCheckIn]);

  // Cuenta atrás de 2 minutos en modo activación
  useEffect(() => {
    if (!isCheckInOpen || step !== 'activation' || isActivationPaused) {
      return undefined;
    }
    if (activationRemaining <= 0) return undefined;

    const timerId = window.setInterval(() => {
      setActivationRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isCheckInOpen, step, isActivationPaused, activationRemaining]);

  const currentExerciseIndex = useMemo(() => {
    const elapsed = TOTAL_ACTIVATION_SECONDS - activationRemaining;
    return Math.min(STRETCH_EXERCISES.length - 1, Math.floor(elapsed / 30));
  }, [activationRemaining]);

  const currentExercise = STRETCH_EXERCISES[currentExerciseIndex];
  const isActivationDone = activationRemaining === 0;

  // Anuncio por voz y clic suave al cambiar de ejercicio o terminar
  useEffect(() => {
    if (!isCheckInOpen || step !== 'activation') return;

    if (isActivationDone) {
      if (!completedChimePlayedRef.current) {
        completedChimePlayedRef.current = true;
        playCompletionChime();
        if (voiceEnabled) {
          speakCue('Activación completada. Cuando quieras, puedes empezar tu bloque de foco.');
        }
      }
      return;
    }

    if (prevExerciseIdxRef.current !== currentExerciseIndex) {
      prevExerciseIdxRef.current = currentExerciseIndex;
      playSoftClick();
      if (voiceEnabled) {
        speakCue(currentExercise.speech);
      }
    }
  }, [
    isCheckInOpen,
    step,
    currentExerciseIndex,
    currentExercise,
    isActivationDone,
    voiceEnabled,
  ]);

  if (!isCheckInOpen) return null;

  const selectedEnergyObj = ENERGY_OPTIONS.find((opt) => opt.id === energy);
  const selectedBodyObj = BODY_NEED_OPTIONS.find((opt) => opt.id === bodyNeed);

  const handleClose = () => {
    stopSpeech();
    skipCheckIn();
  };

  const handleFinishSessionPrep = () => {
    if (movement === 'activate') {
      setActivationRemaining(TOTAL_ACTIVATION_SECONDS);
      setIsActivationPaused(false);
      prevExerciseIdxRef.current = -1;
      completedChimePlayedRef.current = false;
      setStep('activation');
      return;
    }
    stopSpeech();
    completeCheckIn(
      { energy, bodyNeed, movement },
      selectedEnergyObj?.note ?? null
    );
  };

  const handleFinishActivation = () => {
    stopSpeech();
    completeCheckIn(
      { energy, bodyNeed, movement: 'activate' },
      'Cuerpo activado. Ya puedes comenzar a tu ritmo.'
    );
  };

  const toggleVoiceGuide = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stopSpeech();
      } else if (step === 'activation' && !isActivationDone) {
        speakCue(currentExercise.speech);
      }
      return next;
    });
  };

  const activeBarStep = step === 'activation' ? 3 : step;

  return (
    <div
      className="checkin-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-heading"
    >
      <div className="checkin-modal">
        <div className="checkin-artwork">
          <ModalArtwork colors={scenario.sceneColors} />
        </div>

        <div className="checkin-content">
          <div className="checkin-top-row">
            <div className="checkin-brand">
              <span
                className="checkin-brand-badge"
                style={{ backgroundColor: scenario.sceneColors.accent }}
              >
                <Sprout size={14} />
              </span>
              <span className="checkin-brand-name">Kanso</span>
            </div>

            <button
              type="button"
              className="checkin-close-btn"
              onClick={handleClose}
              aria-label="Cerrar check-in e ir al bloque de foco"
              title="Cerrar"
            >
              <X size={15} />
            </button>
          </div>

          {/* Barra de progreso de 3 pasos */}
          <div className="checkin-progress-bars" aria-label="Progreso del check-in">
            {[1, 2, 3].map((barIndex) => {
              const canJumpBack = step !== 'activation' && barIndex < step;
              return (
                <button
                  key={barIndex}
                  type="button"
                  disabled={!canJumpBack}
                  onClick={() => canJumpBack && setStep(barIndex)}
                  className={`checkin-bar ${
                    activeBarStep >= barIndex ? 'is-filled' : ''
                  } ${canJumpBack ? 'is-clickable' : ''}`}
                  aria-label={`Paso ${barIndex}`}
                />
              );
            })}
          </div>

          {/* PASO 1 — Energía */}
          {step === 1 && (
            <div className="checkin-step">
              <span className="checkin-overline">PRIMERO, TÚ</span>
              <h2 id="checkin-heading" className="checkin-title">
                ¿Cómo está tu energía ahora?
              </h2>
              <p className="checkin-subtitle">
                No hay una respuesta correcta. Solo tómate un segundo para notarlo.
              </p>

              <div className="checkin-options">
                {ENERGY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`checkin-option-btn ${
                      energy === opt.id ? 'is-selected' : ''
                    }`}
                    onClick={() => setEnergy(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="checkin-footer-actions">
                <button
                  type="button"
                  className="checkin-primary-btn"
                  disabled={!energy}
                  onClick={() => setStep(2)}
                >
                  Continuar
                </button>
              </div>
            </div>
          )}

          {/* PASO 2 — Cuerpo */}
          {step === 2 && (
            <div className="checkin-step">
              <span className="checkin-overline">UNA PAUSA BREVE</span>
              <h2 id="checkin-heading" className="checkin-title">
                ¿Qué necesita tu cuerpo?
              </h2>
              <p className="checkin-subtitle">
                No hay una respuesta correcta. Solo tómate un segundo para notarlo.
              </p>

              <div className="checkin-options">
                {BODY_NEED_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`checkin-option-btn ${
                      bodyNeed === opt.id ? 'is-selected' : ''
                    }`}
                    onClick={() => setBodyNeed(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {selectedBodyObj?.hint && (
                <p className="checkin-whisper">{selectedBodyObj.hint}</p>
              )}

              <div className="checkin-footer-actions">
                <button
                  type="button"
                  className="checkin-primary-btn"
                  disabled={!bodyNeed}
                  onClick={() => setStep(3)}
                >
                  Continuar
                </button>
              </div>
            </div>
          )}

          {/* PASO 3 — Movimiento */}
          {step === 3 && (
            <div className="checkin-step">
              <span className="checkin-overline">ANTES DE EMPEZAR</span>
              <h2 id="checkin-heading" className="checkin-title">
                ¿Te has movido un poco hoy?
              </h2>
              <p className="checkin-subtitle">
                No hay una respuesta correcta. Solo tómate un segundo para notarlo.
              </p>

              <div className="checkin-options">
                {MOVEMENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`checkin-option-btn ${
                      movement === opt.id ? 'is-selected' : ''
                    }`}
                    onClick={() => setMovement(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="checkin-footer-actions">
                <button
                  type="button"
                  className="checkin-primary-btn"
                  disabled={!movement}
                  onClick={handleFinishSessionPrep}
                >
                  Preparar mi sesión
                </button>
              </div>
            </div>
          )}

          {/* PASO 4 — Activación suave (2 min) */}
          {step === 'activation' && (
            <div className="checkin-step">
              <span className="checkin-overline">ACTIVACIÓN SUAVE</span>
              <h2 id="checkin-heading" className="checkin-title">
                Despierta el cuerpo
              </h2>

              <div className="activation-box">
                <StretchIllustration exerciseId={currentExercise.id} />

                <div className="activation-details">
                  <div className="activation-countdown">
                    {formatCountdown(activationRemaining)}
                  </div>
                  <p className="activation-instruction">
                    {isActivationDone
                      ? 'Activación completada. Ya estás listo para empezar con calma.'
                      : currentExercise.instruction}
                  </p>

                  <div className="activation-dots" aria-label="Ejercicio actual">
                    {STRETCH_EXERCISES.map((ex, idx) => (
                      <span
                        key={ex.id}
                        className={`activation-dot ${
                          idx === currentExerciseIndex && !isActivationDone
                            ? 'is-current'
                            : idx < currentExerciseIndex || isActivationDone
                              ? 'is-done'
                              : ''
                        }`}
                        title={ex.title}
                      />
                    ))}
                    <span className="activation-step-count">
                      {isActivationDone ? '4/4' : `${currentExerciseIndex + 1}/4`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="activation-controls-row">
                {!isActivationDone && (
                  <button
                    type="button"
                    className="activation-chip-btn"
                    onClick={() => setIsActivationPaused((p) => !p)}
                  >
                    {isActivationPaused ? <Play size={13} /> : <Pause size={13} />}
                    <span>{isActivationPaused ? 'Reanudar' : 'Pausar'}</span>
                  </button>
                )}

                <button
                  type="button"
                  className={`activation-chip-btn ${voiceEnabled ? 'is-active' : ''}`}
                  onClick={toggleVoiceGuide}
                >
                  {voiceEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                  <span>{voiceEnabled ? 'Voz guía activa' : 'Voz guía silenciada'}</span>
                </button>
              </div>

              <div className="checkin-footer-actions">
                <button
                  type="button"
                  className="checkin-primary-btn is-dark"
                  onClick={handleFinishActivation}
                >
                  {isActivationDone
                    ? '¡Listo! Empezar mi sesión'
                    : 'Listo antes de tiempo / Empezar ya'}
                </button>
              </div>
            </div>
          )}

          <div className="checkin-skip-wrap">
            <button
              type="button"
              className="checkin-skip-link"
              onClick={handleClose}
            >
              Ir directo al bloque de foco
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
