// Page de contrôle visuel (dev uniquement : non incluse dans le build). Ouvrir /gallery.html?ids=tomate,salade&cam=x,y,z&sp=0.9
import { createRoot } from 'react-dom/client';
import { useEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { NeutralToneMapping, PMREMGenerator, PerspectiveCamera as PC } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getSpec } from '../config/catalog';
import { getPlantGeometry } from '../three/plantModels';
import { grassMap, HORIZON, makePlantMaterial, skyGeometry, skyMaterial, soilMap, tiled } from '../three/look';

const q = new URLSearchParams(location.search);
const ids = (q.get('ids') ?? 'tomate').split(','), sp = +(q.get('sp') ?? 0.9), cam = (q.get('cam') ?? '0,1.2,2.6').split(',').map(Number), tgt = (q.get('tgt') ?? '0,0.5,0').split(',').map(Number);
const mat = makePlantMaterial();

function Env() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    const pm = new PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32;
    gl.toneMapping = NeutralToneMapping; camera.position.set(cam[0], cam[1], cam[2]); camera.lookAt(tgt[0], tgt[1], tgt[2]); (camera as PC).updateProjectionMatrix(); (window as any).__ready = true;
  }, [gl, scene, camera]);
  return null;
}
function Row() {
  const items = useMemo(() => ids.map((id, i) => ({ id, x: (i - (ids.length - 1) / 2) * sp, geo: getPlantGeometry(getSpec(id)) })), []);
  const soil = useMemo(() => tiled(soilMap(), 6), []), grass = useMemo(() => tiled(grassMap(), 60), []), sky = useMemo(() => skyGeometry(), []);
  return (
    <>
      <mesh geometry={sky} material={skyMaterial()} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}><planeGeometry args={[400, 400]} /><meshStandardMaterial color="#b9cf9a" map={grass} roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[Math.max(2, ids.length * sp), 2.6]} /><meshStandardMaterial color="#a9805c" map={soil} bumpMap={soil} bumpScale={2.2} roughness={1} /></mesh>
      {items.map((it) => <mesh key={it.id} geometry={it.geo} material={mat} position={[it.x, 0, 0]} castShadow receiveShadow />)}
      <ambientLight intensity={0.35} color="#fff4e2" /><hemisphereLight args={['#dbe9f6', '#a89a76', 0.85]} />
      <directionalLight position={[5, 9, 6]} intensity={2.3} color="#ffedcf" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} shadow-bias={-0.0004} shadow-normalBias={0.02} />
    </>
  );
}
createRoot(document.getElementById('r')!).render(
  <Canvas shadows camera={{ fov: 40, near: 0.05, far: 900 }} gl={{ antialias: true, preserveDrawingBuffer: true }}><color attach="background" args={[HORIZON]} /><Env /><Row /></Canvas>,
);
