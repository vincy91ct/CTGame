import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { fpsWeaponViewState } from './fpsHudStore';
import { getSharedGltfLoader } from '../world/sharedGltfLoader';
import { clamp, damp, lerp } from '../utils';
import {
  ALTERUNA_FIRE_DURATION,
  createFireAnimSample,
  createLocomotionMotionSample,
  createReloadAnimSample,
  evaluateFireAnimation,
  evaluateLocomotionMotion,
  evaluateReloadAnimation,
} from './fpsViewmodelMotion';
import {
  applyHandPose,
  createFpsArmsRig,
  LEFT_HAND_RELOAD_PINCH_POSE,
  LEFT_HAND_SUPPORT_POSE,
  RIGHT_HAND_GUN_POSE,
  solveArmIk,
  type FpsArmsRig,
} from './fpsArmsIk';

const FPS_ARMS_GLB_URL = new URL('../assets/fps/fps-arms.glb', import.meta.url).href;

let _viewmodelMaterialHook: ((mat: THREE.Material) => void) | null = null;
const _viewmodelMaterials = new Set<THREE.Material>();

/** Register a material callback (e.g. CSM setup) for all current & future viewmodel/arms materials. */
export function setWeaponViewmodelMaterialHook(cb: ((mat: THREE.Material) => void) | null): void {
  _viewmodelMaterialHook = cb;
  if (cb) {
    for (const mat of _viewmodelMaterials) {
      cb(mat);
    }
  }
}

function registerViewmodelMat(mat: THREE.Material): void {
  _viewmodelMaterials.add(mat);
  _viewmodelMaterialHook?.(mat);
}

function disposeMaterialWithTextures(mat: THREE.Material): void {
  _viewmodelMaterials.delete(mat);
  const std = mat as THREE.MeshStandardMaterial;
  std.map?.dispose();
  std.normalMap?.dispose();
  std.roughnessMap?.dispose();
  std.metalnessMap?.dispose();
  std.emissiveMap?.dispose();
  std.aoMap?.dispose();
  mat.dispose();
}

// Persistent scratch math objects (zero allocations inside useFrame)
const _wpRight = new THREE.Vector3();
const _wpLeft = new THREE.Vector3();
const _poleRight = new THREE.Vector3();
const _poleLeft = new THREE.Vector3();
const _palmFwdR = new THREE.Vector3();
const _palmBackR = new THREE.Vector3();
const _palmFwdL = new THREE.Vector3();
const _palmBackL = new THREE.Vector3();
const _gunWorldQ = new THREE.Quaternion();
const _leftExtraQ = new THREE.Quaternion();
const _leftExtraEuler = new THREE.Euler();

const RIGHT_PALM_FWD_LOCAL = new THREE.Vector3(-0.42, 0.14, -0.89).normalize();
const RIGHT_PALM_BACK_LOCAL = new THREE.Vector3(0.89, 0.18, -0.42).normalize();

const AR_LEFT_PALM_FWD_LOCAL = new THREE.Vector3(0.86, 0.18, -0.47).normalize();
const AR_LEFT_PALM_BACK_LOCAL = new THREE.Vector3(-0.34, -0.92, -0.18).normalize();

const MAG_LEFT_PALM_FWD_LOCAL = new THREE.Vector3(0.84, 0.12, -0.53).normalize();
const MAG_LEFT_PALM_BACK_LOCAL = new THREE.Vector3(-0.50, -0.20, -0.84).normalize();

/**
 * Declarative React Three Fiber first-person weapon & rigged-arms viewmodel.
 * Combines Catania's 2-slot Halo loadout (MA5 Assault Rifle & M6 Magnum) with
 * Multiplayer FPS Template (AlterunaFPS) rigged 3D arms/hands, 2-bone analytical IK,
 * tactical reload choreography, multi-stage fire recoil curves, and GunLooker inertia.
 */
