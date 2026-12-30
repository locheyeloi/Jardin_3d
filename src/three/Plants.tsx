import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { CropIcon } from '../ui/CropIcon';
import { BufferGeometry, CircleGeometry, Color, InstancedMesh, Matrix4, Mesh, Object3D, RingGeometry } from 'three';
import { Html, useGLTF } from '@react-three/drei';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useStore } from '../store';
import { getSpec } from '../config/catalog';
import { computePlacements, growthScale, type Placement } from '../lib/placements';
import type { PlantSpec } from '../types';
import { getPlantGeometry } from './plantModels';
import { bake, mergeAll, noRaycast, withColor } from './util';
import { startDrag } from './drag';
import { inView } from '../lib/geometry';
import { makePlantMaterial } from './look';

const material = makePlantMaterial();
/** Hasard stable par plant (même plant = même variation) : taille, inclinaison et teinte légèrement différentes. */
function hash01(id: string, k: number) { let h = 2166136261 ^ k; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return ((h >>> 0) % 10007) / 10007; }
const tint = new Color();
const dummy = new Object3D();
const cap = (n: number) => Math.max(8, 1 << Math.ceil(Math.log2(n + 1)));

export function usePlacements(): Placement[] {
  const garden = useStore((s) => s.garden), growth = useStore((s) => s.agro.growth), view = useStore((s) => s.view);
  return useMemo(() => computePlacements({ ...garden, plants: garden.plants.filter((p) => inView(p, view)) }, growth), [garden, growth, view]);
}

function InstancedLayer({ geo, items, scale = 1 }: { geo: BufferGeometry; items: Placement[]; scale?: number }) {
  const ref = useRef<InstancedMesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const capacity = cap(items.length);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    items.forEach((p, i) => {
      const j = hash01(p.id, 1), k = hash01(p.id, 2), l = hash01(p.id, 3), g = growthScale(p.growth) * scale * (0.92 + j * 0.16);
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set((k - 0.5) * 0.07, p.yaw, (l - 0.5) * 0.07); dummy.scale.set(g * (0.95 + l * 0.1), g, g * (0.95 + k * 0.1));
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, tint.setRGB(0.86 + hash01(p.id, 4) * 0.28, 0.9 + hash01(p.id, 5) * 0.2, 0.86 + hash01(p.id, 6) * 0.26));
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.count = items.length; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); invalidate();
  }, [items, capacity, scale, invalidate]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    const st = useStore.getState();
    if (st.tool !== 'select' || e.instanceId === undefined) return;
    e.stopPropagation();
    const p = items[e.instanceId]; if (!p) return;
    if (st.multi) st.toggleMulti(p.id); else st.select({ kind: 'plant', id: p.id });
  };
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    const st = useStore.getState();
    if (st.tool !== 'select' || st.multi || e.instanceId === undefined || e.nativeEvent.button > 0) return;
    const p = items[e.instanceId];
    if (p && st.selection?.kind === 'plant' && st.selection.id === p.id) { e.stopPropagation(); startDrag(e, 'plant', p.id, p.x, p.z, p.y); }
  };
  return <instancedMesh key={capacity} ref={ref} args={[geo, material, capacity]} frustumCulled={false} castShadow receiveShadow onClick={onClick} onPointerDown={onDown} />;
}

/** Remplacement par un modèle .glb : géométries fusionnées, couleur du matériau cuite en couleur de sommet. */
function GlbSpecies({ spec, items }: { spec: PlantSpec; items: Placement[] }) {
  const gltf = useGLTF(spec.glb!, false);
  const geo = useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const list: BufferGeometry[] = [];
    gltf.scene.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh) return;
      const col = (m.material as any)?.color as Color | undefined;
      list.push(withColor(bake(m.geometry, new Matrix4().copy(m.matrixWorld)), '#' + (col ? col.getHexString() : 'cccccc')));
    });
    return mergeAll(list);
  }, [gltf]);
  return <InstancedLayer geo={geo} items={items} scale={spec.glbScale ?? 1} />;
}

