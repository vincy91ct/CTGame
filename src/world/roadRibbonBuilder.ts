import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { segmentWidthAt, type StreetPolyline } from './streetPolylines';

export interface RoadJunctionSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  kind: 'roundabout' | 'plaza' | 'intersection';
  /** Optional central island radius for roundabouts (grass/stone island inside asphalt ring). */
  islandRadius?: number;
}

export interface RoadNetworkBuildOptions {
  name: string;
  polylines: readonly StreetPolyline[];
  junctions?: readonly RoadJunctionSpec[];
  isSoftwareGl?: boolean;
  /** Optional basalt paving look for historic streets (e.g. Via Plebiscito). */
  historicBasalt?: boolean;
}

let _cachedAsphaltTex: THREE.CanvasTexture | null = null;
let _cachedBasaltTex: THREE.CanvasTexture | null = null;

function createRoadCanvasTexture(basalt: boolean): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = basalt ? '#3b3c41' : '#32373f';
  ctx.fillRect(0, 0, w, h);

  if (basalt) {
    // Subtle Etna lava-stone ashlar pattern (basole laviche)
    const cols = 8;
    const rows = 20;
    const cw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const shade = 52 + ((r * 17 + col * 31) & 15);
        ctx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade + 5})`;
        ctx.fillRect(col * cw + offset + 1, r * rh + 1, cw - 2, rh - 2);
      }
    }
  } else {
    // Etna basalt-aggregate asphalt grain
    for (let i = 0; i < 1600; i++) {
      const gx = (i * 53) % w;
      const gy = (i * 113 + Math.floor(i / 6) * 19) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20,24,30,0.22)' : 'rgba(130,138,150,0.12)';
      ctx.fillRect(gx, gy, 2, 3);
    }
    // Subtle tire wear tracks
    ctx.fillStyle = 'rgba(22, 25, 30, 0.20)';
    ctx.fillRect(w * 0.22, 0, w * 0.14, h);
    ctx.fillRect(w * 0.64, 0, w * 0.14, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function getRoadTexture(basalt: boolean): THREE.CanvasTexture {
  if (basalt) {
    if (!_cachedBasaltTex) _cachedBasaltTex = createRoadCanvasTexture(true);
    return _cachedBasaltTex;
  }
  if (!_cachedAsphaltTex) _cachedAsphaltTex = createRoadCanvasTexture(false);
  return _cachedAsphaltTex;
}

function prepareForMerge(geom: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function mergeBucket(geos: THREE.BufferGeometry[], mat: THREE.Material, castShadow = false): THREE.Mesh | null {
  if (geos.length === 0) return null;
  const prepared = geos.map(prepareForMerge);
  for (const g of geos) g.dispose();
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = castShadow;
  return mesh;
}

/**
 * Builds a batched, 60-FPS road-network Three.js group from georeferenced `StreetPolyline`s
 * and `RoadJunctionSpec`s (roundabouts, squares, intersections).
 *
 * Emits ~5-7 merged draw calls total:
 *  - Asphalt / basalt carriageway ribbons
 *  - Circular vertex & junction asphalt caps (zero bend gaps)
 *  - Dashed white centerlines (auto-skipped on narrow <5.5 m historic streets)
 *  - Solid white shoulder edge lines
 *  - Low lava-stone curb strips flanking carriageways
 *  - Roundabout central islands (when `islandRadius` is specified)
 */
export function buildRoadNetworkGroup(options: RoadNetworkBuildOptions): THREE.Group {
  const { name, polylines, junctions = [], isSoftwareGl = false, historicBasalt = false } = options;
  const root = new THREE.Group();
  root.name = name;

  const roadTex = getRoadTexture(historicBasalt);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: historicBasalt ? 0.86 : 0.91,
    metalness: 0.02,
  });
  const junctionMat = new THREE.MeshStandardMaterial({
    color: historicBasalt ? 0x3b3c41 : 0x32373f,
    roughness: 0.92,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x8e8a82,
    roughness: 0.86,
  });
  const laneWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6e9ef,
    roughness: 0.78,
  });
  const islandMat = new THREE.MeshStandardMaterial({
    color: 0x4b6a46,
    roughness: 0.94,
  });
  const plazaStoneMat = new THREE.MeshStandardMaterial({
    color: 0x9b968d,
    roughness: 0.86,
  });

  const roadGeos: THREE.BufferGeometry[] = [];
  const capGeos: THREE.BufferGeometry[] = [];
  const curbGeos: THREE.BufferGeometry[] = [];
  const dashGeos: THREE.BufferGeometry[] = [];
  const edgeLineGeos: THREE.BufferGeometry[] = [];
  const islandGeos: THREE.BufferGeometry[] = [];
  const plazaGeos: THREE.BufferGeometry[] = [];

  const seenCaps = new Map<string, number>();

  for (const poly of polylines) {
    if (poly.roadClass === 'pedestrian') continue;
    const pts = poly.points;
    if (pts.length < 2) continue;

    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 0.4) continue;

      const roadW = segmentWidthAt(poly, i);
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const yaw = Math.atan2(dx, dz); // local +Z points along segment
      const nx = Math.cos(yaw);
      const nz = -Math.sin(yaw);

      // 1. Carriageway ribbon (y = 0.066)
      const segGeo = new THREE.PlaneGeometry(roadW, len);
      segGeo.rotateX(-Math.PI / 2);
      const uv = segGeo.attributes.uv;
      const repV = Math.max(1, len / 18);
      for (let k = 0; k < uv.count; k++) {
        uv.setY(k, uv.getY(k) * repV);
      }
      segGeo.rotateY(yaw);
      segGeo.translate(mx, 0.066, mz);
      roadGeos.push(segGeo);

      // 2. Flanking low curb strips (y = 0.08..0.24)
      const curbLen = Math.max(0.5, len - Math.min(roadW * 0.35, 2.2));
      const curbOffset = roadW * 0.5 + 0.22;
      for (const side of [-1, 1] as const) {
        const curb = new THREE.BoxGeometry(0.44, 0.16, curbLen);
        curb.rotateY(yaw);
        curb.translate(mx + nx * side * curbOffset, 0.14, mz + nz * side * curbOffset);
        curbGeos.push(curb);
      }

      // 3. Solid white shoulder edge lines (when width >= 6.0 m)
      if (roadW >= 6.0 && len > 6.0) {
        const edgeOffset = roadW * 0.5 - 0.28;
        for (const side of [-1, 1] as const) {
          const edge = new THREE.BoxGeometry(0.12, 0.012, len - 0.6);
          edge.rotateY(yaw);
          edge.translate(mx + nx * side * edgeOffset, 0.072, mz + nz * side * edgeOffset);
          edgeLineGeos.push(edge);
        }
      }

      // 4. Dashed white centerlines (skipped on narrow <5.5 m streets)
      if (roadW >= 5.5 && len >= 9.0) {
        const dashStep = isSoftwareGl ? 14.0 : 10.5;
        const count = Math.floor(len / dashStep);
        for (let d = 0; d < count; d++) {
          const t = (d + 0.5) / count;
          const dash = new THREE.BoxGeometry(0.16, 0.012, 3.4);
          dash.rotateY(yaw);
          dash.translate(ax + dx * t, 0.072, az + dz * t);
          dashGeos.push(dash);
        }
      }

      // Record max vertex cap radius at endpoints
      const kA = `${Math.round(ax)}_${Math.round(az)}`;
      const kB = `${Math.round(bx)}_${Math.round(bz)}`;
      seenCaps.set(kA, Math.max(seenCaps.get(kA) ?? 0, roadW * 0.52));
      seenCaps.set(kB, Math.max(seenCaps.get(kB) ?? 0, roadW * 0.52));
    }
  }

  // 5. Circular asphalt vertex caps so curved bends & T-junctions have zero wedge gaps
  const capSegs = isSoftwareGl ? 10 : 14;
  for (const [key, r] of seenCaps.entries()) {
    const [xs, zs] = key.split('_');
    const vx = Number(xs);
    const vz = Number(zs);
    const cap = new THREE.CylinderGeometry(r, r, 0.06, capSegs);
    cap.translate(vx, 0.033, vz);
    capGeos.push(cap);
  }

  // 6. Roundabouts, intersections, and squares
  const jSegs = isSoftwareGl ? 16 : 24;
  for (const j of junctions) {
    if (j.kind === 'plaza') {
      const pad = new THREE.CylinderGeometry(j.radius, j.radius, 0.08, jSegs);
      pad.translate(j.x, 0.04, j.z);
      plazaGeos.push(pad);
    } else {
      const disk = new THREE.CylinderGeometry(j.radius, j.radius, 0.065, jSegs);
      disk.translate(j.x, 0.034, j.z);
      capGeos.push(disk);

      if (j.islandRadius && j.islandRadius > 0.5) {
        const curbRing = new THREE.CylinderGeometry(j.islandRadius + 0.35, j.islandRadius + 0.35, 0.22, jSegs);
        curbRing.translate(j.x, 0.11, j.z);
        curbGeos.push(curbRing);

        const island = new THREE.CylinderGeometry(j.islandRadius, j.islandRadius, 0.26, jSegs);
        island.translate(j.x, 0.13, j.z);
        islandGeos.push(island);
      }
    }
  }

  const mRoad = mergeBucket(roadGeos, roadMat);
  if (mRoad) root.add(mRoad);
  const mCaps = mergeBucket(capGeos, junctionMat);
  if (mCaps) root.add(mCaps);
  const mCurbs = mergeBucket(curbGeos, curbMat);
  if (mCurbs) root.add(mCurbs);
  const mEdges = mergeBucket(edgeLineGeos, laneWhiteMat);
  if (mEdges) root.add(mEdges);
  const mDashes = mergeBucket(dashGeos, laneWhiteMat);
  if (mDashes) root.add(mDashes);
  const mIslands = mergeBucket(islandGeos, islandMat);
  if (mIslands) root.add(mIslands);
  const mPlazas = mergeBucket(plazaGeos, plazaStoneMat);
  if (mPlazas) root.add(mPlazas);

  // TODO(details-pass): Add district-specific architectural buildings, streetlamps, trees, and props.
  return root;
}
