import { Component, type ErrorInfo, type ReactNode, Suspense, lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Game } from './game/Game';
import { WeaponViewmodel } from './fps/WeaponViewmodel';
import { FpsHudOverlay } from './fps/FpsHudOverlay';
import { resetFpsHudStore } from './fps/fpsHudStore';
import { NfsDrivingHud } from './vehicles/NfsDrivingHud';
import { resetDrivingHudSnapshot } from './vehicles/drivingHudStore';
import { Fifa98Hud } from './football/Fifa98Hud';
import { resetFootballHudSnapshot } from './football/footballHudStore';
import { getCataniaMapSnapshot, resetCataniaMapStore, subscribeCataniaMap } from './fps/cataniaMapStore';

const CataniaFullMapModal = lazy(() =>
  import('./fps/CataniaFullMapModal').then((m) => ({ default: m.CataniaFullMapModal })),
);
const selectCataniaMapOpen = () => getCataniaMapSnapshot().open;
import { StartScreenOverlay, type BootPhase } from './fps/StartScreenOverlay';
import { runPreBootHardwareProbe, type HardwareProfile } from './graphics/HardwareProbe';
import {
  applyHardwareProfileToSettings,
  loadSettings,
  saveSettings,
  type GraphicsProfileMode,
} from './game/Settings';

const PROFILE_LABELS_IT: Record<GraphicsProfileMode, string> = {
  auto: 'Auto',
  performance: 'Performance',
  medio: 'Medio',
  alto: 'Alto',
  ultra: 'Ultra',
  custom: 'Personalizzato',
};

interface ErrorBoundaryProps {
  children: ReactNode;
  onError: (message: string) => void;
}

class CanvasErrorBoundary extends Component<ErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    this.props.onError(error?.message || 'Errore WebGL imprevisto.');
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

interface WorldBridgeProps {
  hostContainer: HTMLElement;
  isSoftware: boolean;
  hardwareProfile: HardwareProfile;
  onSoftwareDetected: (isSoft: boolean) => void;
  onGameReady: (game: Game) => void;
  onGameError: (message: string) => void;
  onContextRecovered: () => void;
}

/**
 * Mounts the Catania 3D Game inside React Three Fiber's WebGLRenderer, Scene, and PerspectiveCamera.
 *
 * Runs AFTER the pre-boot hardware check completes, and defers synchronous world construction by
 * one animation frame so StartScreenOverlay paints immediately on frame 0.
 */
