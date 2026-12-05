import * as THREE from 'three';

/**
 * Coordinate-frame-invariant 2-bone analytical IK + palm alignment + finger curl solver
 * for the imported AlterunaFPS Armature (`fps-arms.glb`).
 *
 * All bone axes are measured automatically from the loaded bind/rest pose so left/right
 * mirrored FBX bone conventions never cause flipped wrists or backward-bending elbows.
 */

export type FingerName = 'Index' | 'Middle' | 'Ring' | 'Pinky' | 'Thumb';

export interface FingerRig {
  bones: THREE.Bone[];
  restQuats: THREE.Quaternion[];
  localCurlAxes: THREE.Vector3[];
  localSpreadAxis: THREE.Vector3;
}

export interface ArmChainRig {
  side: 'Left' | 'Right';
  root: THREE.Object3D;
  upper: THREE.Bone;
  lower: THREE.Bone;
  hand: THREE.Bone;
  restUpperQuat: THREE.Quaternion;
  restLowerQuat: THREE.Quaternion;
  restHandQuat: THREE.Quaternion;
  upperLen: number;
  lowerLen: number;
  restUpperDir: THREE.Vector3;
  restBendNormal: THREE.Vector3;
  /** Orthonormal palm basis in Hand-bone local space: X=across(thumb->pinky), Y=fwd(wrist->knuckles), Z=backOfHand */
  handLocalToPalmMatrix: THREE.Matrix4;
  fingers: Record<FingerName, FingerRig>;
}

export interface FpsArmsRig {
  root: THREE.Object3D;
  left: ArmChainRig;
  right: ArmChainRig;
}

const FINGER_NAMES: readonly FingerName[] = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'];
const SEGMENT_NAMES = ['Proximal', 'Intermediate', 'Distal'] as const;

// Scratch math objects (zero allocations in per-frame update)
const _vUpper = new THREE.Vector3();
const _vLower = new THREE.Vector3();
const _vHand = new THREE.Vector3();
const _vPole = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vPoleDir = new THREE.Vector3();
const _vPlaneN = new THREE.Vector3();
const _vBendDir = new THREE.Vector3();
const _vElbow = new THREE.Vector3();
const _vWrist = new THREE.Vector3();
const _vUDirCur = new THREE.Vector3();
const _vLDirCur = new THREE.Vector3();
const _vPlaneCur = new THREE.Vector3();
const _vTmp1 = new THREE.Vector3();
const _vTmp2 = new THREE.Vector3();
const _mRest = new THREE.Matrix4();
const _mWant = new THREE.Matrix4();
const _qParentWorld = new THREE.Quaternion();
const _qUpperWorld = new THREE.Quaternion();
const _qLowerWorld = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _qRest = new THREE.Quaternion();
const _qWant = new THREE.Quaternion();
const _qTargetPalm = new THREE.Quaternion();
const _qCurl = new THREE.Quaternion();
const _qSpread = new THREE.Quaternion();
const _mPalmBasis = new THREE.Matrix4();

function findBone(root: THREE.Object3D, name: string): THREE.Bone | null {
  let found: THREE.Bone | null = null;
  root.traverse((obj) => {
    if (!found && (obj as THREE.Bone).isBone && obj.name === name) {
      found = obj as THREE.Bone;
    }
  });
  return found;
}

