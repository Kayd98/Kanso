import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  Mountain,
  StickyNote,
  Volume2,
} from 'lucide-react';
import { AMBIENCES, AMBIENCE_MAP } from '../../config/ambiences';
import { SCENARIOS, SCENARIO_MAP } from '../../config/scenarios';
import { useKansoStore } from '../../store/useKansoStore';
import { ambienceEngine } from '../audio/ambienceEngine';
import './BottomDock.css';

export function BottomDock() {
  const ambienceId = useKansoStore((s) => s.ambience);
  const scenarioId = useKansoStore((s) => s.scenario);
  const volume = useKansoStore((s) => s.volume);
  const muted = useKansoStore((s) => s.muted);
  const showPostIt = useKansoStore((s) => s.showPostIt);
  const showClock = useKansoStore((s) => s.showClock);
  const setAmbience = useKansoStore((s) => s.setAmbience);
  const setScenario = useKansoStore((s) => s.setScenario);
  const setVolume = useKansoStore((s) => s.setVolume);
  const togglePostIt = useKansoStore((s) => s.togglePostIt);
  const toggleClock = useKansoStore((s) => s.toggleClock);

  const [openMenu, setOpenMenu] = useState(null); // 'ambience' | 'scenario' | null
  const dockRef = useRef(null);

  const currentAmbience = AMBIENCE_MAP[ambienceId] ?? AMBIENCES[0];
  const currentScenario = SCENARIO_MAP[scenarioId] ?? SCENARIOS[0];

  useEffect(() => {
    if (!openMenu) return undefined;

    const handlePointerDown = (event) => {
      if (dockRef.current && !dockRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  return (
    <nav
      ref={dockRef}
      className="bottom-dock kanso-hud-interactive"
      aria-label="Controles de entorno"
    >
      {/* Selector de Ambiente */}
      <div className="dock-dropdown-wrap">
        {openMenu === 'ambience' && (
          <div className="dock-popover" role="menu" aria-label="Seleccionar sonido ambiente">
            {AMBIENCES.map((item) => {
              const selected = item.id === ambienceId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  className={`dock-menu-item ${selected ? 'is-selected' : ''}`}
                  onClick={() => {
                    if (item.id !== 'silence') {
                      ambienceEngine.unlock();
                    }
                    setAmbience(item.id);
                    setOpenMenu(null);
                  }}
                >
                  <span className="dock-menu-text">{item.label}</span>
                  {selected && <Check size={14} />}
                </button>
              );
            })}

            <div className="dock-volume-block">
              <div className="dock-volume-header">
                <span>Volumen</span>
                <span>{muted || ambienceId === 'silence' ? 'Silencio' : `${Math.round(volume * 100)}%`}</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round(volume * 100)}
                onChange={(e) => {
                  ambienceEngine.unlock();
                  setVolume(Number(e.target.value) / 100);
                }}
                className="dock-volume-slider"
                aria-label="Volumen del sonido ambiente"
              />
            </div>
          </div>
        )}

        <button
          type="button"
          className={`dock-pill ${openMenu === 'ambience' ? 'is-open' : ''}`}
          aria-haspopup="menu"
          aria-expanded={openMenu === 'ambience'}
          onClick={() =>
            setOpenMenu((prev) => (prev === 'ambience' ? null : 'ambience'))
          }
        >
          <Volume2 size={14} className="dock-pill-icon" />
          <span className="dock-pill-key">Ambiente</span>
          <span className="dock-pill-value">{currentAmbience.label}</span>
          {!muted && ambienceId !== 'silence' && (
            <span className="dock-audio-dot" aria-hidden="true" />
          )}
          <ChevronDown size={13} className="dock-pill-chevron" />
        </button>
      </div>

      {/* Selector de Escenario */}
      <div className="dock-dropdown-wrap">
        {openMenu === 'scenario' && (
          <div className="dock-popover" role="menu" aria-label="Seleccionar escenario">
            {SCENARIOS.map((item) => {
              const selected = item.id === scenarioId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  className={`dock-menu-item ${selected ? 'is-selected' : ''}`}
                  onClick={() => {
                    setScenario(item.id);
                    setOpenMenu(null);
                  }}
                >
                  <span className="dock-menu-text">{item.label}</span>
                  {selected && <Check size={14} />}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          className={`dock-pill ${openMenu === 'scenario' ? 'is-open' : ''}`}
          aria-haspopup="menu"
          aria-expanded={openMenu === 'scenario'}
          onClick={() =>
            setOpenMenu((prev) => (prev === 'scenario' ? null : 'scenario'))
          }
        >
          <Mountain size={14} className="dock-pill-icon" />
          <span className="dock-pill-key">Escenario</span>
          <span className="dock-pill-value">{currentScenario.label}</span>
          <ChevronDown size={13} className="dock-pill-chevron" />
        </button>
      </div>

      {/* Post-it */}
      <button
        type="button"
        className={`dock-pill ${showPostIt ? 'is-active' : ''}`}
        aria-pressed={showPostIt}
        onClick={togglePostIt}
      >
        <StickyNote size={14} className="dock-pill-icon" />
        <span className="dock-pill-value">Post-it</span>
      </button>

      {/* Reloj */}
      <button
        type="button"
        className={`dock-pill ${showClock ? 'is-active' : ''}`}
        aria-pressed={showClock}
        onClick={toggleClock}
      >
        <Clock size={14} className="dock-pill-icon" />
        <span className="dock-pill-value">Reloj</span>
      </button>
    </nav>
  );
}
