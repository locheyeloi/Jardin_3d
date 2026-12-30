import { useEffect, useMemo, useState } from 'react';
import { Color, NeutralToneMapping, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls, OrthographicCamera, PerspectiveCamera, Html } from '@react-three/drei';
import { MOUSE, Plane, Raycaster, TOUCH, Vector2, Vector3 } from 'three';
import { useArea, useStore } from '../store';
import type { CoverMode, Structure } from '../types';
import { DEG, overlappingIds, snapTo } from '../lib/geometry';
import { STRUCTURES } from '../config/structures';
import { BedModel, ColdFrameModel, GlassHouseModel, TunnelModel } from './StructureModels';
import { Terrain } from './Terrain';
import { PlantsLayer } from './Plants';
import { box, mergeAll, noRaycast } from './util';
import { dragRef, startDrag } from './drag';
import { handleToolPoint, snapPt } from './tools';
import { setExportScene } from '../lib/exportUsdz';
import { HORIZON, skyGeometry, skyMaterial } from './look';

const MODELS = { tunnel: TunnelModel, glasshouse: GlassHouseModel, coldframe: ColdFrameModel, bed: BedModel };

const DRY = new Color('#a9805c'), WET = new Color('#5b86b8');
const waterTint = (pct: number) => '#' + DRY.clone().lerp(WET, Math.min(1, Math.max(0, pct))).getHexString();
const RISK_COLOR = ['#7fb36a', '#e3b04b', '#c8553d'];

