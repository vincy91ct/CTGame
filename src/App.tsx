import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Game } from './game/Game';
import { WeaponViewmodel } from './fps/WeaponViewmodel';
import { FpsHudOverlay } from './fps/FpsHudOverlay';
import { resetFpsHudStore } from './fps/fpsHudStore';
import { CataniaFullMapModal } from './fps/CataniaFullMapModal';
import { resetCataniaMapStore } from './fps/cataniaMapStore';

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : '';
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa|Apple Paravirtual/i.test(renderer);
  } catch {
    return false;
  }
}

interface WorldBridgeProps {
  hostContainer: HTMLElement;
  isSoftware: boolean;
  onSoftwareDetected: (isSoft: boolean) => void;
}

/**
 * Mounts the existing Catania 3D Game (and its completely unmodified map/world)
 * inside React Three Fiber's WebGLRenderer, Scene, and PerspectiveCamera.
 *
 * Frame order inside R3F:
 *  - Priority 1: Game simulation + CameraRig + Halo physics + Police AI
 *  - Priority 2: WeaponViewmodel sync to updated camera transform
 *  - Priority 3: Game PostFXPipeline single render pass (disables R3F duplicate auto-render)
 */
function FpsWorldBridge({ hostContainer, isSoftware, onSoftwareDetected }: WorldBridgeProps) {
  const { gl, scene, camera, invalidate } = useThree();
  const gameRef = useRef<Game | null>(null);
  const softTimerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const softScheduledRef = useRef(false);
  const isSoftRef = useRef(isSoftware);

  const scheduleNextSoftwareFrame = () => {
    if (!isSoftRef.current || cancelledRef.current || softScheduledRef.current) return;
    softScheduledRef.current = true;

    const webgl = gl.getContext() as WebGL2RenderingContext;
    if (typeof webgl.fenceSync === 'function') {
      const sync = webgl.fenceSync(webgl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      webgl.flush();
      let tries = 0;
      const poll = () => {
        if (cancelledRef.current) {
          if (sync) webgl.deleteSync(sync);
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
          if (sync) webgl.deleteSync(sync);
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
  };

  useEffect(() => {
    cancelledRef.current = false;
    softScheduledRef.current = false;

    const game = new Game(hostContainer, {
      renderer: gl,
      scene,
      camera: camera as THREE.PerspectiveCamera,
      externalLoop: true,
    });
    gameRef.current = game;
    (window as unknown as { __game: Game }).__game = game;
    (window as unknown as { THREE: typeof THREE }).THREE = THREE;
    (window as unknown as { __R3F_INVALIDATE__?: () => void }).__R3F_INVALIDATE__ = () => {
      if (softTimerRef.current !== null) {
        window.clearTimeout(softTimerRef.current);
        softTimerRef.current = null;
        softScheduledRef.current = false;
      }
      invalidate();
    };

    const soft = game.isSoftwareRenderer;
    isSoftRef.current = soft;
    onSoftwareDetected(soft);

    // Kick initial frame immediately
    invalidate();

    return () => {
      cancelledRef.current = true;
      softScheduledRef.current = false;
      if (softTimerRef.current !== null) {
        window.clearTimeout(softTimerRef.current);
        softTimerRef.current = null;
      }
      game.dispose();
      gameRef.current = null;
      resetFpsHudStore();
      resetCataniaMapStore();
    };
  }, [gl, scene, camera, hostContainer, invalidate, onSoftwareDetected]);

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
  const [isSoftware, setIsSoftware] = useState<boolean>(() => detectSoftwareWebGL());

  return (
    <>
      <div className="r3f-canvas-wrap">
        <Canvas
          gl={{ alpha: false, antialias: false, powerPreference: 'high-performance' }}
          dpr={isSoftware ? 0.75 : [1, 2]}
          camera={{ fov: 62, near: 0.065, far: 15000 }}
          frameloop={isSoftware ? 'demand' : 'always'}
        >
          <FpsWorldBridge
            hostContainer={hostContainer}
            isSoftware={isSoftware}
            onSoftwareDetected={setIsSoftware}
          />
        </Canvas>
      </div>
      <FpsHudOverlay />
      <CataniaFullMapModal />
    </>
  );
}
