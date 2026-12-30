import { BufferGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, Scene } from 'three';
import type { Garden } from '../types';
import { getSpec } from '../config/catalog';
import { getPlantParts, partColor } from '../three/plantModels';
import { computePlacements, growthScale } from './placements';
import { bake, box, mergeAll } from '../three/util';

let sceneRef: Scene | null = null;
export const setExportScene = (s: Scene) => { sceneRef = s; };

/** Export .usdz (AR Quick Look, échelle 1:1 en mètres). Regroupe la géométrie par couleur : peu de meshes, fichier léger. */
export async function exportUsdz(g: Garden): Promise<void> {
  const buckets = new Map<string, { geos: BufferGeometry[]; color: string; opacity: number }>();
  const put = (geo: BufferGeometry, color: string, opacity = 1) => {
    const k = color + '|' + opacity;
    (buckets.get(k) ?? buckets.set(k, { geos: [], color, opacity }).get(k)!).geos.push(geo);
  };

  put(box(g.terrain.width, 0.02, g.terrain.length, g.terrain.width / 2, -0.01, g.terrain.length / 2), '#8d6c4a');

  const root = sceneRef?.getObjectByName('structures');
  if (root) {
    root.updateWorldMatrix(true, true);
    root.traverseVisible((o: Object3D) => {
      const m = o as Mesh;
      if (!m.isMesh || (m as any).isInstancedMesh) return;
      const mat: any = m.material;
      if (!mat?.isMeshStandardMaterial && !mat?.isMeshLambertMaterial) return; // ignore les contours de sélection (Basic)
      const op = m.userData.glass ? 0.25 : mat.transparent ? mat.opacity : 1;
      { const gg = bake(m.geometry, m.matrixWorld); gg.deleteAttribute('color'); put(gg, '#' + mat.color.getHexString(), op); }
    });
  }

  const M = new Matrix4(), R = new Matrix4(), S = new Matrix4();
  for (const p of computePlacements({ ...g, plants: g.plants.filter((q) => q.area !== 'verger') })) {
    const sc = growthScale(p.growth);
    M.makeTranslation(p.x, p.y, p.z).multiply(R.makeRotationY(p.yaw)).multiply(S.makeScale(sc, sc, sc));
    for (const part of getPlantParts(getSpec(p.type))) { const gg = bake(part.geo, M); gg.deleteAttribute('color'); put(gg, partColor(part)); }
  }

  const group = new Group();
  for (const b of buckets.values()) {
    group.add(new Mesh(mergeAll(b.geos), new MeshStandardMaterial({ color: b.color, roughness: 0.9, metalness: 0, transparent: b.opacity < 1, opacity: b.opacity })));
  }
  const { USDZExporter } = await import('three/examples/jsm/exporters/USDZExporter.js');
  const data: Uint8Array = await new USDZExporter().parseAsync(group);
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: 'model/vnd.usdz+zip' }));
  const a = document.createElement('a');
  a.rel = 'ar'; a.href = url; a.download = 'jardin.usdz';
  const img = document.createElement('img'); img.width = 1; img.height = 1;
  img.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  a.appendChild(img); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
