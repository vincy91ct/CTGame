import * as THREE from 'three';
import { STRUCTURE_BY_ID } from '../world/cataniaRegistry';
import { applySpecTransform } from '../world/standaloneMount';
import { clamp, damp, lerp } from '../utils';
import type { FootballTeamSpec, KitPattern } from './footballTeams';
import {
  BALL_RADIUS,
  PITCH_HALF_X,
  PITCH_WORLD_Y,
  getAttackDir,
  type FootballMatchState,
  type FootballPlayer,
} from './footballEngine';
import type { FootballCameraPreset } from './footballHudStore';

interface PlayerRig3D {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  shadow: THREE.Mesh;
  bloodPool: THREE.Mesh;
}

const _camLocalPos = new THREE.Vector3();
const _camLocalLook = new THREE.Vector3();
const _camWorldPos = new THREE.Vector3();
const _camWorldLook = new THREE.Vector3();
const _quatTmp = new THREE.Quaternion();
const _axisTmp = new THREE.Vector3();
const _localFwd = new THREE.Vector3();
const _localRight = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);

function createJerseyTexture(
  primary: string,
  secondary: string,
  pattern: KitPattern,
  number: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 128, 128);

  if (pattern === 'stripes') {
    ctx.fillStyle = secondary;
    const stripeW = 16;
    for (let x = 0; x < 128; x += stripeW * 2) {
      ctx.fillRect(x, 0, stripeW, 128);
    }
  } else if (pattern === 'hoops') {
    ctx.fillStyle = secondary;
    for (let y = 0; y < 128; y += 32) {
      ctx.fillRect(0, y, 128, 16);
    }
  } else if (pattern === 'sash') {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(36, 0);
    ctx.lineTo(128, 112);
    ctx.lineTo(92, 128);
    ctx.closePath();
    ctx.fill();
  } else {
    // Classic collar & side trim accent for solid kits
    ctx.fillStyle = secondary;
    ctx.fillRect(0, 0, 128, 14);
    ctx.fillRect(0, 0, 10, 128);
    ctx.fillRect(118, 0, 10, 128);
  }

  // Crisp jersey number on back/center
  ctx.font = '900 54px "Impact", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(10, 14, 22, 0.85)';
  ctx.strokeText(String(number), 64, 68);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(number), 64, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFootballTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2e6ea';
  ctx.fillRect(0, 0, 256, 128);

  // Classic FIFA '98 Telstar / Tricolore black pentagon panels
  ctx.fillStyle = '#111827';
  const centers: [number, number][] = [
    [32, 34], [96, 34], [160, 34], [224, 34],
    [64, 94], [128, 94], [192, 94], [0, 94], [256, 94],
  ];
  for (const [cx, cy] of centers) {
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
      const px = cx + Math.cos(a) * 16;
      const py = cy + Math.sin(a) * 16;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Subtle geometric seam lines
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(6, 12, 8, 0.62)');
  grad.addColorStop(0.65, 'rgba(6, 12, 8, 0.28)');
  grad.addColorStop(1, 'rgba(6, 12, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 3D Three.js visualizer & FIFA '98 Broadcast Camera for a live match
 * played directly on Stadio Angelo Massimino's pitch.
 */
export class FootballMatchScene {
  readonly root = new THREE.Group();
  private playerRigs = new Map<number, PlayerRig3D>();
  private ballMesh: THREE.Mesh;
  private ballShadow: THREE.Mesh;
  private activeRing: THREE.Group;
  private activeOverheadArrow: THREE.Mesh;
  private passRing: THREE.Mesh;
  private disposables: { dispose: () => void }[] = [];

  cameraPreset: FootballCameraPreset = 'broadcast';
  private spectatorMode: boolean;
  private camSmoothedPos = new THREE.Vector3(0, 23, 35);
  private camSmoothedLook = new THREE.Vector3(0, 0.6, 0);
  private camInitialized = false;
  private animTime = 0;

  constructor(match: FootballMatchState, options?: { spectatorMode?: boolean }) {
    this.spectatorMode = !!(options?.spectatorMode ?? match.aiVsAi);
    this.root.name = 'fifa98-massimino-match';
    applySpecTransform(this.root, STRUCTURE_BY_ID.stadio_massimino);

    if (!this.spectatorMode) {
      // Balanced Massimino broadcast fill lights (avoid overexposing pitch lines past HDR Bloom threshold)
      const stadiumHemi = new THREE.HemisphereLight(0xeef4ff, 0x224e30, 0.42);
      stadiumHemi.position.set(0, 42, 0);
      this.root.add(stadiumHemi);

      const floodLeft = new THREE.PointLight(0xfff6e8, 380, 155, 1.55);
      floodLeft.position.set(-28, 36, 16);
      this.root.add(floodLeft);

      const floodRight = new THREE.PointLight(0xfff6e8, 380, 155, 1.55);
      floodRight.position.set(28, 36, -16);
      this.root.add(floodRight);
    }

    const shadowTex = createContactShadowTexture();
    this.disposables.push(shadowTex);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    this.disposables.push(shadowMat);

    // Shared geometries for all 14 composite footballers (low draw cost, rich silhouette)
    const torsoGeo = new THREE.BoxGeometry(0.46, 0.54, 0.26);
    const shortsGeo = new THREE.BoxGeometry(0.44, 0.24, 0.25);
    const headGeo = new THREE.SphereGeometry(0.165, 12, 10);
    const hairGeo = new THREE.SphereGeometry(0.172, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const upperLegGeo = new THREE.CylinderGeometry(0.085, 0.072, 0.36, 8);
    const sockGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.32, 8);
    const bootGeo = new THREE.BoxGeometry(0.12, 0.08, 0.22);
    const armGeo = new THREE.CylinderGeometry(0.062, 0.052, 0.44, 8);
    const gloveGeo = new THREE.BoxGeometry(0.10, 0.12, 0.10);
    const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
    shadowGeo.rotateX(-Math.PI / 2);
    const bloodGeo = new THREE.CircleGeometry(0.62, 14);
    bloodGeo.rotateX(-Math.PI / 2);
    const bloodMat = new THREE.MeshStandardMaterial({
      color: 0x620f15,
      roughness: 0.78,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });

    this.disposables.push(
      torsoGeo, shortsGeo, headGeo, hairGeo, upperLegGeo, sockGeo, bootGeo, armGeo, gloveGeo, shadowGeo, bloodGeo, bloodMat,
    );

    const skinTones = [0xe8be9e, 0xd9a57c, 0xf2ccb0, 0xc68e66];
    const hairTones = [0x1c1917, 0x3b2618, 0x5c3c1e, 0x292524];
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.42, metalness: 0.12 });
    const gkGloveMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.05 });
    this.disposables.push(bootMat, gkGloveMat);

    const teamShortsMat: Record<'home' | 'away', THREE.MeshStandardMaterial> = {
      home: new THREE.MeshStandardMaterial({ color: match.homeTeam.shortsHex, roughness: 0.72 }),
      away: new THREE.MeshStandardMaterial({ color: match.awayTeam.shortsHex, roughness: 0.72 }),
    };
    const teamSocksMat: Record<'home' | 'away', THREE.MeshStandardMaterial> = {
      home: new THREE.MeshStandardMaterial({ color: match.homeTeam.socksHex, roughness: 0.78 }),
      away: new THREE.MeshStandardMaterial({ color: match.awayTeam.socksHex, roughness: 0.78 }),
    };
    const teamGkShortsMat: Record<'home' | 'away', THREE.MeshStandardMaterial> = {
      home: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 }),
      away: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 }),
    };
    this.disposables.push(
      teamShortsMat.home, teamShortsMat.away,
      teamSocksMat.home, teamSocksMat.away,
      teamGkShortsMat.home, teamGkShortsMat.away,
    );

    for (let i = 0; i < match.players.length; i++) {
      const p = match.players[i];
      const spec: FootballTeamSpec = p.team === 'home' ? match.homeTeam : match.awayTeam;
      const isGk = p.role === 'GK';

      const jerseyTex = createJerseyTexture(
        isGk ? spec.gkHex : spec.primaryHex,
        isGk ? '#111827' : spec.secondaryHex,
        isGk ? 'solid' : spec.pattern,
        p.number,
      );
      const jerseyMat = new THREE.MeshStandardMaterial({
        map: jerseyTex,
        color: 0xffffff,
        emissive: new THREE.Color(isGk ? spec.gkHex : spec.primaryHex),
        emissiveIntensity: 0.14,
        roughness: 0.58,
        metalness: 0.04,
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color: skinTones[p.id % skinTones.length],
        roughness: 0.76,
      });
      const hairMat = new THREE.MeshStandardMaterial({
        color: hairTones[(p.id * 3) % hairTones.length],
        roughness: 0.86,
      });
      this.disposables.push(jerseyTex, jerseyMat, skinMat, hairMat);

      const pRoot = new THREE.Group();
      pRoot.scale.setScalar(1.18);
      const bodyTilt = new THREE.Group();
      pRoot.add(bodyTilt);

      // Torso (Jersey with number)
      const torso = new THREE.Mesh(torsoGeo, jerseyMat);
      torso.position.y = 1.08;
      torso.castShadow = true;
      bodyTilt.add(torso);

      // Shorts
      const shorts = new THREE.Mesh(shortsGeo, isGk ? teamGkShortsMat[p.team] : teamShortsMat[p.team]);
      shorts.position.y = 0.72;
      bodyTilt.add(shorts);

      // Head + Hair cap
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.52;
      head.castShadow = true;
      bodyTilt.add(head);

      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.y = 1.545;
      bodyTilt.add(hair);

      // Articulated Left & Right Legs (pivoted at hip y = 0.68)
      const buildLeg = (side: -1 | 1): THREE.Group => {
        const leg = new THREE.Group();
        leg.position.set(side * 0.125, 0.68, 0);
        const thigh = new THREE.Mesh(upperLegGeo, skinMat);
        thigh.position.y = -0.18;
        leg.add(thigh);
        const sock = new THREE.Mesh(sockGeo, teamSocksMat[p.team]);
        sock.position.y = -0.46;
        leg.add(sock);
        const boot = new THREE.Mesh(bootGeo, bootMat);
        boot.position.set(0, -0.64, 0.045);
        leg.add(boot);
        bodyTilt.add(leg);
        return leg;
      };
      const leftLeg = buildLeg(-1);
      const rightLeg = buildLeg(1);

      // Articulated Left & Right Arms (pivoted at shoulder y = 1.30)
      const buildArm = (side: -1 | 1): THREE.Group => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.295, 1.30, 0);
        const limb = new THREE.Mesh(armGeo, isGk ? jerseyMat : skinMat);
        limb.position.y = -0.20;
        arm.add(limb);
        if (isGk) {
          const glove = new THREE.Mesh(gloveGeo, gkGloveMat);
          glove.position.y = -0.44;
          arm.add(glove);
        }
        bodyTilt.add(arm);
        return arm;
      };
      const leftArm = buildArm(-1);
      const rightArm = buildArm(1);

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.y = 0.02;
      pRoot.add(shadow);

      const bloodPool = new THREE.Mesh(bloodGeo, bloodMat);
      bloodPool.position.set(0, 0.032, 0.35);
      bloodPool.visible = false;
      pRoot.add(bloodPool);

      this.root.add(pRoot);
      this.playerRigs.set(p.id, {
        root: pRoot,
        bodyTilt,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        shadow,
        bloodPool,
      });
    }

    // Classic FIFA '98 Football (slightly scaled 1.15x for crisp broadcast readability)
    const ballTex = createFootballTexture();
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS * 1.16, 18, 14);
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTex,
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.05,
      roughness: 0.42,
      metalness: 0.04,
    });
    this.disposables.push(ballTex, ballGeo, ballMat);
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = true;
    this.root.add(this.ballMesh);

    const ballShadowGeo = new THREE.PlaneGeometry(0.75, 0.75);
    ballShadowGeo.rotateX(-Math.PI / 2);
    this.disposables.push(ballShadowGeo);
    this.ballShadow = new THREE.Mesh(ballShadowGeo, shadowMat);
    this.ballShadow.position.y = PITCH_WORLD_Y + 0.025;
    this.root.add(this.ballShadow);

    // Active Player FIFA '98 Ground Selection Ring + Forward Aim Chevron
    this.activeRing = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.56, 0.74, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.activeRing.add(ringMesh);

    const chevronShape = new THREE.Shape();
    chevronShape.moveTo(0, 1.18);
    chevronShape.lineTo(0.32, 0.80);
    chevronShape.lineTo(-0.32, 0.80);
    chevronShape.closePath();
    const chevronGeo = new THREE.ShapeGeometry(chevronShape);
    chevronGeo.rotateX(Math.PI / 2);
    const chevronMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const chevronMesh = new THREE.Mesh(chevronGeo, chevronMat);
    this.activeRing.add(chevronMesh);
    this.activeRing.position.y = PITCH_WORLD_Y + 0.035;
    this.root.add(this.activeRing);
    this.disposables.push(ringGeo, ringMat, chevronGeo, chevronMat);

    // Classic FIFA '98 floating inverted pyramid arrow above the controlled player's head
    const arrowGeo = new THREE.ConeGeometry(0.28, 0.52, 4);
    arrowGeo.rotateX(Math.PI);
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
    });
    this.activeOverheadArrow = new THREE.Mesh(arrowGeo, arrowMat);
    this.root.add(this.activeOverheadArrow);
    this.disposables.push(arrowGeo, arrowMat);

    // Subtle Pass Target Teammate Ring (sky-blue Rossazzurri hint)
    const passRingGeo = new THREE.RingGeometry(0.48, 0.60, 22);
    passRingGeo.rotateX(-Math.PI / 2);
    const passRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.passRing = new THREE.Mesh(passRingGeo, passRingMat);
    this.passRing.position.y = PITCH_WORLD_Y + 0.03;
    this.passRing.visible = false;
    this.root.add(this.passRing);
    this.disposables.push(passRingGeo, passRingMat);

    this.syncVisuals(match, 0.016);
  }

  cycleCameraPreset(): FootballCameraPreset {
    const order: FootballCameraPreset[] = ['broadcast', 'wide', 'action'];
    const idx = order.indexOf(this.cameraPreset);
    this.cameraPreset = order[(idx + 1) % order.length];
    return this.cameraPreset;
  }

  /**
   * Maps screen-space WASD / Arrow inputs (`right: -1..+1`, `up: -1..+1`)
   * cleanly into local pitch `(moveX, moveZ)` for whichever FIFA '98 camera is active!
   */
  mapScreenInputToPitch(
    screenRight: number,
    screenUp: number,
    out: { moveX: number; moveZ: number },
  ): void {
    // Compute horizontal forward & right vectors in stadium local space from smoothed camera
    _localFwd.set(
      this.camSmoothedLook.x - this.camSmoothedPos.x,
      0,
      this.camSmoothedLook.z - this.camSmoothedPos.z,
    );
    if (_localFwd.lengthSq() < 1e-4) {
      _localFwd.set(0, 0, -1);
    } else {
      _localFwd.normalize();
    }
    _localRight.crossVectors(_localFwd, _upY).normalize();

    out.moveX = _localRight.x * screenRight + _localFwd.x * screenUp;
    out.moveZ = _localRight.z * screenRight + _localFwd.z * screenUp;
    const len = Math.hypot(out.moveX, out.moveZ);
    if (len > 1) {
      out.moveX /= len;
      out.moveZ /= len;
    }
  }

  /** Syncs all 14 footballers, football spin/height, ground indicators, and FIFA '98 broadcast camera. */
  syncVisuals(match: FootballMatchState, dt: number): void {
    this.animTime += dt;

    // 1. Update 14 articulated footballers
    let controlledPlayer: FootballPlayer | null = null;
    let passTarget: FootballPlayer | null = null;

    for (let i = 0; i < match.players.length; i++) {
      const p = match.players[i];
      if (p.id === match.controlledPlayerId) controlledPlayer = p;
      if (p.id === match.passTargetPlayerId) passTarget = p;

      const rig = this.playerRigs.get(p.id);
      if (!rig) continue;

      if (p.lifeState === 'loaded') {
        rig.root.visible = false;
        continue;
      }
      rig.root.visible = true;

      if (p.carryLocalPos) {
        // Carried horizontally between two 118 paramedics toward the ambulance rear doors
        rig.root.position.set(p.carryLocalPos.x, p.carryLocalPos.y, p.carryLocalPos.z);
        rig.root.rotation.y = p.carryLocalPos.facing;
        rig.bodyTilt.position.y = 0.22;
        rig.bodyTilt.rotation.x = 1.54;
        rig.bodyTilt.rotation.z = 0;
        rig.leftLeg.rotation.x = 0.12;
        rig.rightLeg.rotation.x = -0.08;
        rig.leftArm.rotation.x = -0.35;
        rig.rightArm.rotation.x = -0.25;
        rig.shadow.visible = false;
        rig.bloodPool.visible = false;
        continue;
      }

      rig.shadow.visible = true;
      rig.root.position.set(p.x, PITCH_WORLD_Y, p.z);
      rig.root.rotation.y = p.facing;

      if (p.lifeState === 'dead' || p.lifeState === 'injured') {
        const fp = clamp(p.fallProgress ?? 1, 0, 1);
        rig.bodyTilt.position.y = 0.22 * fp;
        rig.bodyTilt.rotation.x = 1.48 * fp;
        rig.bodyTilt.rotation.z = (p.fallRoll ?? 0.25) * fp;
        rig.leftLeg.rotation.x = 0.26 * fp;
        rig.rightLeg.rotation.x = -0.18 * fp;
        rig.leftArm.rotation.x = -0.75 * fp;
        rig.rightArm.rotation.x = -0.55 * fp;
        rig.bloodPool.visible = true;
        rig.bloodPool.scale.setScalar(p.lifeState === 'dead' ? 1.0 : 0.65);
        continue;
      }

      rig.bloodPool.visible = false;
      const speed = Math.hypot(p.vx, p.vz);
      const runAmp = clamp(speed / 9.0, 0, 1.15);
      const stride = Math.sin(p.stridePhase);

      // Slide tackle / goalkeeper dive / panic flee / normal running stride
      if (p.lifeState === 'fleeing') {
        const bounce = Math.abs(Math.cos(p.stridePhase)) * 0.08 * runAmp;
        rig.bodyTilt.position.y = bounce;
        rig.bodyTilt.rotation.x = 0.2 * runAmp;
        rig.bodyTilt.rotation.z = 0;
        rig.leftLeg.rotation.x = stride * 0.85 * runAmp;
        rig.rightLeg.rotation.x = -stride * 0.85 * runAmp;
        rig.leftArm.rotation.x = -1.25 + stride * 0.55 * runAmp;
        rig.rightArm.rotation.x = -1.25 - stride * 0.55 * runAmp;
      } else if (p.tackleTimer > 0) {
        rig.bodyTilt.position.y = -0.36;
        rig.bodyTilt.rotation.x = -0.95;
        rig.bodyTilt.rotation.z = 0;
        rig.leftLeg.rotation.x = -0.85;
        rig.rightLeg.rotation.x = 0.55;
        rig.leftArm.rotation.x = 0.6;
        rig.rightArm.rotation.x = -0.4;
      } else if (p.diveTimer > 0) {
        rig.bodyTilt.position.y = -0.18;
        rig.bodyTilt.rotation.x = 0;
        rig.bodyTilt.rotation.z = p.diveDirZ * 1.05;
        rig.leftArm.rotation.x = -2.4;
        rig.rightArm.rotation.x = -2.4;
        rig.leftLeg.rotation.x = 0.25;
        rig.rightLeg.rotation.x = -0.25;
      } else {
        const bounce = Math.abs(Math.cos(p.stridePhase)) * 0.06 * runAmp;
        rig.bodyTilt.position.y = bounce;
        rig.bodyTilt.rotation.x = runAmp * 0.14;
        rig.bodyTilt.rotation.z = 0;

        const kickSwing = p.kickAnim > 0 ? Math.sin(p.kickAnim * Math.PI) * 1.15 : 0;
        rig.leftLeg.rotation.x = stride * 0.68 * runAmp;
        rig.rightLeg.rotation.x = -stride * 0.68 * runAmp - kickSwing;
        rig.leftArm.rotation.x = -stride * 0.55 * runAmp;
        rig.rightArm.rotation.x = stride * 0.55 * runAmp + kickSwing * 0.4;
      }
    }

    // 2. Update football position, spin, and dynamic altitude-scaled shadow
    const b = match.ball;
    this.ballMesh.position.set(b.x, PITCH_WORLD_Y + b.y, b.z);
    const spinMag = Math.hypot(b.spinX, b.spinZ);
    if (spinMag > 0.05) {
      _axisTmp.set(b.spinX / spinMag, 0, b.spinZ / spinMag);
      _quatTmp.setFromAxisAngle(_axisTmp, spinMag * dt);
      this.ballMesh.quaternion.premultiply(_quatTmp);
    }
    this.ballShadow.position.set(b.x, PITCH_WORLD_Y + 0.025, b.z);
    const altScale = clamp(1 - (b.y - BALL_RADIUS) * 0.12, 0.45, 1.05);
    this.ballShadow.scale.set(altScale, altScale, 1);

    // 3. Active player selection ring, FIFA '98 overhead arrow & pass target hint ring
    const hidePlayerGuides = this.spectatorMode || !!match.aiVsAi;
    if (controlledPlayer && !hidePlayerGuides) {
      const showCtrl = match.phase !== 'fulltime';
      this.activeRing.visible = showCtrl;
      this.activeRing.position.set(controlledPlayer.x, PITCH_WORLD_Y + 0.04, controlledPlayer.z);
      this.activeRing.rotation.y = controlledPlayer.facing;
      const pulse = 1 + Math.sin(this.animTime * 8) * 0.06;
      this.activeRing.scale.set(pulse, 1, pulse);

      this.activeOverheadArrow.visible = showCtrl;
      const bobY = Math.sin(this.animTime * 6.5) * 0.14;
      this.activeOverheadArrow.position.set(controlledPlayer.x, PITCH_WORLD_Y + 2.65 + bobY, controlledPlayer.z);
      this.activeOverheadArrow.rotation.y = this.animTime * 2.4;
    } else {
      this.activeRing.visible = false;
      this.activeOverheadArrow.visible = false;
    }
    if (passTarget && !hidePlayerGuides && match.phase === 'playing') {
      this.passRing.visible = true;
      this.passRing.position.set(passTarget.x, PITCH_WORLD_Y + 0.032, passTarget.z);
    } else {
      this.passRing.visible = false;
    }
  }

  /**
   * Drives the Three.js camera with classic FIFA '98 Broadcast / Wide / Action framing
   * directly inside Stadio Angelo Massimino.
   */
  updateCamera(camera: THREE.PerspectiveCamera, match: FootballMatchState, dt: number): void {
    const b = match.ball;
    const ctrl = match.players.find((p) => p.id === match.controlledPlayerId);
    const focusX = ctrl ? lerp(b.x, ctrl.x, 0.22) : b.x;
    const focusZ = ctrl ? lerp(b.z, ctrl.z, 0.22) : b.z;

    let targetFov = 48;

    if (match.phase === 'goal' && match.lastScorerId !== null) {
      // Dramatic FIFA '98 goal celebration close-up tracking scorer!
      const scorer = match.players.find((p) => p.id === match.lastScorerId);
      const sx = scorer ? scorer.x : b.x;
      const sz = scorer ? scorer.z : b.z;
      _camLocalPos.set(sx * 0.85, 8.2, sz + 14.5);
      _camLocalLook.set(sx, 1.4, sz);
      targetFov = 44;
    } else if (this.cameraPreset === 'broadcast') {
      // Iconic FIFA '98 Broadcast sideline TV cam (sits on +Z Tribuna B side, looks toward covered Tribuna A!)
      // Left-to-right on screen matches +X (Catania 1st-half attack direction!)
      const clampedX = clamp(focusX * 0.86, -PITCH_HALF_X + 14, PITCH_HALF_X - 14);
      const clampedZ = clamp(focusZ * 0.42, -9, 9);
      _camLocalPos.set(clampedX, 22.5, clampedZ + 36.5);
      _camLocalLook.set(clamp(focusX * 0.92, -PITCH_HALF_X + 7, PITCH_HALF_X - 7), 0.7, clampedZ - 2.5);
      targetFov = 46;
    } else if (this.cameraPreset === 'wide') {
      // Wide Tactical Tele camera showing full passing lanes
      const clampedX = clamp(focusX * 0.72, -PITCH_HALF_X + 20, PITCH_HALF_X - 20);
      _camLocalPos.set(clampedX, 31.5, 44.0);
      _camLocalLook.set(clampedX, 0.6, -1.0);
      targetFov = 50;
    } else {
      // Classic FIFA '98 End-to-End Action cam behind Catania's attack!
      const atk = getAttackDir(match, 'home');
      _camLocalPos.set(
        clamp(focusX - atk * 26.5, -PITCH_HALF_X - 14, PITCH_HALF_X + 14),
        16.5,
        clamp(focusZ * 0.68, -17, 17),
      );
      _camLocalLook.set(focusX + atk * 12.0, 0.9, focusZ * 0.55);
      targetFov = 54;
    }

    if (!this.camInitialized) {
      this.camSmoothedPos.copy(_camLocalPos);
      this.camSmoothedLook.copy(_camLocalLook);
      this.camInitialized = true;
    } else {
      const k = damp(match.phase === 'goal' ? 5.5 : 7.5, dt);
      this.camSmoothedPos.lerp(_camLocalPos, k);
      this.camSmoothedLook.lerp(_camLocalLook, k);
    }

    // Add camera trauma shake on goals & goalpost hits
    const sh = match.cameraShake * match.cameraShake;
    const shX = sh > 0.001 ? Math.sin(this.animTime * 43) * sh * 0.55 : 0;
    const shY = sh > 0.001 ? Math.cos(this.animTime * 37) * sh * 0.45 : 0;

    this.root.updateMatrixWorld(true);
    _camWorldPos.set(
      this.camSmoothedPos.x + shX,
      this.camSmoothedPos.y + shY,
      this.camSmoothedPos.z,
    );
    _camWorldLook.copy(this.camSmoothedLook);
    this.root.localToWorld(_camWorldPos);
    this.root.localToWorld(_camWorldLook);

    camera.position.copy(_camWorldPos);
    camera.rotation.set(0, 0, 0);
    camera.lookAt(_camWorldLook);

    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = lerp(camera.fov, targetFov, damp(6, dt));
      camera.updateProjectionMatrix();
    }
  }

  dispose(): void {
    for (let i = 0; i < this.disposables.length; i++) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
    this.playerRigs.clear();
  }
}