function buildArmChain(root: THREE.Object3D, side: 'Left' | 'Right'): ArmChainRig | null {
  const upper = findBone(root, `${side}_UpperArm`);
  const lower = findBone(root, `${side}_LowerArm`);
  const hand = findBone(root, `${side}_Hand`);
  if (!upper || !lower || !hand) return null;

  const restUpperQuat = upper.quaternion.clone();
  const restLowerQuat = lower.quaternion.clone();
  const restHandQuat = hand.quaternion.clone();

  root.updateMatrixWorld(true);
  const pUpper = new THREE.Vector3();
  const pLower = new THREE.Vector3();
  const pHand = new THREE.Vector3();
  upper.getWorldPosition(pUpper);
  lower.getWorldPosition(pLower);
  hand.getWorldPosition(pHand);

  const upperLen = pUpper.distanceTo(pLower);
  const lowerLen = pLower.distanceTo(pHand);

  // Measure rest-pose upper direction and natural elbow bend normal
  const restUpperDir = pLower.clone().sub(pUpper).normalize();
  const restLowerDir = pHand.clone().sub(pLower).normalize();
  const restBendNormal = new THREE.Vector3().crossVectors(restUpperDir, restLowerDir);
  if (restBendNormal.lengthSq() < 1e-6) {
    restBendNormal.set(side === 'Right' ? 1 : -1, 0, 0);
  } else {
    restBendNormal.normalize();
  }

  // Build orthonormal palm frame from knuckles in rest pose
  const idxProx = findBone(root, `${side}_IndexProximal`);
  const midProx = findBone(root, `${side}_MiddleProximal`);
  const pinkyProx = findBone(root, `${side}_PinkyProximal`);

  const pIdx = new THREE.Vector3();
  const pMid = new THREE.Vector3();
  const pPinky = new THREE.Vector3();
  if (idxProx) idxProx.getWorldPosition(pIdx);
  else pIdx.copy(pHand).add(new THREE.Vector3(0, 0, 0.08));
  if (midProx) midProx.getWorldPosition(pMid);
  else pMid.copy(pHand).add(new THREE.Vector3(0, 0, 0.08));
  if (pinkyProx) pinkyProx.getWorldPosition(pPinky);
  else pPinky.copy(pHand).add(new THREE.Vector3(0, 0, 0.08));

  // Palm forward = wrist -> middle knuckle
  const palmFwd = pMid.clone().sub(pHand).normalize();
  // Across knuckles = pinky -> index (points toward thumb side)
  const palmThumbSide = pIdx.clone().sub(pPinky).normalize();
  // Orthogonalize: palmBack must point OUTWARD away from body center (+X for Right, -X for Left in rest pose)
  const palmBack = new THREE.Vector3().crossVectors(palmFwd, palmThumbSide).normalize();
  const outwardSign = side === 'Right' ? 1 : -1;
  if (palmBack.x * outwardSign < 0) {
    palmBack.negate();
  }
  const palmX = new THREE.Vector3().crossVectors(palmFwd, palmBack).normalize();

  // Express this palm world basis in Hand-bone local space:
  // palmWorldMatrix = handWorldMatrix * handLocalToPalmMatrix
  const handWorldQ = new THREE.Quaternion();
  hand.getWorldQuaternion(handWorldQ);
  const invHandWorld = new THREE.Matrix4().makeRotationFromQuaternion(handWorldQ).invert();
  const palmWorldMat = new THREE.Matrix4().makeBasis(palmX, palmFwd, palmBack);
  const handLocalToPalmMatrix = new THREE.Matrix4().multiplyMatrices(invHandWorld, palmWorldMat);

  // Measure per-finger curl & spread axes in each segment's local space
  const fingers = {} as Record<FingerName, FingerRig>;
  for (const fname of FINGER_NAMES) {
    const segBones: THREE.Bone[] = [];
    const restQuats: THREE.Quaternion[] = [];
    const localCurlAxes: THREE.Vector3[] = [];
    for (const seg of SEGMENT_NAMES) {
      const b = findBone(root, `${side}_${fname}${seg}`);
      if (b) {
        segBones.push(b);
        restQuats.push(b.quaternion.clone());
      }
    }

    // Determine finger curl direction: curls toward palm inner normal (-palmBack)
    const palmInner = palmBack.clone().negate();
    for (let i = 0; i < segBones.length; i++) {
      const b = segBones[i];
      const nextBone = segBones[i + 1] ?? findBone(root, `${side}_${fname}DistalEnd`);
      const p0 = new THREE.Vector3();
      const p1 = new THREE.Vector3();
      b.getWorldPosition(p0);
      if (nextBone) {
        nextBone.getWorldPosition(p1);
      } else {
        p1.copy(p0).add(palmFwd.clone().multiplyScalar(0.02));
      }
      const fDir = p1.sub(p0).normalize();
      // Curl axis = cross(fDir, curlTowardDir) so positive angle rotates fDir toward curlTowardDir
      const curlToward = fname === 'Thumb'
        ? palmInner.clone().addScaledVector(palmThumbSide, -0.65).normalize()
        : palmInner;
      const worldAxis = new THREE.Vector3().crossVectors(fDir, curlToward);
      if (worldAxis.lengthSq() < 1e-6) {
        worldAxis.copy(palmThumbSide);
      } else {
        worldAxis.normalize();
      }
      const bwq = new THREE.Quaternion();
      b.getWorldQuaternion(bwq);
      const localAxis = worldAxis.clone().applyQuaternion(bwq.invert()).normalize();
      localCurlAxes.push(localAxis);
    }

    const spreadLocal = new THREE.Vector3(0, 0, 1);
    if (segBones.length > 0) {
      const bwq0 = new THREE.Quaternion();
      segBones[0].getWorldQuaternion(bwq0);
      spreadLocal.copy(palmBack).applyQuaternion(bwq0.invert()).normalize();
    }

    fingers[fname] = {
      bones: segBones,
      restQuats,
      localCurlAxes,
      localSpreadAxis: spreadLocal,
    };
  }

  return {
    side,
    root,
    upper,
    lower,
    hand,
    restUpperQuat,
    restLowerQuat,
    restHandQuat,
    upperLen,
    lowerLen,
    restUpperDir,
    restBendNormal,
    handLocalToPalmMatrix,
    fingers,
  };
}

