import { useEffect, useMemo } from 'react';
import { BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Mesh, Shape, ShapeGeometry, SphereGeometry, TubeGeometry, Vector3, ExtrudeGeometry, Matrix4 } from 'three';
import type { CoverMode, Structure } from '../types';
import { box, bake, boxUV, mergeAll, noRaycast } from './util';
import { soilMap, strawMap, tiled, woodMap } from './look';

interface MP { s: Structure; cover: CoverMode; pickable: boolean; tint?: string; mulch?: string }

const WOOD = '#c99a68', SOIL = '#6e4e3b', METAL = '#2f5a3f', FRAME = '#3f6e50';
const useDispose = (g: BufferGeometry) => useEffect(() => () => g.dispose(), [g]);
const rc = (pickable: boolean) => (pickable ? Mesh.prototype.raycast : noRaycast);
const opacity = (cover: CoverMode, base: number) => (cover === 'xray' ? 0.08 : base);
const floorData = { floor: true };

/** Matériau du sol cultivé : terre texturée, paillage organique (paille) ou bâche plastique noire. */
function SoilMat({ w, l, tint, mulch }: { w: number; l: number; tint?: string; mulch?: string }) {
  const soil = useMemo(() => tiled(soilMap(), Math.max(1, w / 0.9), Math.max(1, l / 0.9)), [w, l]);
  const straw = useMemo(() => tiled(strawMap(), Math.max(1, w / 0.7), Math.max(1, l / 0.7)), [w, l]);
  useEffect(() => () => { soil.dispose(); straw.dispose(); }, [soil, straw]);
  if (mulch === 'plastique') return <meshStandardMaterial color={tint ?? '#23292e'} roughness={0.32} metalness={0.05} />;
  if (mulch === 'organique') return <meshStandardMaterial color={tint ?? '#c0904f'} map={straw} bumpMap={straw} bumpScale={2} roughness={1} />;
  return <meshStandardMaterial color={tint ?? '#7d5a43'} map={soil} bumpMap={soil} bumpScale={2.4} roughness={1} />;
}
/** Bois texturé (fil, nœuds) : les UV sont recalculés par projection en mètres. */
function WoodMat({ color }: { color: string }) {
  const t = useMemo(() => woodMap().clone(), []);
  useEffect(() => { t.needsUpdate = true; return () => t.dispose(); }, [t]);
  return <meshStandardMaterial color={color} map={t} bumpMap={t} bumpScale={1.6} roughness={0.82} />;
}
const Metal = ({ color }: { color: string }) => <meshStandardMaterial color={color} roughness={0.42} metalness={0.65} />;

function Floor({ w, l, y, tint, mulch }: { w: number; l: number; y: number; tint?: string; mulch?: string }) {
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={floorData} receiveShadow>
      <planeGeometry args={[w, l]} />
      <SoilMat w={w} l={l} tint={tint} mulch={mulch} />
    </mesh>
  );
}

