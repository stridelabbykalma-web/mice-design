// Mobiliario de banquete con aspecto real: silla Chiavari (la de bodas y eventos) con cojín de
// tela, y mantelería hasta el suelo con pliegues y textura de lino. Todo se genera aquí (sin
// descargar modelos) para que pese poco y se pueda dibujar «en grupo» cientos de veces.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// ---------- Silla Chiavari ----------
export const SEAT_H = 0.46;
const TOP_H = 0.92;

/** Varilla cilíndrica entre dos puntos. */
function rod(a: [number, number, number], b: [number, number, number], r: number, r2 = r, seg = 6) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r2, r, len, seg, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyQuaternion(q);
  const m = A.clone().add(B).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** z del montante trasero a la altura y (el respaldo va algo inclinado hacia atrás). */
const backZ = (y: number) => 0.16 + 0.07 * (y / TOP_H);

/** Estructura de la silla (patas, travesaños y respaldo de varillas), mirando hacia −z. */
export function chiavariFrame(): THREE.BufferGeometry {
  const r = 0.011;
  const parts: THREE.BufferGeometry[] = [];
  const fx = 0.165;
  const fz = -0.165;
  // Patas delanteras, algo más finas abajo
  for (const s of [-1, 1]) parts.push(rod([s * fx, 0, fz - 0.01], [s * fx, SEAT_H - 0.02, fz], 0.009, r));
  // Montantes traseros: del suelo a lo alto del respaldo
  for (const s of [-1, 1]) parts.push(rod([s * 0.16, 0, backZ(0)], [s * 0.155, TOP_H, backZ(TOP_H)], 0.009, r));
  // Bastidor del asiento
  const y = SEAT_H - 0.025;
  parts.push(rod([-fx, y, fz], [fx, y, fz], r));
  parts.push(rod([-0.16, y, backZ(y)], [0.16, y, backZ(y)], r));
  for (const s of [-1, 1]) parts.push(rod([s * fx, y, fz], [s * 0.16, y, backZ(y)], r));
  // Travesaños entre las patas
  for (const yy of [0.16, 0.2]) for (const s of [-1, 1]) parts.push(rod([s * fx, yy, fz], [s * 0.16, yy, backZ(yy)], 0.008));
  parts.push(rod([-fx, 0.14, fz], [fx, 0.14, fz], 0.008));
  parts.push(rod([-0.16, 0.14, backZ(0.14)], [0.16, 0.14, backZ(0.14)], 0.008));
  // Respaldo: travesaño alto, travesaño bajo y cinco varillas
  const y1 = SEAT_H + 0.09;
  const y2 = TOP_H - 0.03;
  parts.push(rod([-0.157, y2, backZ(y2)], [0.157, y2, backZ(y2)], 0.013));
  parts.push(rod([-0.158, y1, backZ(y1)], [0.158, y1, backZ(y1)], 0.01));
  for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) parts.push(rod([x, y1, backZ(y1)], [x, y2, backZ(y2)], 0.006, 0.006, 5));
  // Bolitas decorativas de las varillas
  for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) {
    const ym = (y1 + y2) / 2;
    parts.push(new THREE.SphereGeometry(0.011, 6, 4).translate(x, ym, backZ(ym)));
  }
  // Base del asiento bajo el cojín
  parts.push(new THREE.BoxGeometry(0.33, 0.015, 0.33).translate(0, y + 0.01, (fz + backZ(y)) / 2));
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
  g.computeVertexNormals();
  return g;
}

/** Cojín del asiento (tela). */
export function chiavariCushion(): THREE.BufferGeometry {
  const zc = (-0.165 + backZ(SEAT_H)) / 2;
  const g = new RoundedBoxGeometry(0.37, 0.05, 0.36, 3, 0.022);
  g.translate(0, SEAT_H + 0.008, zc);
  return g;
}

// ---------- Tela (lino) ----------
let fabric: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null;