export function createFpsArmsRig(root: THREE.Object3D): FpsArmsRig | null {
  const left = buildArmChain(root, 'Left');
  const right = buildArmChain(root, 'Right');
  if (!left || !right) return null;
  return { root, left, right };
}

/**
 * Solve 2-bone analytical IK for UpperArm -> LowerArm -> Hand and orient Hand palm
 * to match `palmBasisTarget` (world quaternion where +Y = fingers forward, +Z = back of hand).
 */
export function solveArmIk(
  chain: ArmChainRig,
  wristTargetWorld: THREE.Vector3,
  elbowPoleWorld: THREE.Vector3,
  palmFwdWorld: THREE.Vector3,
  palmBackWorld: THREE.Vector3,
): void {
  // 1. Reset chain to rest pose so bone lengths/frames are exact
  chain.upper.quaternion.copy(chain.restUpperQuat);
  chain.lower.quaternion.copy(chain.restLowerQuat);
  chain.hand.quaternion.copy(chain.restHandQuat);
  chain.upper.updateMatrixWorld(true);

  chain.upper.getWorldPosition(_vUpper);
  chain.lower.getWorldPosition(_vLower);
  chain.hand.getWorldPosition(_vHand);

  const a = chain.upperLen;
  const b = chain.lowerLen;

  _vDir.copy(wristTargetWorld).sub(_vUpper);
  const rawDist = _vDir.length();
  if (rawDist < 1e-5) return;
  const c = THREE.MathUtils.clamp(rawDist, Math.abs(a - b) + 0.015, a + b - 0.004);
  _vDir.divideScalar(rawDist);

  // Pole plane normal = normalize(cross(dirToTarget, poleVec))
  _vPoleDir.copy(elbowPoleWorld).sub(_vUpper);
  _vPlaneN.crossVectors(_vDir, _vPoleDir);
  if (_vPlaneN.lengthSq() < 1e-6) {
    _vPlaneN.set(0, 1, 0);
  } else {
    _vPlaneN.normalize();
  }
  _vBendDir.crossVectors(_vPlaneN, _vDir).normalize();

  const cosA = THREE.MathUtils.clamp((a * a + c * c - b * b) / (2 * a * c), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  _vElbow.copy(_vUpper).addScaledVector(_vDir, a * cosA).addScaledVector(_vBendDir, a * sinA);
  _vWrist.copy(_vUpper).addScaledVector(_vDir, c);

  // Align upper arm using orthonormal basis: (restUpperDir, restBendNormal) -> (wantUpperDir, wantPlaneN)
  _vUDirCur.copy(_vLower).sub(_vUpper).normalize();
  _vLDirCur.copy(_vHand).sub(_vLower).normalize();
  _vPlaneCur.crossVectors(_vUDirCur, _vLDirCur);
  if (_vPlaneCur.lengthSq() < 1e-6) {
    _vPlaneCur.copy(chain.restBendNormal);
  } else {
    _vPlaneCur.normalize();
  }

  _vTmp1.copy(_vElbow).sub(_vUpper).normalize();
  // Ensure bend normal polarity matches: cross(wantUpperDir, wantLowerDir) points along -planeN
  _vTmp2.copy(_vWrist).sub(_vElbow).normalize();
  const wantPlane = _vBendDir.crossVectors(_vTmp1, _vTmp2);
  if (wantPlane.lengthSq() < 1e-6) {
    wantPlane.copy(_vPlaneN);
  } else {
    wantPlane.normalize();
  }

  // Rest basis
  _vPoleDir.crossVectors(_vUDirCur, _vPlaneCur).normalize();
  _mRest.makeBasis(_vUDirCur, _vPlaneCur, _vPoleDir);
  _qRest.setFromRotationMatrix(_mRest);

  // Desired basis
  _vPole.crossVectors(_vTmp1, wantPlane).normalize();
  _mWant.makeBasis(_vTmp1, wantPlane, _vPole);
  _qWant.setFromRotationMatrix(_mWant);

  // World-space rotation delta for upper arm
  _qDelta.copy(_qWant).multiply(_qRest.invert());
  chain.upper.getWorldQuaternion(_qUpperWorld);
  _qUpperWorld.premultiply(_qDelta);
  if (chain.upper.parent) {
    chain.upper.parent.getWorldQuaternion(_qParentWorld);
    chain.upper.quaternion.copy(_qParentWorld.invert()).multiply(_qUpperWorld);
  } else {
    chain.upper.quaternion.copy(_qUpperWorld);
  }
  chain.upper.updateMatrixWorld(true);

  // 2. Bend lower arm so hand reaches _vWrist
  chain.lower.getWorldPosition(_vLower);
  chain.hand.getWorldPosition(_vHand);
  _vLDirCur.copy(_vHand).sub(_vLower).normalize();
  _vTmp2.copy(_vWrist).sub(_vLower).normalize();
  _qDelta.setFromUnitVectors(_vLDirCur, _vTmp2);
  chain.lower.getWorldQuaternion(_qLowerWorld);
  _qLowerWorld.premultiply(_qDelta);
  chain.upper.getWorldQuaternion(_qUpperWorld);
  chain.lower.quaternion.copy(_qUpperWorld.invert()).multiply(_qLowerWorld);
  chain.lower.updateMatrixWorld(true);

  // 3. Orient Hand bone so its palm basis aligns with (palmFwdWorld, palmBackWorld)
  _vTmp1.copy(palmFwdWorld).normalize();
  _vTmp2.copy(palmBackWorld).addScaledVector(_vTmp1, -palmBackWorld.dot(_vTmp1)).normalize();
  _vPlaneN.crossVectors(_vTmp1, _vTmp2).normalize();
  _mPalmBasis.makeBasis(_vPlaneN, _vTmp1, _vTmp2);
  // handWorld = palmWorld * inv(handLocalToPalmMatrix)
  _mWant.copy(chain.handLocalToPalmMatrix).invert();
  _mPalmBasis.multiply(_mWant);
  _qTargetPalm.setFromRotationMatrix(_mPalmBasis);
  chain.lower.getWorldQuaternion(_qLowerWorld);
  chain.hand.quaternion.copy(_qLowerWorld.invert()).multiply(_qTargetPalm);
}

export interface FingerCurlSpec {
  Index: readonly [number, number, number];
  Middle: readonly [number, number, number];
  Ring: readonly [number, number, number];
  Pinky: readonly [number, number, number];
  Thumb: readonly [number, number, number];
  /** Optional finger spread radians around palm back axis */
  spread?: Partial<Record<FingerName, number>>;
}

/**
 * Exact right-hand gun grip pose ported from AlterunaFPS `RightHandGunPose.anim`
 * (radians per phalanx: Proximal, Intermediate, Distal; Index stays poised on trigger).
 */
export const RIGHT_HAND_GUN_POSE: FingerCurlSpec = {
  Index: [0.32, 0.58, 0.35],
  Middle: [0.95, 1.25, 0.72],
  Ring: [1.02, 1.22, 0.78],
  Pinky: [1.05, 1.12, 0.85],
  Thumb: [0.42, 0.72, 0.45],
  spread: { Index: -0.06, Middle: 0.04, Ring: 0.08, Pinky: 0.12, Thumb: -0.18 },
};

/** Left support hand grip around pistol under-frame / rifle handguard */
export const LEFT_HAND_SUPPORT_POSE: FingerCurlSpec = {
  Index: [0.78, 0.96, 0.58],
  Middle: [0.88, 1.08, 0.65],
  Ring: [0.92, 1.12, 0.68],
  Pinky: [0.95, 1.10, 0.72],
  Thumb: [0.34, 0.52, 0.35],
  spread: { Index: -0.05, Middle: 0.02, Ring: 0.06, Pinky: 0.10, Thumb: 0.15 },
};

/** Left hand mag-pinch / slide-rack pose during reload */
export const LEFT_HAND_RELOAD_PINCH_POSE: FingerCurlSpec = {
  Index: [0.58, 0.75, 0.48],
  Middle: [0.68, 0.82, 0.52],
  Ring: [0.95, 1.05, 0.70],
  Pinky: [1.05, 1.15, 0.78],
  Thumb: [0.55, 0.68, 0.45],
  spread: { Index: 0.05, Thumb: -0.12 },
};

export function applyHandPose(
  chain: ArmChainRig,
  pose: FingerCurlSpec,
  triggerExtraCurl = 0,
  blendPose?: FingerCurlSpec,
  blendAlpha = 0,
): void {
  const a = THREE.MathUtils.clamp(blendAlpha, 0, 1);
  for (const fname of FINGER_NAMES) {
    const f = chain.fingers[fname];
    if (!f) continue;
    const anglesA = pose[fname];
    const anglesB = blendPose ? blendPose[fname] : anglesA;
    const spA = pose.spread?.[fname] ?? 0;
    const spB = blendPose?.spread?.[fname] ?? spA;
    const sp = spA + (spB - spA) * a;

    for (let i = 0; i < f.bones.length; i++) {
      const bone = f.bones[i];
      bone.quaternion.copy(f.restQuats[i]);
      let ang = (anglesA[i] ?? 0) + ((anglesB[i] ?? 0) - (anglesA[i] ?? 0)) * a;
      if (fname === 'Index' && triggerExtraCurl > 0) {
        ang += triggerExtraCurl * (i === 0 ? 0.38 : 0.48);
      }
      _qCurl.setFromAxisAngle(f.localCurlAxes[i], ang);
      bone.quaternion.multiply(_qCurl);
      if (i === 0 && Math.abs(sp) > 1e-4) {
        _qSpread.setFromAxisAngle(f.localSpreadAxis, sp);
        bone.quaternion.multiply(_qSpread);
      }
    }
  }
}
