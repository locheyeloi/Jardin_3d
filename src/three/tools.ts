import { useStore } from '../store';
import { snapTo } from '../lib/geometry';

export function snapPt(x: number, z: number): [number, number] {
  const st = useStore.getState();
  return st.snap ? [snapTo(x, st.snapStep), snapTo(z, st.snapStep)] : [x, z];
}

/** Action d'un appui sur le sol / sur la terre d'une structure quand un outil de plantation est actif. */
export function handleToolPoint(x: number, z: number) {
  const st = useStore.getState();
  const [px, pz] = snapPt(x, z);
  if (st.tool === 'plant' && st.plantType) st.addPlant(st.plantType, px, pz);
  else if (st.tool === 'row' && st.plantType) {
    if (!st.rowStart) st.set_({ rowStart: [px, pz] });
    else { st.addRow(st.plantType, st.rowStart, [px, pz]); st.set_({ rowStart: null, rowHover: null }); }
  }
}
