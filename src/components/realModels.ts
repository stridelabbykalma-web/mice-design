// Modelos 3D reales de serie (Poly Haven y Khronos, CC0), optimizados en public/models:
//  · silla-banquete.glb: «Dining Chair 02» de Poly Haven (James Ray Cock, CC0), 8.000 triángulos.
//  · centro-flores.glb: «Glass Vase Flowers» de Khronos (Eric Chadwick y Rico Cilliers, CC0).
// Se cargan una sola vez; mientras tanto se dibujan las piezas generadas (realism.ts).

import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface ModelPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

const cache = new Map<string, Promise<THREE.Group>>();
function load(file: string): Promise<THREE.Group> {
  let p = cache.get(file);
  if (!p) {
    p = new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync(`${import.meta.env.BASE_URL}models/${file}`)
      .then((g) => g.scene);
    cache.set(file, p);
  }
  return p;
}

/** Piezas (geometría con su posición ya aplicada y material) de un modelo, filtrando por nombre de nodo. */
function parts(root: THREE.Object3D, keep?: (name: string) => boolean): ModelPart[] {
  root.updateMatrixWorld(true);
  const out: ModelPart[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (keep && !keep(m.name) && !keep(m.parent?.name ?? ''))) return;
    out.push({ geometry: m.geometry.clone().applyMatrix4(m.matrixWorld), material: m.material as THREE.Material });
  });
  return out;
}

let chair: ModelPart[] | null = null;
let chairLoading: Promise<ModelPart[] | null> | null = null;

/**
 * Silla de banquete real: centrada en el asiento, apoyada en el suelo y con el respaldo hacia
 * +z (la misma orientación que las sillas generadas).
 */
function loadChair(): Promise<ModelPart[] | null> {
  chairLoading ??= load('silla-banquete.glb')
    .then((scene) => {
      const ps = parts(scene);
      const box = new THREE.Box3();
      ps.forEach((p) => {
        p.geometry.computeBoundingBox();
        box.union(p.geometry.boundingBox!);
      });
      // ¿Hacia dónde está el respaldo? Los puntos altos del modelo
      let sz = 0;
      let n = 0;
      for (const p of ps) {
        const pos = p.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 7)
          if (pos.getY(i) > box.min.y + (box.max.y - box.min.y) * 0.75) {
            sz += pos.getZ(i);
            n++;
          }
      }
      const backAtNegZ = n > 0 && sz / n < (box.min.z + box.max.z) / 2;
      const cx = (box.min.x + box.max.x) / 2;
      const cz = (box.min.z + box.max.z) / 2;
      const m = new THREE.Matrix4().makeTranslation(-cx, -box.min.y, -cz);
      if (backAtNegZ) m.premultiply(new THREE.Matrix4().makeRotationY(Math.PI));
      ps.forEach((p) => {
        p.geometry.applyMatrix4(m);
        p.geometry.computeBoundingSphere();
      });
      chair = ps;
      return ps;
    })
    .catch((e) => {
      console.warn('Silla real', e);
      return null;
    });
  return chairLoading;
}

/** La silla real, o null mientras se carga (o si no se puede cargar). */
export function useRealChair(): ModelPart[] | null {
  const [c, setC] = useState<ModelPart[] | null>(chair);
  useEffect(() => {
    if (chair) return;
    let alive = true;
    loadChair().then((r) => alive && setC(r));
    return () => {
      alive = false;
    };
  }, []);
  return c;
}

let flowers: THREE.Object3D | null = null;
let flowersLoading: Promise<THREE.Object3D | null> | null = null;

/** Centro de flores real: el jarrón de cristal con su ramo, apoyado en el origen. */
export function useRealFlowers(): THREE.Object3D | null {
  const [f, setF] = useState<THREE.Object3D | null>(flowers);
  useEffect(() => {
    if (flowers) return;
    let alive = true;
    flowersLoading ??= load('centro-flores.glb')
      .then((scene) => {
        // El archivo trae dos jarrones de muestra: se usa el primero (cristal ligero) con sus flores
        const g = new THREE.Group();
        for (const p of parts(scene, (name) => name === 'GlassAlpha' || name === 'Flowers1')) g.add(new THREE.Mesh(p.geometry, p.material));
        const box = new THREE.Box3().setFromObject(g);
        g.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        const holder = new THREE.Group();
        holder.add(g);
        flowers = holder;
        return holder;
      })
      .catch(() => null);
    flowersLoading.then((r) => alive && setF(r));
    return () => {
      alive = false;
    };
  }, []);
  return f;
}
