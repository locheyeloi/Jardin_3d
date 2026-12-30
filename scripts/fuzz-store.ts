// Fuzz du store : séquences aléatoires d'actions, puis contrôle des invariants. Lancer : npx tsx scripts/fuzz-store.ts
const mem = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear() };
(globalThis as any).window = globalThis; (globalThis as any).document = { createElement: () => ({}) };
const { useStore } = await import('../src/store');
const { exampleGarden } = await import('../src/data/exampleGarden');
const { zoneOf } = await import('../src/lib/geometry');

let seed = 987; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const num = () => pick([0, -1, 0.5, 3, 12, 1e6, -1e6, NaN, Infinity, 1e-9, 500, 501]);
const types = ['tomate', 'carotte', 'salade', 'pommier', 'basilic', 'poireau'], stypes = ['tunnel', 'glasshouse', 'coldframe', 'bed'] as const;
let fails = 0; const bad = (m: string) => { fails++; if (fails < 15) console.error('FAIL', m); };
const check = (step: string) => {
  const g = useStore.getState().garden, ids = new Set(g.structures.map((s) => s.id));
  const fin = (v: number) => typeof v === 'number' && isFinite(v);
  if (!fin(g.terrain.width) || !fin(g.terrain.length) || g.terrain.width < 1 || g.terrain.length < 1) bad(`${step} : terrain invalide ${g.terrain.width}×${g.terrain.length}`);
  for (const s of g.structures) if (![s.x, s.z, s.width, s.length, s.height, s.rotation].every(fin) || s.width <= 0 || s.length <= 0 || s.height <= 0) bad(`${step} : structure invalide ${JSON.stringify(s)}`);
  for (const p of g.plants) { if (![p.x, p.z, p.growth].every(fin)) bad(`${step} : plante non finie ${JSON.stringify(p)}`); if (p.parentId && !ids.has(p.parentId)) bad(`${step} : plante orpheline (parent ${p.parentId} absent)`); }
  if (new Set(g.plants.map((p) => p.id)).size !== g.plants.length) bad(`${step} : ids de plantes dupliqués`);
  if (new Set(g.structures.map((p) => p.id)).size !== g.structures.length) bad(`${step} : ids de structures dupliqués`);
  if (g.plants.length > 5000) bad(`${step} : ${g.plants.length} plantes (plafond 5000 dépassé)`);
};
for (let round = 0; round < 30; round++) {
  const st0 = useStore.getState(); round % 2 ? st0.importGarden(exampleGarden()) : st0.clearGarden();
  for (let i = 0; i < 120; i++) {
    const st = useStore.getState(), g = st.garden, op = Math.floor(rnd() * 22), step = `r${round}#${i} op${op}`;
    try {
      switch (op) {
        case 0: st.addStructure(pick([...stypes])); break;
        case 1: if (g.structures.length) st.updateStructure(pick(g.structures).id, pick([{ x: num() }, { z: num() }, { width: num() }, { length: num() }, { height: num() }, { rotation: num() }, { open: true }]) as any); break;
        case 2: if (g.structures.length) st.deleteStructure(pick(g.structures).id); break;
        case 3: if (g.structures.length) st.duplicateStructure(pick(g.structures).id); break;
        case 4: st.addPlant(pick(types), num(), num()); break;
        case 5: st.addRow(pick(types), [num(), num()], [num(), num()]); break;
        case 6: if (g.plants.length) st.updatePlant(pick(g.plants).id, pick([{ x: num() }, { z: num() }, { growth: num() }]) as any); break;
        case 7: if (g.plants.length) st.deletePlants(g.plants.slice(0, 1 + Math.floor(rnd() * 5)).map((p) => p.id)); break;
        case 8: if (g.plants.length) st.archivePlants(g.plants.slice(0, 3).map((p) => p.id), pick(['termine', 'echec'] as const)); break;
        case 9: st.setTerrain(num(), num()); break;
        case 10: st.addVerger(); break;
        case 11: st.setVergerSize(num(), num()); break;
        case 12: st.removeVerger(); break;
        case 13: st.undo(); break;
        case 14: st.redo(); break;
        case 15: if (g.plants.length) st.duplicatePlant(pick(g.plants).id); break;
        case 16: st.addCulture(pick(types), pick(['ground', ...g.structures.map((s) => s.id)]), Math.floor(Math.abs(num()) % 800) || 1, '2026-05-01'); break;
        case 17: st.setLocalisation({ lat: num(), lon: num(), nom: 'x' } as any); break;
        case 18: if (g.plants.length) st.deletePlant(pick(g.plants).id); break;
        case 19: st.setZoneMeta(pick(['ground', 'verger', ...g.structures.map((s) => s.id)]), { typeSol: pick(['sableux', 'argileux', undefined]) } as any); break;
        case 20: st.setAgroSettings({ frost: num() as any }); break;
        case 21: st.resetExample(); break;
      }
    } catch (e: any) { bad(`${step} lève ${String(e?.message).slice(0, 120)}`); }
    check(step);
  }
}
console.log(`fuzz store : ${fails} échec(s)`); process.exitCode = fails ? 1 : 0;
