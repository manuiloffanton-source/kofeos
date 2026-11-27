import * as THREE from 'three';

const V2 = (x: number, y: number) => new THREE.Vector2(x, y);

/* ---------------- Cup ---------------- */
// Profile (radius, height). Outer wall goes up, inner wall goes down.
const CUP_OUTER = [
  V2(0.0, 0.035), V2(0.16, 0.03), V2(0.235, 0.0), V2(0.265, 0.0), V2(0.28, 0.03),
  V2(0.31, 0.07), V2(0.4, 0.17), V2(0.475, 0.3), V2(0.525, 0.45), V2(0.555, 0.6),
  V2(0.572, 0.74), V2(0.58, 0.84), V2(0.576, 0.874),
];
const CUP_INNER = [
  V2(0.556, 0.884), V2(0.543, 0.862), V2(0.538, 0.8), V2(0.524, 0.67), V2(0.49, 0.5),
  V2(0.43, 0.34), V2(0.33, 0.2), V2(0.18, 0.13), V2(0.0, 0.115),
];
export const CUP_SURFACE_Y = 0.8; // liquid surface (local)
export const CUP_BOTTOM_Y = 0.12;

export function innerRadiusAt(y: number) {
  const pts = [...CUP_INNER].reverse();
  for (let i = 1; i < pts.length; i++) {
    if (y <= pts[i].y) {
      const a = pts[i - 1];
      const b = pts[i];
      const k = (y - a.y) / (b.y - a.y);
      return a.x + (b.x - a.x) * k;
    }
  }
  return pts[pts.length - 1].x;
}

function smoothProfile(points: THREE.Vector2[], n: number) {
  const curve = new THREE.SplineCurve(points);
  return curve.getSpacedPoints(n);
}

export type CupProfileInfo = { rimV: number; footV: number };

export function cupGeometry(segments = 64) {
  const outer = smoothProfile(CUP_OUTER, 44);
  const inner = smoothProfile(CUP_INNER, 34);
  const pts = [...outer, ...inner];
  const geo = new THREE.LatheGeometry(pts, segments);
  const rimV = outer.length / (pts.length - 1);
  // find foot end (unglazed) ~ point where y>0.05 on outer
  let footIdx = outer.findIndex((p) => p.y > 0.05 && p.x > 0.28);
  if (footIdx < 0) footIdx = 4;
  const footV = footIdx / (pts.length - 1);
  return { geo, info: { rimV, footV } as CupProfileInfo };
}

/** Thin outer band for the "Hey, Kofeos" decal. */
export function cupDecalGeometry() {
  const band = CUP_OUTER.filter((p) => p.y > 0.28 && p.y < 0.8).map((p) => V2(p.x * 1.006, p.y));
  const pts = smoothProfile(band, 22);
  return new THREE.LatheGeometry(pts, 32, -0.85, 1.7);
}

export function handleGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.53, 0.72, 0),
    new THREE.Vector3(0.7, 0.77, 0),
    new THREE.Vector3(0.85, 0.7, 0),
    new THREE.Vector3(0.88, 0.55, 0),
    new THREE.Vector3(0.8, 0.41, 0),
    new THREE.Vector3(0.62, 0.33, 0),
    new THREE.Vector3(0.48, 0.32, 0),
  ]);
  const g = new THREE.TubeGeometry(curve, 44, 0.042, 14, false);
  g.scale(1, 1, 1.35);
  return g;
}

/* ---------------- Saucer ---------------- */
const SAUCER = [
  V2(0.0, 0.012), V2(0.3, 0.012), V2(0.315, 0.0), V2(0.345, 0.0), V2(0.37, 0.02),
  V2(0.7, 0.05), V2(0.93, 0.085), V2(1.0, 0.105), V2(1.01, 0.122), V2(0.99, 0.132),
  V2(0.9, 0.118), V2(0.64, 0.08), V2(0.44, 0.062), V2(0.37, 0.064), V2(0.33, 0.054), V2(0.0, 0.05),
];
export const SAUCER_TOP = 0.052;
export function saucerGeometry(segments = 64) {
  const pts = smoothProfile(SAUCER, 56);
  const geo = new THREE.LatheGeometry(pts, segments);
  // find rim (max radius) index
  let maxI = 0;
  pts.forEach((p, i) => {
    if (p.x > pts[maxI].x) maxI = i;
  });
  return { geo, rimV: maxI / (pts.length - 1) };
}

