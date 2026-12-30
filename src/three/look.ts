import { BackSide, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, SphereGeometry } from 'three';

/** Matériau commun des plantes : couleurs de sommet + brillance par sommet (attribut aGloss : fruits lustrés, feuilles mates). */
export function makePlantMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, side: DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGloss;\nvarying float vGloss;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGloss = aGloss;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGloss;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.28, vGloss);');
  };
  m.customProgramCacheKey = () => 'plant-gloss';
  return m;
}

// ------------------------------------------------------------------ textures procédurales (niveaux de gris : la couleur vient du matériau)
function seeded(seed: number) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function make(size: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, seed: number, repeat?: [number, number]): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!; draw(g, seeded(seed));
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.repeat.set(...repeat);
  return t;
}
const grey = (v: number, a = 1) => { const n = Math.round(Math.max(0, Math.min(255, v * 255))); return `rgba(${n},${n},${n},${a})`; };
/** Dessine en se repliant sur les bords pour que la texture se raccorde. */
function wrapped(size: number, g: CanvasRenderingContext2D, x: number, y: number, fn: () => void) {
  for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) { if (x + dx < -40 || x + dx > size + 40 || y + dy < -40 || y + dy > size + 40) continue; g.save(); g.translate(dx, dy); fn(); g.restore(); }
}

const cache = new Map<string, CanvasTexture>();
const memo = (k: string, f: () => CanvasTexture) => { let t = cache.get(k); if (!t) { t = f(); cache.set(k, t); } return t; };

/** Terre meuble : grain fin, mottes et petits cailloux. Teinte ≈ 0,85 en moyenne. */
export const soilMap = () => memo('soil', () => make(256, (g, r) => {
  g.fillStyle = grey(0.85); g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256, s = 0.6 + r() * 2.4, v = 0.62 + r() * 0.5; wrapped(256, g, x, y, () => { g.fillStyle = grey(v, 0.55); g.beginPath(); g.ellipse(x, y, s, s * (0.6 + r() * 0.5), r() * 3, 0, 7); g.fill(); }); }
  for (let i = 0; i < 140; i++) { const x = r() * 256, y = r() * 256, s = 2 + r() * 5; wrapped(256, g, x, y, () => { g.fillStyle = grey(0.7 + r() * 0.25, 0.35); g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill(); g.fillStyle = grey(0.5, 0.25); g.beginPath(); g.ellipse(x + s * 0.3, y + s * 0.3, s * 0.8, s * 0.5, r() * 3, 0, 7); g.fill(); }); }
}, 11));

/** Pelouse : brins courts et irréguliers. */
export const grassMap = () => memo('grass', () => make(256, (g, r) => {
  g.fillStyle = grey(0.8); g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = r() * 256, y = r() * 256, l = 3 + r() * 7, a = -1.57 + (r() - 0.5) * 1.1, v = 0.6 + r() * 0.55;
    wrapped(256, g, x, y, () => { g.strokeStyle = grey(v, 0.7); g.lineWidth = 0.8 + r() * 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); });
  }
}, 23));

/** Planches de bois : fil du bois, nœuds et joints. */
export const woodMap = () => memo('wood', () => make(256, (g, r) => {
  g.fillStyle = grey(0.86); g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { const y = r() * 256, v = 0.6 + r() * 0.5; g.strokeStyle = grey(v, 0.25 + r() * 0.3); g.lineWidth = 0.6 + r() * 1.4; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 2.2); g.stroke(); }
  for (let i = 0; i < 4; i++) { const x = r() * 256, y = r() * 256; g.fillStyle = grey(0.55, 0.55); g.beginPath(); g.ellipse(x, y, 6, 3.2, 0, 0, 7); g.fill(); g.strokeStyle = grey(0.5, 0.35); g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 10, 5.5, 0, 0, 7); g.stroke(); }
  g.fillStyle = grey(0.45, 0.8); for (const y of [0, 128]) g.fillRect(0, y, 256, 2.5);
}, 37));

/** Paillage organique (paille / copeaux) : brins entrecroisés. */
export const strawMap = () => memo('straw', () => make(256, (g, r) => {
  g.fillStyle = grey(0.7); g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) { const x = r() * 256, y = r() * 256, l = 8 + r() * 16, a = r() * 6.28, v = 0.65 + r() * 0.55; wrapped(256, g, x, y, () => { g.strokeStyle = grey(v, 0.85); g.lineWidth = 1 + r() * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }); }
}, 53));

// ------------------------------------------------------------------ ciel
/** Dôme de ciel à dégradé (horizon clair → zénith bleu), sans réseau. */
export function skyGeometry(): BufferGeometry {
  const g = new SphereGeometry(500, 24, 16), p = g.attributes.position, arr = new Float32Array(p.count * 3);
  const hz = new Color('#e9efdc'), mid = new Color('#bcd6e6'), top = new Color('#7fb0dc'), low = new Color('#dce7cc'), c = new Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 500;
    if (y >= 0) { const t = Math.pow(y, 0.55); if (t < 0.5) c.copy(hz).lerp(mid, t * 2); else c.copy(mid).lerp(top, (t - 0.5) * 2); }
    else c.copy(hz).lerp(low, Math.min(1, -y * 6));
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new Float32BufferAttribute(arr, 3));
  return g;
}
export const skyMaterial = () => new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false, toneMapped: false });
export const HORIZON = '#e9efdc';

/** Copie d'une texture avec son propre facteur de répétition (l'image reste partagée). */
export function tiled(t: CanvasTexture, rx: number, ry = rx): CanvasTexture { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; }

/** Touffe d'herbe : trois brins croisés effilés (dégradé base sombre → pointe claire). */
export function tuftGeometry(): BufferGeometry {
  const pos: number[] = [], col: number[] = [], base = new Color('#4f7a3a'), tip = new Color('#9cc46a');
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + k, h = 0.1 + ((k * 37) % 10) / 80, w = 0.012, lean = 0.03 + ((k * 13) % 5) / 100, ox = Math.cos(a) * 0.015, oz = Math.sin(a) * 0.015;
    const dx = Math.cos(a + 1.57) * w, dz = Math.sin(a + 1.57) * w, tx = ox + Math.cos(a) * lean, tz = oz + Math.sin(a) * lean;
    pos.push(ox - dx, 0, oz - dz, ox + dx, 0, oz + dz, tx, h, tz);
    col.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