export function WeaponViewmodel() {
  const { camera } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const rigRef = useRef<THREE.Group>(null);
  const weaponBodyRef = useRef<THREE.Group>(null);
  const armsMountRef = useRef<THREE.Group>(null);

  const arGroupRef = useRef<THREE.Group>(null);
  const arMagRef = useRef<THREE.Group>(null);
  const arMagReleaseRef = useRef<THREE.Mesh>(null);
  const arBoltRef = useRef<THREE.Group>(null);
  const arTriggerRef = useRef<THREE.Mesh>(null);
  const arRightIkRef = useRef<THREE.Object3D>(null);
  const arLeftIkRef = useRef<THREE.Object3D>(null);
  const arMuzzleRef = useRef<THREE.Object3D>(null);
  const arFlashRef = useRef<THREE.Group>(null);
  const arScreenMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const magGroupRef = useRef<THREE.Group>(null);
  const magSlideRef = useRef<THREE.Group>(null);
  const magMagazineRef = useRef<THREE.Group>(null);
  const magReleaseRef = useRef<THREE.Mesh>(null);
  const magHammerRef = useRef<THREE.Mesh>(null);
  const magTriggerRef = useRef<THREE.Mesh>(null);
  const magRightIkRef = useRef<THREE.Object3D>(null);
  const magLeftIkRef = useRef<THREE.Object3D>(null);
  const magMuzzleRef = useRef<THREE.Object3D>(null);
  const magFlashRef = useRef<THREE.Group>(null);

  const flashLightRef = useRef<THREE.PointLight>(null);
  const armsRigRef = useRef<FpsArmsRig | null>(null);

  // Persistent animation state (zero allocations in useFrame)
  const anim = useRef({
    time: 0,
    aimBlend: 0,
    sprintBlend: 0,
    bobT: 0,
    swayX: 0,
    swayY: 0,
    recoilSmooth: 0,
    crouchSmooth: 0,
    airSmooth: 0,
    landSmooth: 0,
    lastFireCount: 0,
    fireAnimT: 99,
    fireSample: createFireAnimSample(),
    reloadSample: createReloadAnimSample(),
    locoSample: createLocomotionMotionSample(),
    locoInput: {
      time: 0,
      bobT: 0,
      speedNorm: 0,
      sprintBlend: 0,
      aimBlend: 0,
      crouchBlend: 0,
      airBlend: 0,
      landImpulse: 0,
      verticalVel: 0,
      swayX: 0,
      swayY: 0,
    },
    leftIkBasePos: new THREE.Vector3(),
  });

  // Load AlterunaFPS rigged arms & hands GLB once via shared loader
  useEffect(() => {
    let disposed = false;
    let clonedRoot: THREE.Object3D | null = null;
    const loader = getSharedGltfLoader();

    loader.load(
      FPS_ARMS_GLB_URL,
      (gltf) => {
        if (disposed || !armsMountRef.current) {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.geometry?.dispose();
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              for (const mat of mats) if (mat) disposeMaterialWithTextures(mat);
            }
          });
          return;
        }
        clonedRoot = cloneSkeleton(gltf.scene);
        clonedRoot.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.castShadow = false;
            m.receiveShadow = false;
            // Skinned arms deform far from rest bounding box when held up to camera
            m.frustumCulled = false;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) {
              if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                const std = mat as THREE.MeshStandardMaterial;
                std.envMapIntensity = 1.15;
                registerViewmodelMat(std);
                std.needsUpdate = true;
              }
            }
          }
        });

        armsMountRef.current.add(clonedRoot);
        armsRigRef.current = createFpsArmsRig(clonedRoot);
      },
      undefined,
      (err) => {
        console.warn('[WeaponViewmodel] Failed to load fps-arms.glb:', err);
      },
    );

    return () => {
      disposed = true;
      armsRigRef.current = null;
      if (clonedRoot) {
        if (clonedRoot.parent) clonedRoot.parent.remove(clonedRoot);
        clonedRoot.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) if (mat) disposeMaterialWithTextures(mat);
          }
        });
      }
    };
  }, []);

  const materials = useMemo(() => {
    const gunmetal = new THREE.MeshStandardMaterial({
      color: 0x62738c,
      emissive: 0x1a2332,
      emissiveIntensity: 0.42,
      roughness: 0.38,
      metalness: 0.34,
      envMapIntensity: 1.35,
    });
    const darkShroud = new THREE.MeshStandardMaterial({
      color: 0x3b475c,
      emissive: 0x121824,
      emissiveIntensity: 0.36,
      roughness: 0.46,
      metalness: 0.26,
      envMapIntensity: 1.25,
    });
    const brushedSteel = new THREE.MeshStandardMaterial({
      color: 0xd0dce9,
      emissive: 0x202a38,
      emissiveIntensity: 0.28,
      roughness: 0.24,
      metalness: 0.50,
      envMapIntensity: 1.4,
    });
    const grip = new THREE.MeshStandardMaterial({
      color: 0x2a3140,
      emissive: 0x0e131c,
      emissiveIntensity: 0.3,
      roughness: 0.80,
      metalness: 0.08,
      envMapIntensity: 1.1,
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
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    registerViewmodelMat(gunmetal);
    registerViewmodelMat(darkShroud);
    registerViewmodelMat(brushedSteel);
    registerViewmodelMat(grip);
    registerViewmodelMat(accentCyan);
    registerViewmodelMat(goldSight);
    return {
      gunmetal,
      darkShroud,
      brushedSteel,
      grip,
      accentCyan,
      goldSight,
      flashMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => {
        _viewmodelMaterials.delete(m);
        m.dispose();
      });
    };
  }, [materials]);

  useFrame((_, rawDelta) => {
    const root = rootRef.current;
    const rig = rigRef.current;
    const weaponBody = weaponBodyRef.current;
    if (!root || !rig || !weaponBody) return;

    const st = fpsWeaponViewState;
    root.visible = st.visible;
    if (!st.visible) {
      st.muzzleWorldValid = false;
      if (flashLightRef.current) flashLightRef.current.intensity = 0;
      return;
    }

    // Snap viewmodel root directly to camera world transform (zero camera lag)
    camera.updateMatrixWorld();
    root.position.copy(camera.position);
    root.quaternion.copy(camera.quaternion);

    const dt = Math.min(rawDelta, 0.05);
    const a = anim.current;
    a.time += dt;
    const isAr = st.weaponId === 'assault_rifle';

    if (arGroupRef.current) arGroupRef.current.visible = isAr;
    if (magGroupRef.current) magGroupRef.current.visible = !isAr;

    // Detect newly fired shots to trigger AlterunaFPS 0.4167s fire animation curve
    if (st.fireCount !== a.lastFireCount) {
      if (st.fireCount > a.lastFireCount) {
        a.fireAnimT = 0;
      }
      a.lastFireCount = st.fireCount;
    } else if (a.fireAnimT < ALTERUNA_FIRE_DURATION) {
      a.fireAnimT += dt;
    }

    // Smooth state blending
    a.aimBlend = lerp(a.aimBlend, st.aiming && !st.reloading && !st.swapping ? 1 : 0, damp(15, dt));
    a.sprintBlend = lerp(
      a.sprintBlend,
      st.sprinting && !st.aiming && !st.reloading && !st.swapping ? 1 : 0,
      damp(10, dt),
    );
    a.crouchSmooth = lerp(a.crouchSmooth, st.crouchAlpha, damp(12, dt));
    a.airSmooth = lerp(a.airSmooth, st.airborne ? 1 : 0, damp(9, dt));
    a.recoilSmooth = lerp(a.recoilSmooth, st.recoil, damp(24, dt));
    a.landSmooth = lerp(a.landSmooth, st.landImpulse, damp(18, dt));

    const moving = clamp(st.speed / 6.2, 0, 1.35);
    a.bobT += dt * (st.sprinting ? 11.8 : 8.2) * Math.max(0.22, moving * (st.airborne ? 0.2 : 1));

    // GunLooker angular lag inertia (smooth spring trailing mouse/stick turns)
    const targetSwayX = clamp(-st.lookDX * 0.00055, -0.030, 0.030) * (1 - a.aimBlend * 0.68);
    const targetSwayY = clamp(st.lookDY * 0.00048, -0.024, 0.024) * (1 - a.aimBlend * 0.68);
    a.swayX = lerp(a.swayX, targetSwayX, damp(12, dt));
    a.swayY = lerp(a.swayY, targetSwayY, damp(12, dt));

    // Evaluate AlterunaFPS locomotion, idle, jump/in-air, land, fire & reload curves (zero-GC)
    const li = a.locoInput;
    li.time = a.time;
    li.bobT = a.bobT;
    li.speedNorm = moving;
    li.sprintBlend = a.sprintBlend;
    li.aimBlend = a.aimBlend;
    li.crouchBlend = a.crouchSmooth;
    li.airBlend = a.airSmooth;
    li.landImpulse = a.landSmooth;
    li.verticalVel = st.verticalVel;
    li.swayX = a.swayX;
    li.swayY = a.swayY;
    const loco = evaluateLocomotionMotion(li, a.locoSample);
    const fire = evaluateFireAnimation(a.fireAnimT, st.weaponId, st.aiming, a.fireSample);
    const reload = evaluateReloadAnimation(st.reloadPct, st.weaponId, st.reloading, a.reloadSample);

    // Swap dip & draw curve (peaks downward at swapPct = 0.5)
    const swapArc = st.swapping ? Math.sin(clamp(st.swapPct, 0, 1) * Math.PI) : 0;
    const swapDipY = -swapArc * 0.25;
    const swapPitch = -swapArc * 0.65;

    // Per-weapon rest & ADS positions (elevated cleanly above bottom-right weapon HUD dock)
    const restX = isAr ? 0.225 : 0.205;
    const restY = isAr ? -0.150 : -0.126;
    const restZ = isAr ? -0.47 : -0.415;

    const adsX = 0.0;
    const adsY = isAr ? -0.118 : -0.102;
    const adsZ = isAr ? -0.37 : -0.34;

    rig.position.set(
      lerp(restX, adsX, a.aimBlend) + loco.posOffset[0],
      lerp(restY, adsY, a.aimBlend) + loco.posOffset[1] + swapDipY,
      lerp(restZ, adsZ, a.aimBlend) + loco.posOffset[2],
    );
    rig.rotation.set(
      loco.rotOffset[0] + swapPitch,
      lerp(isAr ? 0.055 : 0.038, 0, a.aimBlend) + loco.rotOffset[1],
      lerp(isAr ? -0.018 : -0.012, 0, a.aimBlend) + loco.rotOffset[2],
    );

    // Weapon body local motion: exact AlterunaFPS fire + reload body pose
    weaponBody.position.set(
      reload.bodyPos[0] + fire.bodyPos[0],
      reload.bodyPos[1] + fire.bodyPos[1],
      reload.bodyPos[2] + fire.bodyPos[2] + a.recoilSmooth * (isAr ? 0.018 : 0.024),
    );
    weaponBody.rotation.set(
      reload.bodyRot[0] + fire.bodyRot[0],
      reload.bodyRot[1] + fire.bodyRot[1],
      reload.bodyRot[2] + fire.bodyRot[2],
    );

    // Mechanical weapon sub-part animations (Magazine, Slide/Bolt, Trigger, Hammer, MagRelease)
    if (isAr) {
      if (arMagRef.current) {
        arMagRef.current.visible = reload.magVisible;
        arMagRef.current.position.set(reload.magPos[0], reload.magPos[1], reload.magPos[2]);
        arMagRef.current.rotation.set(reload.magRot[0], reload.magRot[1], reload.magRot[2]);
      }
      if (arMagReleaseRef.current) {
        arMagReleaseRef.current.rotation.x = reload.magRelease * 0.45;
      }
      if (arBoltRef.current) {
        const boltPull = Math.max(fire.slideTravel * 0.052, reload.slidePull * 0.068);
        arBoltRef.current.position.z = boltPull;
      }
      if (arTriggerRef.current) {
        arTriggerRef.current.rotation.x = 0.30 + fire.triggerPull * 0.36;
      }
    } else {
      if (magMagazineRef.current) {
        magMagazineRef.current.visible = reload.magVisible;
        magMagazineRef.current.position.set(reload.magPos[0], reload.magPos[1], reload.magPos[2]);
        magMagazineRef.current.rotation.set(reload.magRot[0], reload.magRot[1], reload.magRot[2]);
      }
      if (magReleaseRef.current) {
        magReleaseRef.current.position.x = -0.023 - reload.magRelease * 0.005;
      }
      if (magSlideRef.current) {
        const slideBack = Math.max(fire.slideTravel * 0.056, reload.slidePull * 0.052, a.recoilSmooth * 0.022);
        magSlideRef.current.position.z = slideBack;
      }
      if (magHammerRef.current) {
        const cock = Math.max(fire.hammerCock, reload.hammerCock);
        magHammerRef.current.rotation.x = -0.25 - cock * 0.65;
      }
      if (magTriggerRef.current) {
        magTriggerRef.current.rotation.x = 0.35 + fire.triggerPull * 0.42;
      }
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

    // Transient muzzle flash visuals + dynamic PointLight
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

    // Update world matrices & publish exact world-space muzzle position before arm IK
    root.updateMatrixWorld(true);
    const activeMuzzle = isAr ? arMuzzleRef.current : magMuzzleRef.current;
    if (activeMuzzle) {
      activeMuzzle.getWorldPosition(st.muzzleWorldPos);
      st.muzzleWorldValid = true;
      if (flashLightRef.current && flashOn) {
        flashLightRef.current.position.copy(st.muzzleWorldPos);
      }
    }

    const armsRig = armsRigRef.current;
    if (armsRig) {
      const rightIkNode = isAr ? arRightIkRef.current : magRightIkRef.current;
      const leftIkNode = isAr ? arLeftIkRef.current : magLeftIkRef.current;
      if (rightIkNode && leftIkNode) {
        rightIkNode.getWorldPosition(_wpRight);
        // Apply HandIKLeft reload offset in weaponBody local space
        a.leftIkBasePos.copy(leftIkNode.position);
        _wpLeft
          .copy(a.leftIkBasePos)
          .add(
            _poleLeft.set(
              reload.leftHandPos[0],
              reload.leftHandPos[1],
              reload.leftHandPos[2],
            ),
          );
        weaponBody.localToWorld(_wpLeft);

        // Elbow pole hints in camera-root world space (natural down-and-out elbows)
        _poleRight.set(0.45, -0.58, 0.25).applyQuaternion(camera.quaternion).add(camera.position);
        _poleLeft.set(-0.48, -0.56, 0.22).applyQuaternion(camera.quaternion).add(camera.position);

        weaponBody.getWorldQuaternion(_gunWorldQ);

        // Right hand: wrapped firmly on pistol grip with trigger finger curl
        _palmFwdR.copy(RIGHT_PALM_FWD_LOCAL).applyQuaternion(_gunWorldQ);
        _palmBackR.copy(RIGHT_PALM_BACK_LOCAL).applyQuaternion(_gunWorldQ);
        solveArmIk(armsRig.right, _wpRight, _poleRight, _palmFwdR, _palmBackR);
        applyHandPose(armsRig.right, RIGHT_HAND_GUN_POSE, fire.triggerPull);

        // Left hand: support grip normally, rotates & pinches during reload mag-swap + slide/bolt rack
        _leftExtraEuler.set(reload.leftHandRot[0], reload.leftHandRot[1], reload.leftHandRot[2]);
        _leftExtraQ.setFromEuler(_leftExtraEuler).premultiply(_gunWorldQ);
        _palmFwdL.copy(isAr ? AR_LEFT_PALM_FWD_LOCAL : MAG_LEFT_PALM_FWD_LOCAL).applyQuaternion(_leftExtraQ);
        _palmBackL.copy(isAr ? AR_LEFT_PALM_BACK_LOCAL : MAG_LEFT_PALM_BACK_LOCAL).applyQuaternion(_leftExtraQ);
        solveArmIk(armsRig.left, _wpLeft, _poleLeft, _palmFwdL, _palmBackL);
        applyHandPose(
          armsRig.left,
          LEFT_HAND_SUPPORT_POSE,
          0,
          LEFT_HAND_RELOAD_PINCH_POSE,
          reload.leftPinch,
        );
      }
    }
  }, 2);

  return (
    <>
      {/* Permanently visible=true muzzle flash PointLight outside visibility-toggled rootRef (zero WebGL shader recompiles!) */}
      <pointLight
        ref={flashLightRef}
        color="#ffd08a"
        intensity={0}
        distance={4.5}
        decay={2}
        visible={true}
        position={[0, -100, 0]}
      />
      <group ref={rootRef} name="fps-weapon-viewmodel-root" visible={false}>
        {/* Imported AlterunaFPS rigged 3D arms & 5-finger articulated hands */}
        <group
          ref={armsMountRef}
          name="fps-arms-mount"
          position={[0, -1.50, 0.14]}
          rotation={[0, 0, 0]}
        />

        <group ref={rigRef}>
          <group ref={weaponBodyRef}>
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
            {/* Animated charging handle / bolt */}
            <group ref={arBoltRef}>
              <mesh material={materials.brushedSteel} position={[-0.039, 0.032, -0.08]}>
                <boxGeometry args={[0.014, 0.014, 0.048]} />
              </mesh>
              <mesh material={materials.grip} position={[-0.052, 0.032, -0.075]}>
                <boxGeometry args={[0.020, 0.012, 0.016]} />
              </mesh>
            </group>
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
            {/* Pistol grip & trigger */}
            <mesh material={materials.grip} position={[0, -0.088, 0.02]} rotation={[0.24, 0, 0]}>
              <boxGeometry args={[0.046, 0.125, 0.054]} />
            </mesh>
            <mesh ref={arTriggerRef} material={materials.brushedSteel} position={[0, -0.056, -0.022]} rotation={[0.30, 0, 0]}>
              <boxGeometry args={[0.009, 0.028, 0.012]} />
            </mesh>
            {/* Magazine release catch */}
            <mesh ref={arMagReleaseRef} material={materials.brushedSteel} position={[-0.036, -0.028, 0.105]}>
              <boxGeometry args={[0.010, 0.018, 0.024]} />
            </mesh>
            {/* Animated detachable bullpup magazine */}
            <group ref={arMagRef}>
              <mesh material={materials.darkShroud} position={[0, -0.076, 0.135]} rotation={[-0.14, 0, 0]}>
                <boxGeometry args={[0.044, 0.12, 0.064]} />
              </mesh>
              <mesh material={materials.brushedSteel} position={[0, -0.135, 0.144]} rotation={[-0.14, 0, 0]}>
                <boxGeometry args={[0.048, 0.014, 0.068]} />
              </mesh>
            </group>
            {/* Glowing front sight blade */}
            <mesh material={materials.accentCyan} position={[0, 0.075, -0.25]}>
              <boxGeometry args={[0.008, 0.015, 0.018]} />
            </mesh>

            {/* HandIK targets for 2-bone analytical IK */}
            <object3D ref={arRightIkRef} position={[0.010, -0.078, 0.060]} />
            <object3D ref={arLeftIkRef} position={[-0.022, -0.072, -0.155]} />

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
            {/* Hammer */}
            <mesh ref={magHammerRef} material={materials.darkShroud} position={[0, 0.036, 0.076]} rotation={[-0.25, 0, 0]}>
              <boxGeometry args={[0.010, 0.022, 0.018]} />
            </mesh>
            {/* Heavy polymer lower frame + Halo oversized trigger guard */}
            <mesh material={materials.darkShroud} position={[0, 0.004, -0.050]}>
              <boxGeometry args={[0.044, 0.030, 0.225]} />
            </mesh>
            <mesh material={materials.gunmetal} position={[0, -0.032, -0.042]}>
              <boxGeometry args={[0.034, 0.044, 0.095]} />
            </mesh>
            {/* Trigger */}
            <mesh ref={magTriggerRef} material={materials.brushedSteel} position={[0, -0.026, -0.015]} rotation={[0.35, 0, 0]}>
              <boxGeometry args={[0.008, 0.026, 0.011]} />
            </mesh>
            {/* Magazine release button */}
            <mesh ref={magReleaseRef} material={materials.brushedSteel} position={[-0.023, -0.020, 0.024]}>
              <boxGeometry args={[0.008, 0.012, 0.014]} />
            </mesh>
            {/* Heavy muzzle bore */}
            <mesh material={materials.grip} position={[0, 0.032, -0.185]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.025, 10]} />
            </mesh>
            {/* Angled grip */}
            <mesh material={materials.grip} position={[0, -0.062, 0.045]} rotation={[0.26, 0, 0]}>
              <boxGeometry args={[0.042, 0.118, 0.058]} />
            </mesh>
            {/* Animated detachable magazine */}
            <group ref={magMagazineRef}>
              <mesh material={materials.darkShroud} position={[0, -0.088, 0.055]} rotation={[0.26, 0, 0]}>
                <boxGeometry args={[0.030, 0.095, 0.042]} />
              </mesh>
              <mesh material={materials.brushedSteel} position={[0, -0.132, 0.068]} rotation={[0.26, 0, 0]}>
                <boxGeometry args={[0.044, 0.014, 0.060]} />
              </mesh>
            </group>

            {/* HandIK targets for 2-bone analytical IK */}
            <object3D ref={magRightIkRef} position={[0.014, -0.044, 0.070]} />
            <object3D ref={magLeftIkRef} position={[-0.020, -0.056, 0.042]} />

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
    </group>
    </>
  );
}
