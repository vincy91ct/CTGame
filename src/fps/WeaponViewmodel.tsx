import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { fpsWeaponViewState } from './fpsHudStore';
import { clamp, damp, lerp } from '../utils';

/**
 * Declarative React Three Fiber first-person weapon viewmodel.
 * Renders Halo-classic MA5 Assault Rifle & M6 Magnum with articulated FPS arms,
 * synced directly to the active R3F camera inside useFrame (zero React re-renders per frame).
 */
export function WeaponViewmodel() {
  const { camera } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const rigRef = useRef<THREE.Group>(null);
  const arGroupRef = useRef<THREE.Group>(null);
  const magGroupRef = useRef<THREE.Group>(null);
  const magSlideRef = useRef<THREE.Group>(null);
  const arMuzzleRef = useRef<THREE.Object3D>(null);
  const magMuzzleRef = useRef<THREE.Object3D>(null);
  const arFlashRef = useRef<THREE.Group>(null);
  const magFlashRef = useRef<THREE.Group>(null);
  const arScreenMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const flashLightRef = useRef<THREE.PointLight>(null);

  // Persistent animation state (zero allocations in useFrame)
  const anim = useRef({
    aimBlend: 0,
    bobT: 0,
    swayX: 0,
    swayY: 0,
    recoilSmooth: 0,
    crouchSmooth: 0,
    airSmooth: 0,
  });

  const materials = useMemo(() => {
    // Balanced matte-metallic PBR values so weapon silhouettes remain crisp even without IBL or in shadow
    const gunmetal = new THREE.MeshStandardMaterial({
      color: 0x4c586b,
      roughness: 0.44,
      metalness: 0.32,
    });
    const darkShroud = new THREE.MeshStandardMaterial({
      color: 0x2f3847,
      roughness: 0.52,
      metalness: 0.25,
    });
    const brushedSteel = new THREE.MeshStandardMaterial({
      color: 0xb6c3d4,
      roughness: 0.28,
      metalness: 0.48,
    });
    const grip = new THREE.MeshStandardMaterial({
      color: 0x222730,
      roughness: 0.82,
      metalness: 0.08,
    });
    const accentCyan = new THREE.MeshStandardMaterial({
      color: 0x56ecff,
      emissive: 0x24c6f0,
      emissiveIntensity: 1.8,
      roughness: 0.18,
      metalness: 0.08,
    });
    const goldSight = new THREE.MeshStandardMaterial({
      color: 0xffe082,
      emissive: 0xffb703,
      emissiveIntensity: 1.5,
      roughness: 0.22,
      metalness: 0.3,
    });
    const sleeve = new THREE.MeshStandardMaterial({
      color: 0x355c85,
      roughness: 0.74,
      metalness: 0.04,
    });
    const glove = new THREE.MeshStandardMaterial({
      color: 0x29303d,
      roughness: 0.78,
      metalness: 0.08,
    });
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    return {
      gunmetal,
      darkShroud,
      brushedSteel,
      grip,
      accentCyan,
      goldSight,
      sleeve,
      glove,
      flashMat,
    };
  }, []);

  useFrame((_, rawDelta) => {
    const root = rootRef.current;
    const rig = rigRef.current;
    if (!root || !rig) return;

    const st = fpsWeaponViewState;
    root.visible = st.visible;
    if (!st.visible) {
      st.muzzleWorldValid = false;
      if (flashLightRef.current) flashLightRef.current.intensity = 0;
      return;
    }

    // Snap viewmodel root directly to camera world transform (guarantees zero camera lag)
    camera.updateMatrixWorld();
    root.position.copy(camera.position);
    root.quaternion.copy(camera.quaternion);

    const dt = Math.min(rawDelta, 0.05);
    const a = anim.current;
    const isAr = st.weaponId === 'assault_rifle';

    if (arGroupRef.current) arGroupRef.current.visible = isAr;
    if (magGroupRef.current) magGroupRef.current.visible = !isAr;

    // Smooth state blending
    a.aimBlend = lerp(a.aimBlend, st.aiming && !st.reloading && !st.swapping ? 1 : 0, damp(15, dt));
    a.crouchSmooth = lerp(a.crouchSmooth, st.crouchAlpha, damp(12, dt));
    a.airSmooth = lerp(a.airSmooth, st.airborne ? 1 : 0, damp(9, dt));
    a.recoilSmooth = lerp(a.recoilSmooth, st.recoil, damp(24, dt));

    const moving = clamp(st.speed / 6.2, 0, 1.35) * (st.airborne ? 0.25 : 1);
    a.bobT += dt * (st.sprinting ? 11.5 : 8.2) * Math.max(0.28, moving);

    const targetSwayX = clamp(-st.lookDX * 0.00052, -0.028, 0.028) * (1 - a.aimBlend * 0.65);
    const targetSwayY = clamp(st.lookDY * 0.00046, -0.022, 0.022) * (1 - a.aimBlend * 0.65);
    a.swayX = lerp(a.swayX, targetSwayX, damp(13, dt));
    a.swayY = lerp(a.swayY, targetSwayY, damp(13, dt));

    const bobScale = (1 - a.aimBlend * 0.8) * (0.28 + moving * 0.72);
    const bobX = Math.sin(a.bobT) * 0.011 * bobScale;
    const bobY = Math.abs(Math.cos(a.bobT)) * 0.009 * bobScale;

    // Swap dip & draw curve (peaks downward at swapPct = 0.5)
    const swapArc = st.swapping ? Math.sin(clamp(st.swapPct, 0, 1) * Math.PI) : 0;
    const swapDipY = -swapArc * 0.26;
    const swapPitch = -swapArc * 0.65;

    // Reload dip + tactical roll
    const relArc = st.reloading ? Math.sin(clamp(st.reloadPct, 0, 1) * Math.PI) : 0;
    const relDipY = -relArc * 0.14;
    const relRoll = relArc * 0.52;
    const relPitch = relArc * 0.34;

    // Per-weapon rest & ADS positions — elevated cleanly above bottom-right weapon HUD dock
    const restX = isAr ? 0.24 : 0.215;
    const restY = isAr ? -0.155 : -0.150;
    const restZ = isAr ? -0.48 : -0.41;

    const adsX = 0.0;
    const adsY = isAr ? -0.118 : -0.104;
    const adsZ = isAr ? -0.37 : -0.34;

    const crouchShiftX = -a.crouchSmooth * 0.016 * (1 - a.aimBlend);
    const crouchShiftY = -a.crouchSmooth * 0.012 * (1 - a.aimBlend);
    const airShiftY = -a.airSmooth * 0.018;

    const kickZ = a.recoilSmooth * (isAr ? 0.048 : 0.068);
    const kickY = a.recoilSmooth * (isAr ? 0.012 : 0.020);
    const kickPitch = a.recoilSmooth * (isAr ? 0.11 : 0.24);

    rig.position.set(
      lerp(restX, adsX, a.aimBlend) + bobX + a.swayX + crouchShiftX,
      lerp(restY, adsY, a.aimBlend) - bobY + a.swayY + crouchShiftY + airShiftY + swapDipY + relDipY + kickY,
      lerp(restZ, adsZ, a.aimBlend) + kickZ,
    );

    const sprintPitch = st.sprinting && !st.aiming && !st.reloading ? -0.16 : 0;
    const sprintYaw = st.sprinting && !st.aiming && !st.reloading ? 0.28 : 0;

    rig.rotation.set(
      kickPitch + sprintPitch + swapPitch + relPitch + a.swayY * 1.4,
      lerp(isAr ? 0.06 : 0.04, 0, a.aimBlend) + sprintYaw + a.swayX * 1.6,
      lerp(isAr ? -0.02 : -0.015, 0, a.aimBlend) + a.crouchSmooth * 0.11 * (1 - a.aimBlend) + relRoll,
    );

    // Magnum slide blowback animation
    if (magSlideRef.current) {
      magSlideRef.current.position.z = a.recoilSmooth * 0.055;
    }

    // MA5 Assault Rifle digital ammo display color cue (cyan -> amber -> red)
    if (arScreenMatRef.current) {
      if (st.mag <= 0) {
        arScreenMatRef.current.color.setHex(0xff3b47);
        arScreenMatRef.current.emissive.setHex(0xff2030);
      } else if (st.mag <= 8) {
        arScreenMatRef.current.color.setHex(0xffb74d);
        arScreenMatRef.current.emissive.setHex(0xff8c1a);
      } else {
        arScreenMatRef.current.color.setHex(0x4ceeff);
        arScreenMatRef.current.emissive.setHex(0x22c8f2);
      }
    }

    // Transient muzzle flash visuals + dynamic PointLight (always mounted, intensity 0 when idle)
    const flashOn = st.muzzleFlashT > 0;
    if (arFlashRef.current) {
      arFlashRef.current.visible = isAr && flashOn;
      if (isAr && flashOn) {
        const s = 0.75 + (st.muzzleFlashT / 0.055) * 0.65;
        arFlashRef.current.scale.set(s, s, s * 1.35);
        arFlashRef.current.rotation.z = st.muzzleFlashT * 85;
      }
    }
    if (magFlashRef.current) {
      magFlashRef.current.visible = !isAr && flashOn;
      if (!isAr && flashOn) {
        const s = 0.7 + (st.muzzleFlashT / 0.055) * 0.72;
        magFlashRef.current.scale.set(s, s, s * 1.25);
        magFlashRef.current.rotation.z = st.muzzleFlashT * 95;
      }
    }
    if (flashLightRef.current) {
      flashLightRef.current.intensity = flashOn ? (st.muzzleFlashT / 0.055) * 3.8 : 0;
    }

    // Publish exact world-space muzzle position so Game.fireBullets() emits tracers from the barrel tip
    root.updateMatrixWorld(true);
    const activeMuzzle = isAr ? arMuzzleRef.current : magMuzzleRef.current;
    if (activeMuzzle) {
      activeMuzzle.getWorldPosition(st.muzzleWorldPos);
      st.muzzleWorldValid = true;
    }
  }, 2);

  return (
    <group ref={rootRef} name="fps-weapon-viewmodel-root" visible={false}>
      {/* Short-range local key/fill light attached to camera so FPS weapon bevels always read clearly */}
      <pointLight
        color="#d8ebff"
        intensity={1.35}
        distance={1.65}
        decay={1.8}
        position={[0.14, 0.24, -0.18]}
      />
      <group ref={rigRef}>
        <pointLight
          ref={flashLightRef}
          color="#ffd08a"
          intensity={0}
          distance={4.5}
          decay={2}
          position={[0, 0.05, -0.45]}
        />

        {/* ==================== SLOT 0: FUCILE D'ASSALTO MA5 (HALO CLASSIC) ==================== */}
        <group ref={arGroupRef}>
          {/* Main gunmetal lower receiver */}
          <mesh material={materials.gunmetal} position={[0, 0.0, -0.06]}>
            <boxGeometry args={[0.068, 0.088, 0.44]} />
          </mesh>
          {/* Iconic angled upper cowling / shroud */}
          <mesh material={materials.darkShroud} position={[0, 0.058, -0.09]} rotation={[0.075, 0, 0]}>
            <boxGeometry args={[0.062, 0.044, 0.36]} />
          </mesh>
          {/* Top metallic chamfer spine */}
          <mesh material={materials.brushedSteel} position={[0, 0.082, -0.10]} rotation={[0.075, 0, 0]}>
            <boxGeometry args={[0.032, 0.010, 0.31]} />
          </mesh>
          {/* Rear cowling hump & tactical ammo counter housing */}
          <mesh material={materials.darkShroud} position={[0, 0.068, 0.045]} rotation={[-0.22, 0, 0]}>
            <boxGeometry args={[0.058, 0.046, 0.14]} />
          </mesh>
          {/* Glowing cyan digital ammo display screen */}
          <mesh position={[0, 0.080, 0.096]} rotation={[-0.45, 0, 0]}>
            <boxGeometry args={[0.038, 0.024, 0.012]} />
            <meshStandardMaterial
              ref={arScreenMatRef}
              color="#4ceeff"
              emissive="#22c8f2"
              emissiveIntensity={2.0}
              roughness={0.16}
              metalness={0.08}
            />
          </mesh>
          {/* Side accent rail strips (brushed titanium) */}
          <mesh material={materials.brushedSteel} position={[0.036, 0.018, -0.10]}>
            <boxGeometry args={[0.008, 0.020, 0.29]} />
          </mesh>
          <mesh material={materials.brushedSteel} position={[-0.036, 0.018, -0.10]}>
            <boxGeometry args={[0.008, 0.020, 0.29]} />
          </mesh>
          {/* Underbarrel grip & flashlight rail */}
          <mesh material={materials.grip} position={[0, -0.046, -0.16]}>
            <boxGeometry args={[0.054, 0.036, 0.20]} />
          </mesh>
          {/* Fluted barrel & muzzle brake */}
          <mesh material={materials.brushedSteel} position={[0, 0.012, -0.32]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.013, 0.015, 0.14, 10]} />
          </mesh>
          <mesh material={materials.darkShroud} position={[0, 0.012, -0.39]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.019, 0.017, 0.045, 10]} />
          </mesh>
          {/* Pistol grip & rear bullpup magazine */}
          <mesh material={materials.grip} position={[0, -0.088, 0.02]} rotation={[0.24, 0, 0]}>
            <boxGeometry args={[0.046, 0.125, 0.054]} />
          </mesh>
          <mesh material={materials.darkShroud} position={[0, -0.076, 0.135]} rotation={[-0.14, 0, 0]}>
            <boxGeometry args={[0.044, 0.12, 0.064]} />
          </mesh>
          {/* Glowing front sight blade */}
          <mesh material={materials.accentCyan} position={[0, 0.075, -0.25]}>
            <boxGeometry args={[0.008, 0.015, 0.018]} />
          </mesh>
          {/* Articulated FPS Right Arm (pistol grip) */}
          <mesh material={materials.glove} position={[0.008, -0.085, 0.025]}>
            <boxGeometry args={[0.068, 0.072, 0.076]} />
          </mesh>
          <mesh material={materials.sleeve} position={[0.085, -0.145, 0.18]} rotation={[0.42, -0.32, 0.12]}>
            <boxGeometry args={[0.082, 0.082, 0.28]} />
          </mesh>
          {/* Articulated FPS Left Support Arm (underbarrel handguard) */}
          <mesh material={materials.glove} position={[-0.018, -0.058, -0.165]}>
            <boxGeometry args={[0.070, 0.062, 0.082]} />
          </mesh>
          <mesh material={materials.sleeve} position={[-0.125, -0.145, 0.03]} rotation={[0.32, 0.48, -0.18]}>
            <boxGeometry args={[0.080, 0.078, 0.30]} />
          </mesh>

          {/* Muzzle world anchor + cross-plane flash */}
          <object3D ref={arMuzzleRef} position={[0, 0.012, -0.43]} />
          <group ref={arFlashRef} position={[0, 0.012, -0.44]} visible={false}>
            <mesh material={materials.flashMat}>
              <planeGeometry args={[0.14, 0.14]} />
            </mesh>
            <mesh material={materials.flashMat} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[0.16, 0.08]} />
            </mesh>
          </group>
        </group>

        {/* ==================== SLOT 1: PISTOLA MAGNUM M6 (HALO CLASSIC) ==================== */}
        <group ref={magGroupRef} visible={false}>
          {/* Animated blowback brushed-steel upper slide */}
          <group ref={magSlideRef}>
            <mesh material={materials.brushedSteel} position={[0, 0.036, -0.055]}>
              <boxGeometry args={[0.048, 0.044, 0.255]} />
            </mesh>
            {/* Top rib + front/rear glowing iron sights */}
            <mesh material={materials.darkShroud} position={[0, 0.060, -0.045]}>
              <boxGeometry args={[0.032, 0.010, 0.22]} />
            </mesh>
            <mesh material={materials.goldSight} position={[0, 0.072, -0.165]}>
              <boxGeometry args={[0.008, 0.015, 0.012]} />
            </mesh>
            <mesh material={materials.accentCyan} position={[-0.013, 0.069, 0.058]}>
              <boxGeometry args={[0.006, 0.009, 0.008]} />
            </mesh>
            <mesh material={materials.accentCyan} position={[0.013, 0.069, 0.058]}>
              <boxGeometry args={[0.006, 0.009, 0.008]} />
            </mesh>
          </group>
          {/* Heavy polymer lower frame + Halo oversized trigger guard */}
          <mesh material={materials.darkShroud} position={[0, 0.004, -0.050]}>
            <boxGeometry args={[0.044, 0.030, 0.225]} />
          </mesh>
          <mesh material={materials.gunmetal} position={[0, -0.032, -0.042]}>
            <boxGeometry args={[0.034, 0.044, 0.095]} />
          </mesh>
          {/* Heavy muzzle bore */}
          <mesh material={materials.grip} position={[0, 0.032, -0.185]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.025, 10]} />
          </mesh>
          {/* Angled grip */}
          <mesh material={materials.grip} position={[0, -0.062, 0.045]} rotation={[0.26, 0, 0]}>
            <boxGeometry args={[0.042, 0.118, 0.058]} />
          </mesh>
          {/* Two-handed FPS pistol grip & forearms */}
          <mesh material={materials.glove} position={[0, -0.062, 0.048]}>
            <boxGeometry args={[0.074, 0.074, 0.078]} />
          </mesh>
          <mesh material={materials.sleeve} position={[0.085, -0.145, 0.20]} rotation={[0.40, -0.34, 0.14]}>
            <boxGeometry args={[0.076, 0.076, 0.26]} />
          </mesh>
          <mesh material={materials.sleeve} position={[-0.088, -0.148, 0.19]} rotation={[0.38, 0.36, -0.14]}>
            <boxGeometry args={[0.076, 0.076, 0.26]} />
          </mesh>

          {/* Muzzle world anchor + cross-plane flash */}
          <object3D ref={magMuzzleRef} position={[0, 0.034, -0.215]} />
          <group ref={magFlashRef} position={[0, 0.034, -0.23]} visible={false}>
            <mesh material={materials.flashMat}>
              <planeGeometry args={[0.13, 0.13]} />
            </mesh>
            <mesh material={materials.flashMat} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[0.15, 0.075]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