// ---------------------------------------------------------------- Serre tunnel
function tunnelSkin(w: number, l: number, h: number, N = 28): BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (Math.PI * i) / N, x = Math.cos(a) * (w / 2), y = Math.sin(a) * h;
    pos.push(x, y, -l / 2, x, y, l / 2);
  }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function TunnelModel({ s, cover, pickable, tint, mulch }: MP) {
  const { width: w, length: l, height: h, open } = s;
  const hoops = useMemo(() => {
    const n = Math.max(2, Math.round(l / 1) + 1), N = 24;
    const pts = Array.from({ length: N + 1 }, (_, i) => new Vector3(Math.cos((Math.PI * i) / N) * (w / 2), Math.sin((Math.PI * i) / N) * h, 0));
    const tube = new TubeGeometry(new CatmullRomCurve3(pts), 24, 0.018, 6, false);
    const list = Array.from({ length: n }, (_, k) => bake(tube, new Matrix4().makeTranslation(0, 0, -l / 2 + (k * l) / (n - 1))));
    tube.dispose();
    return mergeAll([...list, box(0.03, 0.03, l, 0, h, 0), box(0.045, 0.045, l, -w / 2, 0.022, 0), box(0.045, 0.045, l, w / 2, 0.022, 0)]);
  }, [w, l, h]);
  const buttons = useMemo(() => {
    const sph = new SphereGeometry(0.025, 6, 4), list: BufferGeometry[] = [];
    for (const zs of [-1, 1]) for (let k = 1; k <= 5; k++) {
      const a = (Math.PI * k) / 6;
      list.push(bake(sph, new Matrix4().makeTranslation(Math.cos(a) * (w / 2) * 1.01, Math.sin(a) * h * 1.01, (zs * l) / 2)));
    }
    sph.dispose();
    return mergeAll(list);
  }, [w, l, h]);
  const skin = useMemo(() => tunnelSkin(w, l, h), [w, l, h]);
  const endShape = useMemo(() => { const sh = new Shape(); sh.moveTo(w / 2, 0); sh.absellipse(0, 0, w / 2, h, 0, Math.PI, false); sh.lineTo(w / 2, 0); return new ShapeGeometry(sh, 24); }, [w, h]);
  useDispose(hoops); useDispose(buttons); useDispose(skin); useDispose(endShape);
  const op = opacity(cover, 0.38), r = rc(pickable);
  return (
    <>
      <Floor w={w} l={l} y={0.004} tint={tint} mulch={mulch} />
      <mesh geometry={hoops} castShadow><Metal color={METAL} /></mesh>
      <mesh geometry={buttons}><Metal color="#233a2f" /></mesh>
      {cover !== 'hidden' && (
        <>
          <mesh geometry={skin} raycast={r} userData={{ glass: true }}><meshStandardMaterial color="#eaf3ec" roughness={0.22} metalness={0} envMapIntensity={1.6} transparent opacity={op} side={DoubleSide} depthWrite={false} /></mesh>
          {!open && [-1, 1].map((zs) => (
            <mesh key={zs} geometry={endShape} position={[0, 0, (zs * l) / 2]} raycast={r} userData={{ glass: true }}><meshStandardMaterial color="#eaf3ec" roughness={0.22} metalness={0} envMapIntensity={1.6} transparent opacity={op} side={DoubleSide} depthWrite={false} /></mesh>
          ))}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Serre verre / polycarbonate
export function GlassHouseModel({ s, cover, pickable, tint, mulch }: MP) {
  const { width: w, length: l, height: h, open } = s;
  const eave = Math.min(Math.max(0.6, Math.min(h * 0.68, h - 0.35)), h - 0.15);
  const rise = h - eave, slope = Math.hypot(w / 2, rise), ang = Math.atan2(rise, w / 2);
  const frame = useMemo(() => {
    const m = Math.max(1, Math.round(l / 1.2)), g: BufferGeometry[] = [];
    for (let k = 0; k <= m; k++) {
      const z = -l / 2 + (k * l) / m;
      for (const sx of [-1, 1]) {
        g.push(box(0.05, eave, 0.05, (sx * w) / 2, eave / 2, z));
        g.push(box(slope, 0.04, 0.04, (sx * w) / 4, (eave + h) / 2, z, 0, 0, -sx * ang));
      }
      g.push(box(w, 0.035, 0.035, 0, eave, z));
    }
    for (const sx of [-1, 1]) { g.push(box(0.05, 0.05, l, (sx * w) / 2, eave, 0)); g.push(box(0.06, 0.06, l, (sx * w) / 2, 0.03, 0)); }
    g.push(box(0.05, 0.05, l, 0, h, 0));
    const dw = Math.min(0.9, w * 0.5), dh = Math.min(1.9, eave - 0.1), zf = l / 2 + 0.01;
    g.push(box(0.04, dh, 0.04, -dw / 2, dh / 2, zf), box(0.04, dh, 0.04, dw / 2, dh / 2, zf), box(dw, 0.04, 0.04, 0, dh, zf));
    return mergeAll(g);
  }, [w, l, h, eave, slope, ang]);
  const gable = useMemo(() => { const sh = new Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, eave); sh.lineTo(0, h); sh.lineTo(-w / 2, eave); return new ShapeGeometry(sh); }, [w, eave, h]);
  useDispose(frame); useDispose(gable);
  const op = opacity(cover, 0.25), r = rc(pickable);
  const glass = <meshStandardMaterial color="#dcebe3" roughness={0.06} metalness={0.1} envMapIntensity={2} transparent opacity={op} side={DoubleSide} depthWrite={false} />;
  return (
    <>
      <Floor w={w} l={l} y={0.004} tint={tint} mulch={mulch} />
      <mesh geometry={frame} castShadow><Metal color={FRAME} /></mesh>
      {cover !== 'hidden' && (
        <>
          {[-1, 1].map((sx) => (
            <mesh key={'w' + sx} position={[(sx * w) / 2, eave / 2, 0]} rotation={[0, Math.PI / 2, 0]} raycast={r} userData={{ glass: true }}><planeGeometry args={[l, eave]} />{glass}</mesh>
          ))}
          {[-1, 1].map((zs) => (
            <mesh key={'g' + zs} geometry={gable} position={[0, 0, (zs * l) / 2]} raycast={r} userData={{ glass: true }}>{glass}</mesh>
          ))}
          <group position={[0, h, 0]}>
            <group rotation={[0, 0, ang]}>
              <mesh position={[-slope / 2, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={r} userData={{ glass: true }}><planeGeometry args={[slope, l]} />{glass}</mesh>
            </group>
            <group rotation={[0, 0, open ? 0.45 : 0]}>
              <group rotation={[0, 0, -ang]}>
                <mesh position={[slope / 2, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={r} userData={{ glass: true }}><planeGeometry args={[slope, l]} />{glass}</mesh>
              </group>
            </group>
          </group>
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Couche / châssis
export function ColdFrameModel({ s, cover, pickable, tint, mulch }: MP) {
  const { width: w, length: l, height: Hb, open } = s;
  const Hf = Math.max(0.1, Hb * 0.55), t = 0.03, drop = Hb - Hf, lidLen = Math.hypot(l, drop), a = Math.atan2(drop, l);
  const wood = useMemo(() => {
    const side = new Shape(); side.moveTo(-l / 2, 0); side.lineTo(l / 2, 0); side.lineTo(l / 2, Hf); side.lineTo(-l / 2, Hb);
    const ex = new ExtrudeGeometry(side, { depth: t, bevelEnabled: false });
    const rot = new Matrix4().makeRotationY(-Math.PI / 2);
    const right = bake(ex, new Matrix4().makeTranslation(w / 2, 0, 0).multiply(rot));
    const left = bake(ex, new Matrix4().makeTranslation(-w / 2 + t, 0, 0).multiply(rot));
    ex.dispose();
    return boxUV(mergeAll([right, left, box(w, Hb, t, 0, Hb / 2, -l / 2 + t / 2), box(w, Hf, t, 0, Hf / 2, l / 2 - t / 2)]));
  }, [w, l, Hb, Hf]);
  const lidFrame = useMemo(() => mergeAll([
    box(0.04, 0.035, lidLen, -w / 2 + 0.02, 0.02, lidLen / 2), box(0.04, 0.035, lidLen, w / 2 - 0.02, 0.02, lidLen / 2),
    box(w, 0.035, 0.04, 0, 0.02, 0.02), box(w, 0.035, 0.04, 0, 0.02, lidLen - 0.02), box(0.03, 0.03, lidLen, 0, 0.02, lidLen / 2),
  ].map((g) => g)), [w, lidLen]);
  useDispose(wood); useDispose(lidFrame);
  const op = opacity(cover, 0.3), r = rc(pickable);
  return (
    <>
      <Floor w={w - 2 * t} l={l - 2 * t} y={0.06} tint={tint} mulch={mulch} />
      <mesh geometry={wood} castShadow receiveShadow><WoodMat color={WOOD} /></mesh>
      <group position={[0, Hb + 0.005, -l / 2]} rotation={[a - (open ? 0.6 : 0), 0, 0]}>
        <mesh geometry={lidFrame} castShadow><WoodMat color="#e3c26a" /></mesh>
        {cover !== 'hidden' && (
          <mesh position={[0, 0.02, lidLen / 2]} rotation={[-Math.PI / 2, 0, 0]} raycast={r} userData={{ glass: true }}>
            <planeGeometry args={[w - 0.06, lidLen - 0.06]} />
            <meshStandardMaterial color="#dcebe3" roughness={0.08} metalness={0.1} envMapIntensity={2} transparent opacity={op} side={DoubleSide} depthWrite={false} />
          </mesh>
        )}
      </group>
    </>
  );
}

// ---------------------------------------------------------------- Planche / carré potager
export function BedModel({ s, tint, mulch }: MP) {
  const { width: w, length: l, height: h } = s, t = 0.04;
  const wood = useMemo(() => boxUV(mergeAll([
    box(t, h, l, -w / 2 + t / 2, h / 2, 0), box(t, h, l, w / 2 - t / 2, h / 2, 0),
    box(w - 2 * t, h, t, 0, h / 2, -l / 2 + t / 2), box(w - 2 * t, h, t, 0, h / 2, l / 2 - t / 2),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => box(0.07, h + 0.04, 0.07, (sx * (w - 0.07)) / 2, (h + 0.04) / 2, (sz * (l - 0.07)) / 2)),
  ])), [w, l, h]);
  useDispose(wood);
  return (
    <>
      <mesh geometry={wood} castShadow receiveShadow><WoodMat color="#c18b5a" /></mesh>
      <mesh position={[0, (h - 0.03) / 2, 0]} userData={floorData} receiveShadow>
        <boxGeometry args={[w - 2 * t, h - 0.03, l - 2 * t]} />
        <SoilMat w={w - 2 * t} l={l - 2 * t} tint={tint} mulch={mulch} />
      </mesh>
    </>
  );
}
