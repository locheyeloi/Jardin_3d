import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, BufferGeometry, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Object3D, Shape, ShapeGeometry, Vector2 } from 'three';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useArea, useStore } from '../store';
import { box, mergeAll, noRaycast } from './util';
import { grassMap, soilMap, tiled, tuftGeometry } from './look';

const label = 'pointer-events-none select-none whitespace-nowrap rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-leaf-900 shadow-md';

export function Terrain() {
  const t = useArea();
  const showGrid = useStore((s) => s.showGrid), fine = useStore((s) => s.fineGrid), showLabels = useStore((s) => s.showLabels);
  const { width: W, length: L } = t;
  const overlay = useStore((s) => s.overlay), gz = useStore((s) => s.agro.zones.find((z) => z.id === (t.verger ? 'verger' : 'ground')));
  const base = t.verger ? '#9db878' : '#a9805c';
  const groundColor = overlay === 'eau' && gz?.water ? '#' + new Color(base).lerp(new Color('#5b86b8'), gz.water.pct * 0.8).getHexString() : base;

  const soil = useMemo(() => tiled(soilMap(), 0.7), []), grassFar = useMemo(() => tiled(grassMap(), 260), []), grassNear = useMemo(() => tiled(grassMap(), 0.9), []);
  useEffect(() => () => { soil.dispose(); grassFar.dispose(); grassNear.dispose(); }, [soil, grassFar, grassNear]);
  const gmap = t.verger ? grassNear : soil;

  const ground = useMemo(() => {
    const v = t.vertices && t.vertices.length >= 3 ? t.vertices : [[0, 0], [W, 0], [W, L], [0, L]] as Array<[number, number]>;
    const sh = new Shape(v.map(([x, z]) => new Vector2(x, -z)));
    const g = new ShapeGeometry(sh); g.rotateX(-Math.PI / 2); return g;
  }, [t.vertices, W, L]);
  useEffect(() => () => ground.dispose(), [ground]);

  const grid = useMemo(() => {
    const step = fine ? 0.1 : 0.5, minor: number[] = [], major: number[] = [], y = 0.003;
    const push = (arr: number[], x0: number, z0: number, x1: number, z1: number) => arr.push(x0, y, z0, x1, y, z1);
    const n = (len: number) => Math.floor(len / step + 1e-6);
    for (let i = 0; i <= n(W); i++) { const x = i * step; push(Math.abs(x - Math.round(x)) < 1e-6 ? major : minor, x, 0, x, L); }
    for (let i = 0; i <= n(L); i++) { const z = i * step; push(Math.abs(z - Math.round(z)) < 1e-6 ? major : minor, 0, z, W, z); }
    const mk = (a: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(a, 3)); return g; };
    return { minor: mk(minor), major: mk(major) };
  }, [W, L, fine]);
  useEffect(() => () => { grid.minor.dispose(); grid.major.dispose(); }, [grid]);

  const border = useMemo(() => mergeAll([box(W + 0.12, 0.02, 0.06, W / 2, 0.01, -0.03), box(W + 0.12, 0.02, 0.06, W / 2, 0.01, L + 0.03), box(0.06, 0.02, L, -0.03, 0.01, L / 2), box(0.06, 0.02, L, W + 0.03, 0.01, L / 2)]), [W, L]);
  useEffect(() => () => border.dispose(), [border]);

  const ticks = useMemo(() => {
    const out: Array<{ x: number; z: number; t: string }> = [];
    const stepT = (len: number) => (len > 40 ? 10 : len > 20 ? 5 : len > 12 ? 2 : 1);
    for (let x = stepT(W); x < W - 0.01; x += stepT(W)) out.push({ x, z: L + 0.35, t: String(x) });
    for (let z = stepT(L); z < L - 0.01; z += stepT(L)) out.push({ x: -0.35, z, t: String(z) });
    return out;
  }, [W, L]);

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[W / 2, -0.01, L / 2]} raycast={noRaycast}>
        <planeGeometry args={[400, 400]} /><meshStandardMaterial color="#b9cf9a" map={grassFar} roughness={1} />
      </mesh>
      <mesh geometry={ground} raycast={noRaycast} receiveShadow><meshStandardMaterial color={groundColor} map={gmap} bumpMap={gmap} bumpScale={t.verger ? 1.2 : 2.2} roughness={1} /></mesh>
      <Tufts W={W} L={L} />
      {showGrid && (
        <>
          <lineSegments geometry={grid.minor} raycast={noRaycast}><lineBasicMaterial color="#fff8e8" transparent opacity={0.2} depthWrite={false} /></lineSegments>
          <lineSegments geometry={grid.major} raycast={noRaycast}><lineBasicMaterial color="#fff8e8" transparent opacity={0.5} depthWrite={false} /></lineSegments>
        </>
      )}
      <mesh geometry={border} raycast={noRaycast}><meshBasicMaterial color="#2f5a3f" /></mesh>
      {showLabels && (
        <>
          <Html position={[W / 2, 0, -0.45]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}><div className={label}>{+W.toFixed(2)} m</div></Html>
          <Html position={[-0.75, 0, L / 2]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}><div className={label}>{+L.toFixed(2)} m</div></Html>
          {ticks.map((k) => (
            <Html key={k.t + k.x + k.z} position={[k.x, 0, k.z]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
              <div className="pointer-events-none select-none text-[10px] font-bold text-leaf-900/60">{k.t}</div>
            </Html>
          ))}
        </>
      )}
    </>
  );
}

/** Touffes d'herbe autour du terrain : casse la bordure nette entre le sol et la pelouse. */
function Tufts({ W, L }: { W: number; L: number }) {
  const ref = useRef<InstancedMesh>(null), invalidate = useThree((s) => s.invalidate);
  const geo = useMemo(() => tuftGeometry(), []);
  const n = Math.min(1400, Math.round(8 * 2 * (W + L)));
  useEffect(() => () => geo.dispose(), [geo]);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    let s = 7919; const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const d = new Object3D(), c = new Color();
    for (let i = 0, k = 0; k < n && i < n * 6; i++) {
      const x = -0.9 + r() * (W + 1.8), z = -0.9 + r() * (L + 1.8);
      if (x > -0.08 && x < W + 0.08 && z > -0.08 && z < L + 0.08) continue;            // jamais sur le terrain
      const edge = Math.min(Math.abs(x + 0.04), Math.abs(x - W - 0.04), Math.abs(z + 0.04), Math.abs(z - L - 0.04));
      if (r() > Math.exp(-edge * 2.2)) continue;                                        // plus dense près du bord
      d.position.set(x, 0, z); d.rotation.set(0, r() * 6.28, 0); d.scale.setScalar(0.7 + r() * 0.9); d.updateMatrix();
      m.setMatrixAt(k, d.matrix); m.setColorAt(k, c.setRGB(0.85 + r() * 0.3, 0.9 + r() * 0.2, 0.8 + r() * 0.25)); k++; m.count = k;
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere(); invalidate();
  }, [W, L, n, invalidate]);
  return <instancedMesh key={n} ref={ref} args={[geo, undefined, n]} frustumCulled={false} raycast={noRaycast}><meshStandardMaterial vertexColors side={DoubleSide} roughness={0.9} /></instancedMesh>;
}
