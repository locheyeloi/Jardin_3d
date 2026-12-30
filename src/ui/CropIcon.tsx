import { cropIconUrl } from '../lib/cropIcons';
import { getSpec } from '../config/catalog';

/** Icône de culture (Open Crop Icons, CC0) à la taille du texte environnant ; émoji du catalogue en repli.
 *  Chargée via <img> : les SVG de la bibliothèque embarquent des classes CSS qui entreraient en collision si elles étaient insérées dans la page. */
export function CropIcon({ id, className = '' }: { id: string; className?: string }) {
  const url = cropIconUrl(id);
  return url
    ? <img src={url} alt="" aria-hidden loading="lazy" draggable={false} className={`inline-block h-[1.2em] w-[1.2em] align-[-0.2em] ${className}`} />
    : <span aria-hidden>{getSpec(id).emoji}</span>;
}
