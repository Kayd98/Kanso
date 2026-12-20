import { useEffect } from 'react';
import { Pause, Volume2, X } from 'lucide-react';
import { AMBIENCES } from '../../config/ambiences';
import { useKansoStore } from '../../store/useKansoStore';
import { ambienceEngine } from '../audio/ambienceEngine';
import './PreferencesModal.css';

const VISUAL_PREFERENCES = [
  {
    key: 'largeText',
    title: 'Texto ampliado',
    description: 'Aumenta el tamaño general de lectura.',
  },
  {
    key: 'highContrast',
    title: 'Contraste reforzado',
    description: 'Define mejor textos, bordes y controles.',
  },
  {
    key: 'lowGlare',
    title: 'Bajo deslumbramiento',
    description: 'Reduce la luminosidad del paisaje.',
  },
  {
    key: 'reducedMotion',
    title: 'Movimiento reducido',
    description: 'Detiene animaciones no esenciales.',
  },
  {
    key: 'darkMode',
    title: 'Modo oscuro',
    description: 'Adapta paneles y controles a tonos oscuros.',
  },
];

export function PreferencesModal() {
  const isPreferencesOpen = useKansoStore((s) => s.isPreferencesOpen);
  const preferences = useKansoStore((s) => s.preferences);
  const ambienceId = useKansoStore((s) => s.ambience);
  const closePreferences = useKansoStore((s) => s.closePreferences);
  const togglePreference = useKansoStore((s) => s.togglePreference);
  const setAmbience = useKansoStore((s) => s.setAmbience);
  const toggleZenMode = useKansoStore((s) => s.toggleZenMode);

  useEffect(() => {
    if (!isPreferencesOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        closePreferences();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPreferencesOpen, closePreferences]);

  if (!isPreferencesOpen) return null;

  return (
    <div
      className="prefs-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prefs-heading"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          closePreferences();
        }
      }}
    >
      <div className="prefs-modal">
        <header className="prefs-header">
          <div>
            <span className="prefs-overline">PREFERENCIAS</span>
            <h2 id="prefs-heading" className="prefs-title">
              Tu espacio, a tu manera
            </h2>
            <p className="prefs-subtitle">
              Ajustes suaves que puedes cambiar en cualquier momento.
            </p>
          </div>

          <button
            type="button"
            className="prefs-close-btn"
            onClick={closePreferences}
            aria-label="Cerrar preferencias"
          >
            <X size={16} />
          </button>
        </header>

        <section className="prefs-section" aria-label="Accesibilidad visual">
          <h3 className="prefs-section-title">Accesibilidad visual</h3>

          <div className="prefs-toggle-grid">
            {VISUAL_PREFERENCES.map((item) => {
              const checked = Boolean(preferences[item.key]);
              return (
                <div key={item.key} className="prefs-toggle-row">
                  <div className="prefs-toggle-copy">
                    <span className="prefs-toggle-label">{item.title}</span>
                    <span className="prefs-toggle-desc">{item.description}</span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={item.title}
                    className={`prefs-switch ${checked ? 'is-on' : ''}`}
                    onClick={() => togglePreference(item.key)}
                  >
                    <span className="prefs-switch-thumb" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section className="prefs-section" aria-label="Textura ambiente">
          <h3 className="prefs-section-title">Textura ambiente</h3>

          <div className="prefs-ambience-grid">
            {AMBIENCES.map((item) => {
              const selected = item.id === ambienceId;
              const isSilence = item.id === 'silence';
              const displayTitle = isSilence ? 'Silencio total' : item.label;

              return (
                <button
                  key={item.id}
                  type="button"
                  className={`prefs-ambience-card ${selected ? 'is-selected' : ''}`}
                  aria-pressed={selected}
                  onClick={() => {
                    if (!isSilence) {
                      ambienceEngine.unlock();
                    }
                    setAmbience(item.id);
                  }}
                >
                  <span className="prefs-ambience-icon">
                    {isSilence ? <Pause size={15} /> : <Volume2 size={15} />}
                  </span>
                  <span className="prefs-ambience-title">{displayTitle}</span>
                  <span className="prefs-ambience-desc">{item.description}</span>
                </button>
              );
            })}
          </div>
        </section>

        <button type="button" className="prefs-zen-card" onClick={toggleZenMode}>
          <div className="prefs-zen-copy">
            <span className="prefs-zen-title">Modo zen</span>
            <span className="prefs-zen-desc">
              Oculta toda la interfaz y deja sólo el paisaje.
            </span>
          </div>
          <kbd className="prefs-kbd">H</kbd>
        </button>
      </div>
    </div>
  );
}
