import { useEffect, useRef, useState } from 'react';
import type { HardwareProfile } from '../graphics/HardwareProbe';
import { GamepadManager, type ControllerFamily } from '../game/GamepadManager';
import { getGamepadGlyphs, stepFocusIndex } from '../ui/gamepadMenuNav';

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
  const [focusedIdx, setFocusedIdx] = useState(0);
  const [gpConnected, setGpConnected] = useState(false);
  const [gpFamily, setGpFamily] = useState<ControllerFamily>('generic');

  const focusedIdxRef = useRef(0);
  focusedIdxRef.current = focusedIdx;

  const callbacksRef = useRef({ onStart, onRetry, onOpenGraphics });
  callbacksRef.current = { onStart, onRetry, onOpenGraphics };

  const buttonCount = phase === 'ready' ? (onOpenGraphics ? 2 : 1) : phase === 'error' ? 1 : 0;

  useEffect(() => {
    setFocusedIdx(0);
  }, [phase, buttonCount]);

  useEffect(() => {
    if (phase !== 'ready' && phase !== 'error') return;

    const triggerFocused = () => {
      if (phase === 'error') {
        callbacksRef.current.onRetry();
        return;
      }
      if (focusedIdxRef.current === 1 && callbacksRef.current.onOpenGraphics) {
        callbacksRef.current.onOpenGraphics();
      } else {
        callbacksRef.current.onStart();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'ready' && buttonCount > 1) {
        if (e.code === 'ArrowRight' || e.code === 'ArrowDown' || e.code === 'KeyD') {
          e.preventDefault();
          setFocusedIdx((cur) => stepFocusIndex(cur, 1, buttonCount, true));
          return;
        }
        if (e.code === 'ArrowLeft' || e.code === 'ArrowUp' || e.code === 'KeyA') {
          e.preventDefault();
          setFocusedIdx((cur) => stepFocusIndex(cur, -1, buttonCount, true));
          return;
        }
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        triggerFocused();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    // Poll standard gamepad with edge-suppression, deadzones, and D-Pad / Left Stick repeat
    const gpManager = new GamepadManager();
    let rafId = 0;
    let lastConnected = false;
    let lastFamily: ControllerFamily = 'generic';
    let lastTime = performance.now();

    const pollGamepad = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const frame = gpManager.poll(dt);
      if (frame.connected !== lastConnected) {
        lastConnected = frame.connected;
        setGpConnected(frame.connected);
      }
      if (frame.family !== lastFamily) {
        lastFamily = frame.family;
        setGpFamily(frame.family);
      }

      if (frame.connected && buttonCount > 0) {
        const navDelta: -1 | 0 | 1 =
          frame.navX !== 0
            ? frame.navX
            : frame.navY !== 0
              ? frame.navY
              : frame.rbPressed
                ? 1
                : frame.lbPressed
                  ? -1
                  : 0;
        if (navDelta !== 0 && buttonCount > 1) {
          setFocusedIdx((cur) => stepFocusIndex(cur, navDelta, buttonCount, true));
        }

        if (frame.confirmPressed) {
          triggerFocused();
          return;
        }
        if (frame.pausePressed) {
          if (phase === 'error') {
            callbacksRef.current.onRetry();
          } else {
            callbacksRef.current.onStart();
          }
          return;
        }
      }

      rafId = requestAnimationFrame(pollGamepad);
    };
    rafId = requestAnimationFrame(pollGamepad);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      cancelAnimationFrame(rafId);
      gpManager.dispose();
    };
  }, [phase, buttonCount]);

  if (phase === 'playing') return null;

  const glyphs = getGamepadGlyphs(gpFamily);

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
                className={`start-screen-play-btn ${gpConnected && focusedIdx === 0 ? 'gp-focus' : ''}`}
                data-testid="start-game-btn"
                onMouseEnter={() => setFocusedIdx(0)}
                onFocus={() => setFocusedIdx(0)}
                onClick={onStart}
                autoFocus
              >
                INIZIA PARTITA
              </button>
              {onOpenGraphics && (
                <button
                  type="button"
                  className={`start-screen-secondary-btn ${gpConnected && focusedIdx === 1 ? 'gp-focus' : ''}`}
                  data-testid="start-graphics-btn"
                  onMouseEnter={() => setFocusedIdx(1)}
                  onFocus={() => setFocusedIdx(1)}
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
              {gpConnected ? (
                <>
                  <kbd>D-Pad / Stick</kbd> Scegli · <kbd>{glyphs.confirm}</kbd> Conferma · <kbd>{glyphs.start}</kbd> Avvia
                </>
              ) : (
                <>
                  Premi <kbd>Invio</kbd> o <kbd>Spazio</kbd> per entrare in città
                </>
              )}
            </div>
          </div>
        )}

        {phase === 'error' && (
          <div className="start-screen-error" data-testid="start-error">
            <div className="start-screen-error-title">Impossibile avviare la grafica 3D</div>
            <div className="start-screen-error-msg">
              {errorMessage || 'Errore durante l’inizializzazione di WebGL.'}
            </div>
            <button
              type="button"
              className={`start-screen-play-btn ${gpConnected ? 'gp-focus' : ''}`}
              onClick={onRetry}
            >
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