export function PlantsLayer() {
  const placements = usePlacements();
  const byType = useMemo(() => { const m = new Map<string, Placement[]>(); placements.forEach((p) => (m.get(p.type) ?? m.set(p.type, []).get(p.type)!).push(p)); return [...m.entries()]; }, [placements]);
  return (
    <>
      {byType.map(([type, items]) => {
        const spec = getSpec(type);
        return spec.glb
          ? <Suspense key={type} fallback={null}><GlbSpecies spec={spec} items={items} /></Suspense>
          : <InstancedLayer key={type} geo={getPlantGeometry(spec)} items={items} />;
      })}
      <Discs placements={placements} />
      <SelectedPlant placements={placements} />
      <MultiRings placements={placements} />
    </>
  );
}

const discGeo = new CircleGeometry(1, 28).rotateX(-Math.PI / 2);
const discMat = { transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false } as const;
function Discs({ placements }: { placements: Placement[] }) {
  const show = useStore((s) => s.showDiscs);
  const ref = useRef<InstancedMesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const capacity = cap(placements.length);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    const c = new Color(), mat = new Matrix4();
    placements.forEach((p, i) => {
      mat.makeScale(p.r, 1, p.r).setPosition(p.x, p.y + 0.012, p.z); m.setMatrixAt(i, mat);
      m.setColorAt(i, c.set(p.crowded ? '#ff2d2d' : getSpec(p.type).color));
    });
    m.count = placements.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; invalidate();
  }, [placements, capacity, show, invalidate]);
  if (!show) return null;
  return (
    <instancedMesh key={capacity} ref={ref} args={[discGeo, undefined, capacity]} frustumCulled={false} raycast={noRaycast} renderOrder={2}>
      <meshBasicMaterial {...discMat} />
    </instancedMesh>
  );
}

function SelectedPlant({ placements }: { placements: Placement[] }) {
  const sel = useStore((s) => s.selection), showLabels = useStore((s) => s.showLabels);
  const p = sel?.kind === 'plant' ? placements.find((x) => x.id === sel.id) : undefined;
  const ringGeo = useMemo(() => new RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), []);
  if (!p) return null;
  const spec = getSpec(p.type), r = Math.max(0.1, p.r);
  return (
    <group position={[p.x, p.y + 0.02, p.z]}>
      <mesh geometry={ringGeo} scale={[r, 1, r]} raycast={noRaycast} renderOrder={3}><meshBasicMaterial color="#e3b04b" side={2} depthTest={false} transparent opacity={0.95} /></mesh>
      {showLabels && (
        <Html position={[0, spec.heightM * growthScale(p.growth) + 0.15, 0]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold text-white"><CropIcon id={spec.id} /> {spec.name} · {Math.round(p.growth * 100)}%</div>
        </Html>
      )}
    </group>
  );
}

const multiGeo = new RingGeometry(0.6, 1, 24).rotateX(-Math.PI / 2);
function MultiRings({ placements }: { placements: Placement[] }) {
  const sel = useStore((s) => s.multiSel), multi = useStore((s) => s.multi);
  const ref = useRef<InstancedMesh>(null);
  const invalidate = useThree((s) => s.invalidate);
  const list = useMemo(() => { const k = new Set(sel); return placements.filter((p) => k.has(p.id)); }, [sel, placements]);
  const capacity = cap(list.length);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    const mat = new Matrix4(); const c = new Color('#c8553d');
    list.forEach((p, i) => { const r = Math.max(0.16, p.r); mat.makeScale(r, 1, r).setPosition(p.x, p.y + 0.03, p.z); m.setMatrixAt(i, mat); m.setColorAt(i, c); });
    m.count = list.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; invalidate();
  }, [list, capacity, invalidate]);
  if (!multi || !list.length) return null;
  return (<instancedMesh key={capacity} ref={ref} args={[multiGeo, undefined, capacity]} frustumCulled={false} raycast={noRaycast} renderOrder={5}><meshBasicMaterial side={2} depthTest={false} transparent opacity={0.95} toneMapped={false} /></instancedMesh>);
}