function StructureView({ s, overlapping, selected, cover, pickable, showLabels }: { s: Structure; overlapping: boolean; selected: boolean; cover: CoverMode; pickable: boolean; showLabels: boolean }) {
  const overlay = useStore((st) => st.overlay), zone = useStore((st) => st.agro.zones.find((z) => z.id === s.id));
  const tint = overlay === 'eau' && zone?.water ? waterTint(zone.water.pct) : undefined;
  const haloLevel = overlay === 'risques' && zone && zone.plantIds.length ? Math.max(zone.worstRisk, zone.water && (zone.water.status === 'arroser' || zone.water.status === 'critique') ? 1 : 0, zone.frost ? 2 : 0) : -1;
  const Model = MODELS[s.type];
  const outline = useMemo(() => mergeAll([
    box(s.width + 0.1, 0.02, 0.05, 0, 0, -s.length / 2 - 0.025), box(s.width + 0.1, 0.02, 0.05, 0, 0, s.length / 2 + 0.025),
    box(0.05, 0.02, s.length, -s.width / 2 - 0.025, 0, 0), box(0.05, 0.02, s.length, s.width / 2 + 0.025, 0, 0),
  ]), [s.width, s.length]);
  useEffect(() => () => outline.dispose(), [outline]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    const st = useStore.getState();
    if (st.tool === 'select') { if (st.multi) return; e.stopPropagation(); st.select({ kind: 'structure', id: s.id }); }
    else if (e.object.userData.floor) { e.stopPropagation(); handleToolPoint(e.point.x, e.point.z); }
  };
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    const st = useStore.getState();
    if (st.tool === 'select' && st.selection?.kind === 'structure' && st.selection.id === s.id && e.nativeEvent.button <= 0) {
      e.stopPropagation(); startDrag(e, 'structure', s.id, s.x, s.z, 0);
    }
  };
  const top = s.type === 'bed' ? s.height : s.height;
  return (
    <group position={[s.x, 0, s.z]} rotation={[0, s.rotation * DEG, 0]} onClick={onClick} onPointerDown={onDown}>
      <Model s={s} cover={cover} pickable={pickable} tint={tint} mulch={zone?.meta?.paillage} />
      {(selected || overlapping || haloLevel >= 0) && (
        <mesh geometry={outline} position={[0, 0.03, 0]} raycast={noRaycast} renderOrder={4}>
          <meshBasicMaterial color={overlapping ? '#c8553d' : selected ? '#e3b04b' : RISK_COLOR[Math.max(0, haloLevel)]} depthTest={false} transparent opacity={0.95} />
        </mesh>
      )}
      {showLabels && (
        <Html position={[0, top + 0.3, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className={'pointer-events-none select-none whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold shadow-md ' + (overlapping ? 'bg-rust text-white' : 'bg-white/90 text-leaf-900')}>
            {overlapping ? '⚠ ' : ''}{s.name}{selected ? ` · ${+s.width.toFixed(2)}×${+s.length.toFixed(2)} m` : ''}
          </div>
        </Html>
      )}
    </group>
  );
}

function StructuresLayer() {
  const structures = useStore((s) => s.garden.structures), view = useStore((s) => s.view), sel = useStore((s) => s.selection), mode = useStore((s) => s.mode);
  const coverPref = useStore((s) => s.cover), tool = useStore((s) => s.tool), showLabels = useStore((s) => s.showLabels);
  const over = useMemo(() => overlappingIds(structures), [structures]);
  const cover: CoverMode = coverPref === 'hidden' ? 'hidden' : mode === '2d' ? 'xray' : coverPref;
  const pickable = cover === 'normal' && tool === 'select';
  return (
    <group name="structures">
      {(view === 'verger' ? [] : structures).map((s) => (
        <StructureView key={s.id} s={s} overlapping={over.has(s.id)} selected={sel?.kind === 'structure' && sel.id === s.id} cover={cover} pickable={pickable} showLabels={showLabels} />
      ))}
    </group>
  );
}

/** Badges 3D au-dessus des zones : eau, maladies, ravageurs, gel, chaleur (calque « Risques » ou « Eau »). */
function ZoneBadges() {
  const overlay = useStore((st) => st.overlay), zones = useStore((st) => st.agro.zones), view = useStore((st) => st.view);
  if (overlay === 'none') return null;
  return (
    <>
      {zones.filter((z) => z.plantIds.length && (z.id === 'verger') === (view === 'verger')).map((z) => {
        const items: string[] = [];
        if (overlay === 'eau' && z.water) items.push(`💧 ${Math.round(z.water.pct * 100)} %`);
        if (overlay === 'risques') {
          if (z.water && (z.water.status === 'arroser' || z.water.status === 'critique')) items.push('💧 arroser');
          if (z.worstRisk > 0) items.push(z.worstRisk === 2 ? '🦠 risque élevé' : '🦠 risque moyen');
          if (z.pests.some((p) => p.imminent)) items.push('🐛');
          if (z.frost) items.push('❄️ gel');
          if (z.heat) items.push('🔥');
        }
        if (!items.length) return null;
        const bad = z.worstRisk === 2 || !!z.frost || z.water?.status === 'critique';
        return (
          <Html key={z.id} position={[z.cx, z.top + 0.75, z.cz]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
            <div className={'pointer-events-none select-none whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold text-white shadow ' + (overlay === 'eau' ? 'bg-[#5b86b8]' : bad ? 'bg-rust' : 'bg-[#c99a2e]')}>{items.join(' · ')}</div>
          </Html>
        );
      })}
    </>
  );
}

/** Plan invisible géant : reçoit les appuis (outils de plantation, désélection) et le survol (aperçu de rangée). */
function Interaction() {
  const { width: W, length: L } = useArea();
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    const st = useStore.getState();
    if (st.tool === 'select') { if (!st.multi) st.select(null); } else handleToolPoint(e.point.x, e.point.z);
  };
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const st = useStore.getState();
    if (st.tool === 'row' && st.rowStart) st.set_({ rowHover: snapPt(e.point.x, e.point.z) });
  };
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[W / 2, 0, L / 2]} onClick={onClick} onPointerMove={onMove}>
      <planeGeometry args={[400, 400]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

function RowPreview() {
  const tool = useStore((s) => s.tool), start = useStore((s) => s.rowStart), hover = useStore((s) => s.rowHover);
  const sp = useStore((s) => s.rowSpacingCm) / 100, count = useStore((s) => s.rowCount);
  if (tool !== 'row' || !start) return null;
  const dots: Array<[number, number]> = [];
  if (hover) {
    const len = Math.hypot(hover[0] - start[0], hover[1] - start[1]);
    if (len > 0.01) {
      const n = Math.min(300, count > 0 ? count : Math.floor(len / sp + 1e-6) + 1);
      for (let i = 0; i < n; i++) dots.push([start[0] + ((hover[0] - start[0]) / len) * sp * i, start[1] + ((hover[1] - start[1]) / len) * sp * i]);
    }
  }
  return (
    <group>
      <mesh position={[start[0], 0.05, start[1]]} raycast={noRaycast}><sphereGeometry args={[0.07, 12, 8]} /><meshBasicMaterial color="#e3b04b" /></mesh>
      {dots.map((d, i) => (<mesh key={i} position={[d[0], 0.04, d[1]]} raycast={noRaycast}><sphereGeometry args={[0.035, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>))}
    </group>
  );
}

/** Déplacement des objets sélectionnés : écoute les événements DOM du canvas (indépendant de la propagation R3F). */
function DragController() {
  const { gl, camera, controls, scene, invalidate } = useThree();
  useEffect(() => { dragRef.controls = controls; setExportScene(scene); }, [controls, scene]);
  useEffect(() => {
    const el = gl.domElement, ray = new Raycaster(), v = new Vector3();
    const move = (e: PointerEvent) => {
      const d = dragRef.active; if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      if (!ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -d.planeY), v)) return;
      const st = useStore.getState();
      let x = v.x + d.offX, z = v.z + d.offZ;
      if (st.snap) { x = snapTo(x, st.snapStep); z = snapTo(z, st.snapStep); }
      if (!d.moved) { d.moved = true; st.beginGesture(); }
      if (d.kind === 'structure') st.updateStructure(d.id, { x: +x.toFixed(3), z: +z.toFixed(3) }, { noHistory: true });
      else st.updatePlant(d.id, { x: +x.toFixed(3), z: +z.toFixed(3) }, { noHistory: true });
      invalidate();
    };
    const up = () => { if (dragRef.active) { dragRef.active = null; if (dragRef.controls) dragRef.controls.enabled = true; } };
    el.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [gl, camera, invalidate]);
  return null;
}

function CameraRig() {
  const mode = useStore((s) => s.mode), tick = useStore((s) => s.recenterTick);
  const { width: W, length: L } = useArea(), view = useStore((s) => s.view);
  const { camera, controls, size, invalidate } = useThree();
  const cx = W / 2, cz = L / 2;
  useEffect(() => {
    const c: any = controls; if (!c) return;
    const isPersp = (camera as any).isPerspectiveCamera;
    if (mode === '3d' && isPersp) {
      const cam = camera as any, aspect = size.width / size.height, vf = (cam.fov * Math.PI) / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
      const dist = (Math.hypot(W, L) / 2) * 1.2 / Math.sin(Math.min(vf, hf) / 2);
      const dir = new Vector3(0.25, 0.75, 0.62).normalize();
      camera.position.set(cx + dir.x * dist, dir.y * dist, cz + dir.z * dist);
      c.target.set(cx, 0, cz);
    } else if (mode === '2d' && !isPersp) {
      const cam = camera as any;
      cam.position.set(cx, 100, cz + 0.001); cam.zoom = Math.max(5, Math.min((size.width - 20) / (W + 1.8), (size.height - 190) / (L + 1.8)));
      cam.updateProjectionMatrix(); c.target.set(cx, 0, cz);
    } else return;
    c.update(); invalidate();
  }, [mode, tick, view, controls, camera, W, L, size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps

  return mode === '3d' ? <Rig3D cx={cx} cz={cz} /> : <Rig2D cx={cx} cz={cz} />;
}

function Rig3D({ cx, cz }: { cx: number; cz: number }) {
  const [cam, setCam] = useState<any>(null);
  return (
    <>
      <PerspectiveCamera ref={setCam} makeDefault fov={45} near={0.1} far={800} position={[cx + 8, 9, cz + 12]} />
      {cam && (
        <OrbitControls camera={cam} target={[cx, 0, cz]} makeDefault enableDamping dampingFactor={0.12} screenSpacePanning={false} maxPolarAngle={Math.PI / 2 - 0.03} minDistance={1.5} maxDistance={90}
          mouseButtons={{ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }} touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }} />
      )}
    </>
  );
}

function Rig2D({ cx, cz }: { cx: number; cz: number }) {
  const [cam, setCam] = useState<any>(null);
  return (
    <>
      <OrthographicCamera ref={setCam} makeDefault near={0.1} far={800} zoom={60} position={[cx, 100, cz + 0.001]} />
      {cam && (
        <OrbitControls camera={cam} target={[cx, 0, cz]} makeDefault enableRotate={false} enableDamping dampingFactor={0.12} screenSpacePanning minZoom={5} maxZoom={500}
          mouseButtons={{ LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }} touches={{ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN }} />
      )}
    </>
  );
}

/** Reflets doux sans réseau (environnement de studio généré localement) : donne du volume aux bâches, au verre et aux fruits. */
function Env() {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const pm = new PMREMGenerator(gl), room = new RoomEnvironment(), env = pm.fromScene(room, 0.04).texture;
    scene.environment = env; scene.environmentIntensity = 0.32; invalidate();
    return () => { scene.environment = null; env.dispose(); pm.dispose(); room.dispose(); };
  }, [gl, scene, invalidate]);
  return null;
}

