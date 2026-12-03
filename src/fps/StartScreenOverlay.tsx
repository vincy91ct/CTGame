import { useEffect } from 'react';
import type { HardwareProfile } from '../graphics/HardwareProbe';

export type BootPhase = 'probing' | 'loading' | 'ready' | 'playing' | 'error';

interface StartScreenOverlayProps {
  phase: BootPhase;
  errorMessage: string | null;
  hardwareProfile: HardwareProfile | null;
  activeProfileLabel: string;
  onStart: () => void;
  onRetry: () => void;
  onOpenGraphics?: () => void;
}

/**
 * Immediate Start & Loading Screen ("Schermata di inizio") for Catania FPS.
 * Runs a pre-boot hardware check before map construction so graphics are
 * auto-calibrated for every device tier, then reveals Piazza del Duomo behind
 * a crisp translucent launch card.
 */
export function StartScreenOverlay({
  phase,
  errorMessage,
  hardwareProfile,
  activeProfileLabel,
  onStart,
  onRetry,
  onOpenGraphics,
}: StartScreenOverlayProps) {
  useEffect(() => {
    if (phase !== 'ready') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    // Poll standard gamepad A / Start buttons so controller players can start immediately
    let rafId = 0;
    const pollGamepad = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (let i = 0; i < pads.length; i++) {
        const gp = pads[i];
        if (!gp) continue;
        if (gp.buttons[0]?.pressed || gp.buttons[9]?.pressed) {
          onStart();
          return;
        }
      }
      rafId = requestAnimationFrame(pollGamepad);
    };
    rafId = requestAnimationFrame(pollGamepad);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      cancelAnimationFrame(rafId);
    };
  }, [phase, onStart]);

  if (phase === 'playing') return null;

  return (
    <div
      className={`start-screen-overlay ${phase === 'ready' ? 'is-ready' : ''}`}
      data-testid="start-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Schermata iniziale di Catania"
    >
      <div className="start-screen-card">
        <div className="start-screen-eyebrow">SICILIA · CENTRO STORICO &amp; LITORALE IONICO</div>
        <h1 className="start-screen-title">CATANIA</h1>
        <p className="start-screen-subtitle">
          Esplora Piazza del Duomo, Giardino Bellini, Giardino Pacini, Corso Italia e il Lungomare in prima e terza persona.
        </p>

        {(phase === 'probing' || phase === 'loading') && (
          <div className="start-screen-loading" data-testid="start-loading">
            <div className="start-screen-bar">
              <div className="start-screen-bar-fill" />
            </div>
            <div className="start-screen-status">
              {phase === 'probing'
                ? 'Analisi hardware GPU e calibrazione grafica automatica…'
                : 'Caricamento mappa 3D di Catania…'}
            </div>
            {hardwareProfile && (
              <div className="start-screen-hw" data-testid="start-hw-summary">
                {hardwareProfile.summaryLabelIt} · Profilo: {activeProfileLabel}
              </div>
            )}
          </div>
        )}

        {phase === 'ready' && (
          <div className="start-screen-actions">
            <div className="start-screen-btn-row">
              <button
                type="button"
                className="start-screen-play-btn"
                data-testid="start-game-btn"
                onClick={onStart}
                autoFocus
              >
                INIZIA PARTITA
              </button>
              {onOpenGraphics && (
                <button
                  type="button"
                  className="start-screen-secondary-btn"
                  data-testid="start-graphics-btn"
                  onClick={onOpenGraphics}
                >
                  GRAFICA
                </button>
              )}
            </div>
            {hardwareProfile && (
              <div className="start-screen-hw" data-testid="start-hw-summary">
                {hardwareProfile.summaryLabelIt} · Profilo attivo: <strong>{activeProfileLabel}</strong>
              </div>
            )}
            <div className="start-screen-hint">
              Premi <kbd>Invio</kbd> o <kbd>Spazio</kbd> per entrare in città
            </div>
          </div>
        )}

        {phase === 'error' && (
          <div className="start-screen-error" data-testid="start-error">
            <div className="start-screen-error-title">Impossibile avviare la grafica 3D</div>
            <div className="start-screen-error-msg">
              {errorMessage || 'Errore durante l’inizializzazione di WebGL.'}
            </div>
            <button type="button" className="start-screen-play-btn" onClick={onRetry}>
              RIPROVA
            </button>
          </div>
        )}

        <div className="start-screen-controls">
          <span><kbd>WASD</kbd> Muovi</span>
          <span><kbd>Spazio</kbd> Salta</span>
          <span><kbd>C</kbd> Abbassa</span>
          <span><kbd>Q</kbd> Cambia arma</span>
          <span><kbd>V</kbd> 1ª/3ª Persona</span>
          <span><kbd>M</kbd> Mappa</span>
          <span><kbd>Esc</kbd> Pausa</span>
        </div>
      </div>
    </div>
  );
}