/* ---------------- Liquid layers (for exploded view) ---------------- */
export function puckGeometry(y0: number, y1: number) {
  const rb = innerRadiusAt(y0) - 0.004;
  const rt = innerRadiusAt(y1) - 0.004;
  const g = new THREE.CylinderGeometry(rt, rb, y1 - y0, 48, 1, false);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/* ---------------- Coffee bean ---------------- */
export function beanGeometry(seg = 48) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
  const p = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let x = v.x * 0.7;
    const y = v.y;
    let z = v.z * 0.52;
    if (z > 0) z *= 0.62;
    const s = 0.07 * Math.sin(v.y * 2.8);
    const d = x - s;
    const edge = 1 - Math.pow(Math.abs(v.y), 5);
    const groove = v.z > 0 ? Math.exp(-(d * d) / 0.009) * edge : 0;
    z -= groove * 0.17;
    x *= 1 + 0.05 * Math.sin(v.y * 3.1 + 0.5);
    p.setXYZ(i, x, y, z);
    const c = 1 - groove * 0.7;
    colors[i * 3] = c;
    colors[i * 3 + 1] = c;
    colors[i * 3 + 2] = c;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/* ---------------- Garnish ---------------- */
export function pineNutGeometry() {
  const g = new THREE.SphereGeometry(1, 24, 18);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const taper = 1 - 0.45 * Math.max(0, y);
    p.setXYZ(i, x * 0.38 * taper, y, z * 0.3 * taper);
  }
  g.computeVertexNormals();
  return g;
}

export function dropGeometry() {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = Math.PI - (i / 40) * Math.PI; // bottom -> top
    const r = Math.sin(t) * Math.pow(Math.sin(t / 2), 1.2) * 0.62;
    pts.push(V2(Math.max(r, 0.0001), Math.cos(t)));
  }
  return new THREE.LatheGeometry(pts, 48);
}

export function marshmallowGeometry() {
  const pts: THREE.Vector2[] = [];
  const r = 1, h = 0.9, b = 0.22;
  const steps = 8;
  pts.push(V2(0, -h / 2));
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * (Math.PI / 2);
    pts.push(V2(r - b + Math.cos(a) * b, -h / 2 + b + Math.sin(a) * b));
  }
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    pts.push(V2(r - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b));
  }
  pts.push(V2(0, h / 2));
  return new THREE.LatheGeometry(pts, 40);
}

export function leafGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -1);
  s.bezierCurveTo(0.55, -0.6, 0.6, 0.4, 0, 1);
  s.bezierCurveTo(-0.6, 0.4, -0.55, -0.6, 0, -1);
  const g = new THREE.ShapeGeometry(s, 24);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, -x * x * 0.5 + Math.sin(y * 1.5) * 0.08);
  }
  g.computeVertexNormals();
  return g;
}

export function cinnamonGeometry() {
  // rolled bark: open cylinder with a slit, double-layer illusion via two radii
  const g = new THREE.CylinderGeometry(1, 1, 8, 28, 1, true, 0.3, Math.PI * 2 - 0.6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.05 * Math.sin(a * 9);
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function cherryGeometry() {
  const g = new THREE.SphereGeometry(1, 40, 30);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const dent = Math.exp(-((x * x + z * z) / 0.08)) * Math.max(0, y) * 0.25;
    p.setXYZ(i, x * 1.02, y * 0.92 - dent, z);
  }
  g.computeVertexNormals();
  return g;
}

export function stemCurveGeometry(len = 1.4, bend = 0.3, radius = 0.025) {
  const c = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(bend, len * 0.55, 0),
    new THREE.Vector3(bend * 0.6, len, 0.05),
  );
  return new THREE.TubeGeometry(c, 24, radius, 8, false);
}