function Sky() {
  const { width: W, length: L } = useArea(), geo = useMemo(() => skyGeometry(), []), mat = useMemo(() => skyMaterial(), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  return <mesh geometry={geo} material={mat} position={[W / 2, -2, L / 2]} raycast={() => null} renderOrder={-10} />;
}

function Lights() {
  const { width: W, length: L } = useArea(), shadows = useStore((s) => s.shadows);
  const R = Math.hypot(W, L) / 2 + 2;
  return (
    <>
      <ambientLight intensity={0.35} color="#fff4e2" />
      <hemisphereLight args={['#dbe9f6', '#a89a76', 0.85]} />
      <directionalLight position={[W / 2 + 9, 15, L / 2 + 5]} target-position={[W / 2, 0, L / 2]} intensity={2.3} color="#ffedcf" castShadow={shadows}
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-R} shadow-camera-right={R} shadow-camera-top={R} shadow-camera-bottom={-R} shadow-camera-far={60} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={3} />
    </>
  );
}

export default function Scene() {
  const shadows = useStore((s) => s.shadows);
  return (
    <Canvas key={shadows ? 'sh' : 'nosh'} dpr={[1, 2]} frameloop="demand" shadows={shadows} gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.toneMapping = NeutralToneMapping; gl.toneMappingExposure = 1.0; }}
      style={{ position: 'absolute', inset: 0, touchAction: 'none' }}>
      <color attach="background" args={[HORIZON]} />
      <fog attach="fog" args={[HORIZON, 90, 260]} />
      <Env />
      <Sky />
      <CameraRig />
      <Lights />
      <Terrain />
      <StructuresLayer />
      <PlantsLayer />
      <ZoneBadges />
      <Interaction />
      <RowPreview />
      <DragController />
    </Canvas>
  );
}
