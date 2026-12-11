import * as THREE from 'three';

interface LoftSlice {
  y: number;
  rx: number;
  rzFront: number;
  rzBack: number;
  cx?: number;
  cz?: number;
  /** Superellipse exponent: 2.0 = smooth ellipse, >2 = subtle sculptural planes */
  power?: number;
}

/**
 * Generates a watertight, smooth-shaded anatomical BufferGeometry
 * by lofting contoured superellipse cross-sections along the Y axis.
 */
function createAnatomicalLoft(
  slices: LoftSlice[],
  radialSegments = 24
): THREE.BufferGeometry {
  const numSlices = slices.length;
  const ringStride = radialSegments + 1;

  // Bottom cap center + all rings + top cap center
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const yMin = slices[0].y;
  const yMax = slices[numSlices - 1].y;
  const ySpan = Math.max(0.0001, yMax - yMin);

  // Vertex 0: bottom pole
  const first = slices[0];
  positions.push(first.cx ?? 0, first.y, first.cz ?? 0);
  uvs.push(0.5, 0);

  // Ring vertices
  for (let i = 0; i < numSlices; i++) {
    const s = slices[i];
    const cx = s.cx ?? 0;
    const cz = s.cz ?? 0;
    const p = s.power ?? 2.0;
    const exp = 2.0 / p;
    const v = (s.y - yMin) / ySpan;

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const sx = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp);
      const sz = Math.sign(sinT) * Math.pow(Math.abs(sinT), exp);

      const rz = sinT >= 0 ? s.rzFront : s.rzBack;
      const x = cx + sx * s.rx;
      const z = cz + sz * rz;

      positions.push(x, s.y, z);
      uvs.push(u, v);
    }
  }

  // Top pole vertex
  const topPoleIndex = 1 + numSlices * ringStride;
  const last = slices[numSlices - 1];
  positions.push(last.cx ?? 0, last.y, last.cz ?? 0);
  uvs.push(0.5, 1);

  // Bottom cap triangles
  for (let j = 0; j < radialSegments; j++) {
    const a = 0;
    const b = 1 + j;
    const c = 1 + j + 1;
    indices.push(a, b, c);
  }

  // Side quads
  for (let i = 0; i < numSlices - 1; i++) {
    const rowA = 1 + i * ringStride;
    const rowB = 1 + (i + 1) * ringStride;
    for (let j = 0; j < radialSegments; j++) {
      const a = rowA + j;
      const b = rowA + j + 1;
      const c = rowB + j;
      const d = rowB + j + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Top cap triangles
  const lastRow = 1 + (numSlices - 1) * ringStride;
  for (let j = 0; j < radialSegments; j++) {
    const a = topPoleIndex;
    const b = lastRow + j + 1;
    const c = lastRow + j;
    indices.push(a, b, c);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export interface HumanGeometries {
  pelvis: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  chestPlate: THREE.BufferGeometry;
  neck: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  ear: THREE.BufferGeometry;
  deltoid: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
  handPalm: THREE.BufferGeometry;
  handFingers: THREE.BufferGeometry;
  thumb: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shin: THREE.BufferGeometry;
  patella: THREE.BufferGeometry;
  foot: THREE.BufferGeometry;
  jointSphere: THREE.BufferGeometry;
  jointRing: THREE.BufferGeometry;
}

let cachedGeometries: HumanGeometries | null = null;

/**
 * Returns memoized singleton geometries for the sculpted HumanPerson mannequin.
 * Shared across all rendered characters for optimal WebGL performance.
 */
export function getHumanGeometries(): HumanGeometries {
  if (cachedGeometries) return cachedGeometries;

  // Pelvis / Hips (local y: -0.07 to +0.135 around hip pivot y=0.94)
  const pelvis = createAnatomicalLoft([
    { y: -0.075, rx: 0.055, rzFront: 0.055, rzBack: 0.06, cz: -0.005, power: 2.0 },
    { y: -0.04, rx: 0.135, rzFront: 0.088, rzBack: 0.115, cz: -0.008, power: 2.1 },
    { y: 0.015, rx: 0.165, rzFront: 0.095, rzBack: 0.125, cz: -0.008, power: 2.2 },
    { y: 0.075, rx: 0.162, rzFront: 0.094, rzBack: 0.105, cz: -0.002, power: 2.25 },
    { y: 0.12, rx: 0.138, rzFront: 0.086, rzBack: 0.088, cz: 0.0, power: 2.15 },
    { y: 0.138, rx: 0.122, rzFront: 0.08, rzBack: 0.082, cz: 0.0, power: 2.0 },
  ], 28);

  // Upper Torso: waist -> sculpted abdomen -> athletic ribcage -> clavicles (local y: 0.0 to 0.48)
  const torso = createAnatomicalLoft([
    { y: -0.015, rx: 0.116, rzFront: 0.078, rzBack: 0.078, cz: 0.0, power: 2.0 },
    { y: 0.03, rx: 0.132, rzFront: 0.088, rzBack: 0.085, cz: 0.003, power: 2.2 },
    { y: 0.10, rx: 0.145, rzFront: 0.098, rzBack: 0.090, cz: 0.006, power: 2.3 },
    { y: 0.18, rx: 0.168, rzFront: 0.112, rzBack: 0.102, cz: 0.008, power: 2.4 },
    { y: 0.27, rx: 0.194, rzFront: 0.126, rzBack: 0.114, cz: 0.008, power: 2.45 },
    { y: 0.35, rx: 0.214, rzFront: 0.132, rzBack: 0.120, cz: 0.002, power: 2.4 },
    { y: 0.415, rx: 0.205, rzFront: 0.112, rzBack: 0.108, cz: -0.006, power: 2.25 },
    { y: 0.455, rx: 0.140, rzFront: 0.080, rzBack: 0.084, cz: -0.008, power: 2.1 },
    { y: 0.48, rx: 0.078, rzFront: 0.062, rzBack: 0.066, cz: -0.006, power: 2.0 },
  ], 30);

  // Subtle pectoral / sternum relief contour on front upper chest
  const chestPlate = createAnatomicalLoft([
    { y: 0.23, rx: 0.145, rzFront: 0.036, rzBack: 0.012, cz: 0.0, power: 2.5 },
    { y: 0.28, rx: 0.172, rzFront: 0.052, rzBack: 0.014, cz: 0.0, power: 2.6 },
    { y: 0.34, rx: 0.178, rzFront: 0.048, rzBack: 0.014, cz: 0.0, power: 2.5 },
    { y: 0.39, rx: 0.148, rzFront: 0.026, rzBack: 0.010, cz: 0.0, power: 2.3 },
  ], 24);

  // Neck (local y: -0.01 to 0.115 in head group)
  const neck = createAnatomicalLoft([
    { y: -0.015, rx: 0.068, rzFront: 0.064, rzBack: 0.068, cz: -0.004, power: 2.0 },
    { y: 0.025, rx: 0.058, rzFront: 0.056, rzBack: 0.060, cz: 0.0, power: 2.0 },
    { y: 0.075, rx: 0.054, rzFront: 0.054, rzBack: 0.058, cz: 0.003, power: 2.0 },
    { y: 0.115, rx: 0.056, rzFront: 0.058, rzBack: 0.062, cz: 0.004, power: 2.0 },
  ], 20);

  // Sculpted Anatomical Head (local y: 0.085 chin to 0.345 crown = 0.26 tall)
  const head = createAnatomicalLoft([
    { y: 0.085, rx: 0.022, rzFront: 0.035, rzBack: 0.012, cz: 0.045, power: 2.1 }, // Chin tip
    { y: 0.105, rx: 0.056, rzFront: 0.088, rzBack: 0.048, cz: 0.018, power: 2.2 }, // Jawline lower
    { y: 0.135, rx: 0.076, rzFront: 0.104, rzBack: 0.084, cz: 0.006, power: 2.25 }, // Jaw angle & mouth plane
    { y: 0.175, rx: 0.086, rzFront: 0.112, rzBack: 0.106, cz: 0.000, power: 2.2 }, // Cheekbones
    { y: 0.215, rx: 0.090, rzFront: 0.114, rzBack: 0.118, cz: -0.004, power: 2.15 }, // Brow / temples
    { y: 0.255, rx: 0.092, rzFront: 0.108, rzBack: 0.122, cz: -0.008, power: 2.05 }, // Forehead / parietal
    { y: 0.295, rx: 0.084, rzFront: 0.092, rzBack: 0.112, cz: -0.010, power: 2.0 }, // Upper cranium
    { y: 0.328, rx: 0.060, rzFront: 0.066, rzBack: 0.082, cz: -0.010, power: 2.0 }, // Crown taper
    { y: 0.345, rx: 0.026, rzFront: 0.030, rzBack: 0.036, cz: -0.010, power: 2.0 }, // Crown apex
  ], 28);

  // Subtle sculpted ear silhouette
  const ear = new THREE.SphereGeometry(0.022, 12, 12);
  ear.scale(0.45, 1.35, 0.75);

  // Sculpted Deltoid shoulder cap
  const deltoid = createAnatomicalLoft([
    { y: -0.11, rx: 0.046, rzFront: 0.046, rzBack: 0.048, power: 2.0 },
    { y: -0.05, rx: 0.058, rzFront: 0.056, rzBack: 0.058, power: 2.15 },
    { y: 0.0, rx: 0.060, rzFront: 0.056, rzBack: 0.058, power: 2.15 },
    { y: 0.042, rx: 0.048, rzFront: 0.045, rzBack: 0.046, power: 2.0 },
    { y: 0.062, rx: 0.022, rzFront: 0.022, rzBack: 0.022, power: 2.0 },
  ], 20);

  // Upper Arm (shoulder pivot y=0 down to elbow y=-0.32)
  const upperArm = createAnatomicalLoft([
    { y: -0.305, rx: 0.037, rzFront: 0.038, rzBack: 0.038, cz: 0.0, power: 2.0 },
    { y: -0.24, rx: 0.044, rzFront: 0.048, rzBack: 0.046, cz: 0.002, power: 2.1 },
    { y: -0.15, rx: 0.049, rzFront: 0.054, rzBack: 0.052, cz: 0.003, power: 2.15 }, // Bicep / Tricep peak
    { y: -0.06, rx: 0.052, rzFront: 0.054, rzBack: 0.054, cz: 0.0, power: 2.1 },
    { y: -0.01, rx: 0.044, rzFront: 0.044, rzBack: 0.044, cz: 0.0, power: 2.0 },
  ], 20);

  // Forearm (elbow pivot y=0 down to wrist y=-0.275)
  const forearm = createAnatomicalLoft([
    { y: -0.272, rx: 0.028, rzFront: 0.024, rzBack: 0.024, cz: 0.002, power: 2.1 }, // Tapered wrist
    { y: -0.21, rx: 0.033, rzFront: 0.030, rzBack: 0.030, cz: 0.002, power: 2.1 },
    { y: -0.12, rx: 0.042, rzFront: 0.042, rzBack: 0.040, cz: 0.003, power: 2.15 }, // Forearm muscle belly
    { y: -0.05, rx: 0.044, rzFront: 0.044, rzBack: 0.044, cz: 0.002, power: 2.1 },
    { y: -0.01, rx: 0.036, rzFront: 0.036, rzBack: 0.036, cz: 0.0, power: 2.0 },
  ], 20);

  // Sculpted Mannequin Hand: Palm + Curved Fingers + Thumb
  const handPalm = createAnatomicalLoft([
    { y: -0.088, rx: 0.019, rzFront: 0.042, rzBack: 0.040, cz: 0.002, power: 2.4 },
    { y: -0.05, rx: 0.020, rzFront: 0.043, rzBack: 0.040, cz: 0.002, power: 2.4 },
    { y: -0.015, rx: 0.022, rzFront: 0.033, rzBack: 0.031, cz: 0.001, power: 2.2 },
    { y: 0.0, rx: 0.020, rzFront: 0.024, rzBack: 0.024, cz: 0.0, power: 2.0 },
  ], 16);

  const handFingers = createAnatomicalLoft([
    { y: -0.082, rx: 0.008, rzFront: 0.024, rzBack: 0.022, cz: 0.002, power: 2.2 },
    { y: -0.048, rx: 0.013, rzFront: 0.036, rzBack: 0.034, cz: 0.002, power: 2.3 },
    { y: -0.012, rx: 0.016, rzFront: 0.040, rzBack: 0.038, cz: 0.002, power: 2.35 },
    { y: 0.0, rx: 0.017, rzFront: 0.040, rzBack: 0.038, cz: 0.002, power: 2.3 },
  ], 16);

  const thumb = createAnatomicalLoft([
    { y: -0.062, rx: 0.009, rzFront: 0.009, rzBack: 0.009, power: 2.0 },
    { y: -0.032, rx: 0.012, rzFront: 0.013, rzBack: 0.012, power: 2.0 },
    { y: 0.0, rx: 0.014, rzFront: 0.016, rzBack: 0.014, power: 2.0 },
  ], 12);

  // Thigh (hip pivot y=0 down to knee y=-0.44)
  const thigh = createAnatomicalLoft([
    { y: -0.425, rx: 0.056, rzFront: 0.058, rzBack: 0.056, cz: 0.002, power: 2.1 }, // Just above knee
    { y: -0.34, rx: 0.066, rzFront: 0.072, rzBack: 0.068, cz: 0.004, power: 2.15 },
    { y: -0.22, rx: 0.080, rzFront: 0.090, rzBack: 0.086, cz: 0.005, power: 2.2 }, // Mid-thigh quad sweep
    { y: -0.10, rx: 0.092, rzFront: 0.098, rzBack: 0.100, cz: 0.001, power: 2.15 }, // Upper thigh
    { y: -0.02, rx: 0.084, rzFront: 0.086, rzBack: 0.092, cz: -0.004, power: 2.0 },
    { y: 0.02, rx: 0.062, rzFront: 0.064, rzBack: 0.068, cz: -0.004, power: 2.0 },
  ], 24);

  // Shin / Calf (knee pivot y=0 down to ankle y=-0.43)
  const shin = createAnatomicalLoft([
    { y: -0.425, rx: 0.037, rzFront: 0.042, rzBack: 0.042, cz: -0.002, power: 2.0 }, // Ankle
    { y: -0.34, rx: 0.043, rzFront: 0.048, rzBack: 0.052, cz: -0.004, power: 2.1 }, // Achilles taper
    { y: -0.22, rx: 0.058, rzFront: 0.056, rzBack: 0.078, cz: -0.008, power: 2.15 }, // Calf belly
    { y: -0.13, rx: 0.064, rzFront: 0.060, rzBack: 0.082, cz: -0.007, power: 2.15 }, // Upper gastrocnemius
    { y: -0.04, rx: 0.056, rzFront: 0.060, rzBack: 0.058, cz: 0.002, power: 2.1 }, // Below knee
    { y: 0.0, rx: 0.050, rzFront: 0.052, rzBack: 0.050, cz: 0.002, power: 2.0 },
  ], 24);

  // Subtle kneecap (patella)
  const patella = new THREE.SphereGeometry(0.036, 14, 14);
  patella.scale(0.9, 1.05, 0.55);

  // Sculpted Foot (in lower-leg local coords: ankle at y=-0.43, sole flat at y=-0.50 -> world y=0.00)
  const foot = createAnatomicalLoft([
    { y: -0.50, rx: 0.046, rzFront: 0.165, rzBack: 0.062, cz: 0.022, power: 2.4 }, // Sole flush at y=0
    { y: -0.482, rx: 0.050, rzFront: 0.172, rzBack: 0.068, cz: 0.022, power: 2.35 }, // Foot perimeter
    { y: -0.462, rx: 0.046, rzFront: 0.145, rzBack: 0.064, cz: 0.015, power: 2.25 }, // Instep slope
    { y: -0.442, rx: 0.040, rzFront: 0.088, rzBack: 0.056, cz: 0.004, power: 2.1 }, // Upper instep
    { y: -0.422, rx: 0.036, rzFront: 0.044, rzBack: 0.044, cz: -0.002, power: 2.0 }, // Ankle collar
  ], 22);

  // Shared unit sphere & joint collar ring
  const jointSphere = new THREE.SphereGeometry(1, 18, 16);
  const jointRing = new THREE.TorusGeometry(1, 0.14, 10, 24);
  jointRing.rotateX(Math.PI / 2);

  cachedGeometries = {
    pelvis,
    torso,
    chestPlate,
    neck,
    head,
    ear,
    deltoid,
    upperArm,
    forearm,
    handPalm,
    handFingers,
    thumb,
    thigh,
    shin,
    patella,
    foot,
    jointSphere,
    jointRing,
  };

  return cachedGeometries;
}