/** Textura de lino tejido (color y relieve), generada una sola vez. Null fuera del navegador. */
export function fabricMaps() {
  if (fabric) return fabric;
  if (typeof document === 'undefined') return null;
  const N = 256;
  const make = (relief: boolean) => {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const img = ctx.createImageData(N, N);
    // Ruido suave repetible (las costuras de la textura no se notan)
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const slub = Array.from({ length: N }, () => rnd());
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        // Trama y urdimbre: hilos alternos de 2 px, con irregularidades del lino
        const warp = (x >> 1) % 2 === 0 ? 1 : 0;
        const weft = (y >> 1) % 2 === 0 ? 1 : 0;
        const over = warp ^ weft;
        let v = relief ? (over ? 190 : 110) + (rnd() - 0.5) * 30 : 242 + (over ? 5 : -6) + (rnd() - 0.5) * 6;
        v += (slub[y] - 0.5) * (relief ? 24 : 8) + (slub[x] - 0.5) * (relief ? 16 : 5);
        const o = (y * N + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.max(0, Math.min(255, v));
        img.data[o + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (!relief) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const map = make(false);
  const bump = make(true);
  if (!map || !bump) return null;
  fabric = { map, bump };
  return fabric;
}

/** Material de tela del color pedido. */
export function fabricMaterial(color: string, roughness = 0.92) {
  const f = fabricMaps();
  return new THREE.MeshStandardMaterial({ color, roughness, ...(f ? { map: f.map, bumpMap: f.bump, bumpScale: 0.35 } : {}) });
}

// ---------- Mantel hasta el suelo ----------
const TILE = 0.14; // metros por repetición de la textura (hilo fino)

/** Perímetro de la mesa: círculo o rectángulo de esquinas redondeadas, en puntos (x, z). */
function perimeter(shape: { round: true; r: number } | { round: false; w: number; d: number }, n = 120): { x: number; z: number }[] {
  if (shape.round) return Array.from({ length: n }, (_, i) => ({ x: Math.sin((i / n) * Math.PI * 2) * shape.r, z: Math.cos((i / n) * Math.PI * 2) * shape.r }));
  const rc = Math.min(0.06, shape.w / 4, shape.d / 4);
  const x0 = -shape.w / 2;
  const y0 = -shape.d / 2;
  const w = shape.w;
  const d = shape.d;
  const sh = new THREE.Shape();
  sh.moveTo(x0 + rc, y0);
  sh.lineTo(x0 + w - rc, y0);
  sh.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + rc);
  sh.lineTo(x0 + w, y0 + d - rc);
  sh.quadraticCurveTo(x0 + w, y0 + d, x0 + w - rc, y0 + d);
  sh.lineTo(x0 + rc, y0 + d);
  sh.quadraticCurveTo(x0, y0 + d, x0, y0 + d - rc);
  sh.lineTo(x0, y0 + rc);
  sh.quadraticCurveTo(x0, y0, x0 + rc, y0);
  return sh.getSpacedPoints(n).slice(0, -1).map((v) => ({ x: v.x, z: v.y }));
}

/**
 * Mantel: tablero cubierto y faldón hasta casi el suelo, con pliegues que se abren hacia abajo.
 * h = altura de la mesa.
 */
export function tableclothGeometry(shape: { round: true; r: number } | { round: false; w: number; d: number }, h: number): THREE.BufferGeometry {
  const over = 0.015;
  const pts = perimeter(shape.round ? { round: true, r: shape.r + over } : { round: false, w: shape.w + 2 * over, d: shape.d + 2 * over });
  const n = pts.length;
  // Longitud acumulada del perímetro (para los pliegues y la textura)
  const s: number[] = [0];
  for (let i = 1; i <= n; i++) s.push(s[i - 1] + Math.hypot(pts[i % n].x - pts[i - 1].x, pts[i % n].z - pts[i - 1].z));
  const total = s[n];
  const folds = Math.max(6, Math.round(total / 0.26));
  const rows = 14;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    // Fila 0: el borde del tablero; fila 1: el canto redondeado; después el faldón hasta el suelo
    const t = j === 0 ? 0 : j === 1 ? 0.02 : 0.02 + ((j - 1) / (rows - 1)) * 0.98;
    const y = j === 0 ? h : j === 1 ? h - 0.012 : h - 0.012 - ((j - 1) / (rows - 1)) * (h - 0.027);
    for (let i = 0; i <= n; i++) {
      const p = pts[i % n];
      const q = pts[(i + 1) % n];
      const pr = pts[(i - 1 + n) % n];
      // Normal hacia fuera (perímetro en sentido de las agujas visto desde arriba)
      let nx = q.z - pr.z;
      let nz = -(q.x - pr.x);
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      if (nx * p.x + nz * p.z < 0) {
        nx = -nx;
        nz = -nz;
      }
      const fold = Math.sin((s[i] / total) * folds * Math.PI * 2);
      const out = j === 0 ? 0 : 0.008 + 0.04 * t * t + 0.022 * Math.pow(t, 1.2) * (0.5 + 0.5 * fold);
      pos.push(p.x + nx * out, y, p.z + nz * out);
      uv.push(s[i] / TILE, (h - y) / TILE);
    }
  }
  const W = n + 1;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const a = j * W + i;
      idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
  const skirt = new THREE.BufferGeometry();
  skirt.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skirt.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  skirt.setIndex(idx);
  // Tablero: la forma del perímetro, horizontal
  const shapeTop = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)));
  const top = new THREE.ShapeGeometry(shapeTop, 1);
  top.rotateX(-Math.PI / 2);
  top.translate(0, h, 0);
  const tp = top.attributes.position;
  const tuv: number[] = [];
  for (let i = 0; i < tp.count; i++) tuv.push(tp.getX(i) / TILE, tp.getZ(i) / TILE);
  top.setAttribute('uv', new THREE.Float32BufferAttribute(tuv, 2));
  // Canto redondeado entre el tablero y el faldón
  top.deleteAttribute('normal');
  const merged = mergeGeometries([top.toNonIndexed(), skirt.toNonIndexed()])!;
  merged.computeVertexNormals();
  return merged;
}

// Geometrías compartidas (una sola copia para todas las sillas)
let chairGeo: { frame: THREE.BufferGeometry; cushion: THREE.BufferGeometry } | null = null;
export function chiavariGeometry() {
  chairGeo ??= { frame: chiavariFrame(), cushion: chiavariCushion() };
  return chairGeo;
}

/** Pone la textura de tela a un material ya creado (cuando hay navegador). */
export function withFabric<T extends THREE.MeshStandardMaterial>(m: T): T {
  const f = fabricMaps();
  if (f && !m.map) {
    m.map = f.map;
    m.bumpMap = f.bump;
    m.bumpScale = 0.35;
    m.needsUpdate = true;
  }
  return m;
}
