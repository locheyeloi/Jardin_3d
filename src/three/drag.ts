import { Plane, Vector3 } from 'three';
import type { ThreeEvent } from '@react-three/fiber';

export interface DragState { kind: 'structure' | 'plant'; id: string; offX: number; offZ: number; planeY: number; moved: boolean; sx: number; sy: number }
export const dragRef: { active: DragState | null; controls: any } = { active: null, controls: null };

/** Démarre le déplacement d'un objet déjà sélectionné (le décalage de saisie est conservé). */
export function startDrag(e: ThreeEvent<PointerEvent>, kind: 'structure' | 'plant', id: string, x: number, z: number, planeY: number) {
  const hit = new Vector3();
  if (!e.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -planeY), hit)) return;
  dragRef.active = { kind, id, offX: x - hit.x, offZ: z - hit.z, planeY, moved: false, sx: e.nativeEvent.clientX, sy: e.nativeEvent.clientY };
  if (dragRef.controls) dragRef.controls.enabled = false;
}