function FpsWorldBridge({
  hostContainer,
  isSoftware,
  hardwareProfile,
  onSoftwareDetected,
  onGameReady,
  onGameError,
  onContextRecovered,
}: WorldBridgeProps) {
  const { gl, scene, camera, invalidate, setDpr } = useThree();
  const gameRef = useRef<Game | null>(null);
  const softTimerRef = useRef<number | null>(null);
  const activeSyncRef = useRef<WebGLSync | null>(null);
  const bootRafRef = useRef<number | null>(null);
  const bootTimerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const softScheduledRef = useRef(false);
  const isSoftRef = useRef(isSoftware);

  const scheduleNextSoftwareFrame = useCallback(() => {
    if (!isSoftRef.current || cancelledRef.current || softScheduledRef.current) return;
    softScheduledRef.current = true;

    const webgl = gl.getContext() as WebGL2RenderingContext;
    if (typeof webgl.fenceSync === 'function') {
      const sync = webgl.fenceSync(webgl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      activeSyncRef.current = sync;
      webgl.flush();
      let tries = 0;
      const poll = () => {
        if (cancelledRef.current) {
          if (sync) {
            webgl.deleteSync(sync);
            if (activeSyncRef.current === sync) activeSyncRef.current = null;
          }
          softScheduledRef.current = false;
          return;
        }
        tries++;
        const status = sync ? webgl.clientWaitSync(sync, 0, 0) : webgl.ALREADY_SIGNALED;
        if (
          status === webgl.ALREADY_SIGNALED ||
          status === webgl.CONDITION_SATISFIED ||
          status === webgl.WAIT_FAILED ||
          tries >= 400
        ) {
          if (sync) {
            webgl.deleteSync(sync);
            if (activeSyncRef.current === sync) activeSyncRef.current = null;
          }
          softTimerRef.current = window.setTimeout(() => {
            softScheduledRef.current = false;
            if (!cancelledRef.current) invalidate();
          }, 1600);
        } else {
          softTimerRef.current = window.setTimeout(poll, 50);
        }
      };
      softTimerRef.current = window.setTimeout(poll, 50);
    } else {
      softTimerRef.current = window.setTimeout(() => {
        softScheduledRef.current = false;
        if (!cancelledRef.current) invalidate();
      }, 1600);
    }
  }, [gl, invalidate]);

  useEffect(() => {
    cancelledRef.current = false;
    softScheduledRef.current = false;

    const canvasEl = gl.domElement;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      onGameError('Contesto WebGL perso dal browser. Premi Riprova per riavviare.');
    };
    const onContextRestored = () => {
      gameRef.current?.onWebGLContextRestored?.();
      onContextRecovered();
      invalidate();
    };
    canvasEl.addEventListener('webglcontextlost', onContextLost);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored);

    // Yield one paint frame so StartScreenOverlay ("Caricamento mappa 3D di Catania…") is visible immediately
    bootRafRef.current = requestAnimationFrame(() => {
      bootTimerRef.current = window.setTimeout(() => {
        if (cancelledRef.current) return;
        try {
          const game = new Game(hostContainer, {
            renderer: gl,
            scene,
            camera: camera as THREE.PerspectiveCamera,
            externalLoop: true,
            hardwareProfile,
            onPixelRatioChange: (pr) => setDpr(pr),
          });
          if (cancelledRef.current) {
            game.dispose();
            return;
          }
          gameRef.current = game;
          (window as unknown as { __game: Game }).__game = game;
          (window as unknown as { THREE: typeof THREE }).THREE = THREE;
          (window as unknown as { __R3F_INVALIDATE__?: () => void }).__R3F_INVALIDATE__ = () => {
            if (softTimerRef.current !== null) {
              window.clearTimeout(softTimerRef.current);
              softTimerRef.current = null;
              softScheduledRef.current = false;
            }
            if (activeSyncRef.current) {
              try {
                const webgl = gl.getContext() as WebGL2RenderingContext;
                webgl.deleteSync(activeSyncRef.current);
              } catch { /* ignore */ }
              activeSyncRef.current = null;
            }
            invalidate();
          };

          const soft = game.isSoftwareRenderer;
          isSoftRef.current = soft;
          onSoftwareDetected(soft);
          onGameReady(game);
          invalidate();
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          onGameError(msg || 'Errore durante il caricamento della città 3D.');
        }
      }, 16);
    });

    return () => {
      cancelledRef.current = true;
      softScheduledRef.current = false;
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);
      if (bootRafRef.current !== null) {
        cancelAnimationFrame(bootRafRef.current);
        bootRafRef.current = null;
      }
      if (bootTimerRef.current !== null) {
        window.clearTimeout(bootTimerRef.current);
        bootTimerRef.current = null;
      }
      if (softTimerRef.current !== null) {
        window.clearTimeout(softTimerRef.current);
        softTimerRef.current = null;
      }
      if (activeSyncRef.current) {
        try {
          const webgl = gl.getContext() as WebGL2RenderingContext;
          webgl.deleteSync(activeSyncRef.current);
        } catch { /* ignore */ }
        activeSyncRef.current = null;
      }
      if (gameRef.current) {
        gameRef.current.dispose();
        gameRef.current = null;
      }
      delete (window as unknown as Record<string, unknown>).__game;
      delete (window as unknown as Record<string, unknown>).__R3F_INVALIDATE__;
      resetFpsHudStore();
      resetDrivingHudSnapshot();
      resetFootballHudSnapshot();
      resetCataniaMapStore();
    };
  }, [gl, scene, camera, hostContainer, hardwareProfile, invalidate, setDpr, onSoftwareDetected, onGameReady, onGameError, onContextRecovered]);

  // Priority 1: Step simulation + CameraRig + weapon state
  useFrame((_, delta) => {
    gameRef.current?.stepExternalFrame(delta);
  }, 1);

  // Priority 3: Execute PostFX render pass after WeaponViewmodel (priority 2) has snapped to camera
  useFrame(() => {
    gameRef.current?.renderExternalFrame();
    if (isSoftRef.current) {
      scheduleNextSoftwareFrame();
    }
  }, 3);

  return <WeaponViewmodel />;
}

export function App({ hostContainer }: { hostContainer: HTMLElement }) {
  const [hardwareProfile, setHardwareProfile] = useState<HardwareProfile | null>(null);
  const [activeProfileLabel, setActiveProfileLabel] = useState<string>('Auto');
  const [isSoftware, setIsSoftware] = useState<boolean>(false);
  const [wantNativeAntialias, setWantNativeAntialias] = useState<boolean>(true);
  const [bootPhase, setBootPhase] = useState<BootPhase>('probing');
  const [bootError, setBootError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState<number>(0);
  const gameRef = useRef<Game | null>(null);
  const isMapOpen = useSyncExternalStore(subscribeCataniaMap, selectCataniaMapOpen);

  // Phase 0 (Pre-Boot): run hardware probe BEFORE mounting WebGL Canvas or loading the 3D Catania map
  useEffect(() => {
    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (cancelled) return;
      const profile = runPreBootHardwareProbe(retryKey > 0);
      const settings = loadSettings();
      const autoApplied = applyHardwareProfileToSettings(settings, profile, false);
      if (autoApplied) {
        saveSettings(settings);
      }
      if (cancelled) return;

      const label =
        settings.graphicsProfile === 'auto'
          ? `Auto (${PROFILE_LABELS_IT[profile.recommendedPreset]})`
          : PROFILE_LABELS_IT[settings.graphicsProfile];
      setHardwareProfile(profile);
      setActiveProfileLabel(label);
      setIsSoftware(profile.isSoftwareRenderer);
      setWantNativeAntialias(!profile.isSoftwareRenderer && settings.aaMode !== 'off');
      setBootPhase('loading');
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [retryKey]);

  const handleGameReady = useCallback((game: Game) => {
    gameRef.current = game;
    const autoStart = new URLSearchParams(window.location.search).get('autostart') === '1';
    if (autoStart) {
      game.setStartScreenActive(false, false);
      setBootPhase('playing');
    } else {
      game.setStartScreenActive(true, false);
      setBootPhase('ready');
    }
  }, []);

  const handleGameError = useCallback((message: string) => {
    setBootError(message);
    setBootPhase('error');
  }, []);

  const handleContextRecovered = useCallback(() => {
    setBootError(null);
    setBootPhase((prev) => (prev === 'error' ? (gameRef.current ? 'playing' : 'ready') : prev));
  }, []);

  const handleStart = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    game.setStartScreenActive(false, false);
    setBootPhase('playing');
    const invalidateFn = (window as unknown as { __R3F_INVALIDATE__?: () => void }).__R3F_INVALIDATE__;
    invalidateFn?.();
  }, []);

  const handleOpenGraphics = useCallback(() => {
    const game = gameRef.current;
    if (!game) return;
    game.setStartScreenActive(false, false);
    setBootPhase('playing');
    game.openGraphicsSettingsMenu();
    const invalidateFn = (window as unknown as { __R3F_INVALIDATE__?: () => void }).__R3F_INVALIDATE__;
    invalidateFn?.();
  }, []);

  const handleRetry = useCallback(() => {
    gameRef.current = null;
    setBootError(null);
    setHardwareProfile(null);
    setBootPhase('probing');
    setRetryKey((k) => k + 1);
  }, []);

  return (
    <>
      <div className="r3f-canvas-wrap">
        {hardwareProfile && (
          <CanvasErrorBoundary key={retryKey} onError={handleGameError}>
            <Canvas
              gl={{
                alpha: false,
                antialias: wantNativeAntialias,
                powerPreference: 'high-performance',
              }}
              dpr={isSoftware ? 0.75 : [1, 2]}
              camera={{ fov: 62, near: 0.12, far: 6500 }}
              frameloop={isSoftware ? 'demand' : 'always'}
            >
              <FpsWorldBridge
                hostContainer={hostContainer}
                isSoftware={isSoftware}
                hardwareProfile={hardwareProfile}
                onSoftwareDetected={setIsSoftware}
                onGameReady={handleGameReady}
                onGameError={handleGameError}
                onContextRecovered={handleContextRecovered}
              />
            </Canvas>
          </CanvasErrorBoundary>
        )}
      </div>
      {bootPhase === 'playing' && <FpsHudOverlay />}
      {bootPhase === 'playing' && <NfsDrivingHud />}
      {bootPhase === 'playing' && <Fifa98Hud />}
      {isMapOpen && (
        <Suspense fallback={null}>
          <CataniaFullMapModal />
        </Suspense>
      )}
      <StartScreenOverlay
        phase={bootPhase}
        errorMessage={bootError}
        hardwareProfile={hardwareProfile}
        activeProfileLabel={activeProfileLabel}
        onStart={handleStart}
        onRetry={handleRetry}
        onOpenGraphics={handleOpenGraphics}
      />
    </>
  );
}
