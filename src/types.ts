// ---- Modèle de données métier (JSON unique, indépendant du rendu 3D) ----
// Unités : mètres. Repère : x vers l'Est, z vers le Sud (vue plan : z vers le bas), y vers le haut.
// Le terrain occupe [0,width] x [0,length]. Rotation des structures en degrés (sens Three.js autour de Y).

export type StructureType = 'tunnel' | 'glasshouse' | 'coldframe' | 'bed';

export interface Terrain {
  width: number;   // m (axe x)
  length: number;  // m (axe z)
  /** Évolution prévue : polygone en mètres [[x,z],...]. S'il est présent, il remplace le rectangle. */
  vertices?: Array<[number, number]>;
  /** Évolution prévue : fond de plan / image aérienne calibrée. */
  background?: { url: string; x: number; z: number; metersPerPixel: number; rotation: number; opacity: number } | null;
  localisation?: Localisation;  // coordonnées GPS : météo, climat, calendrier
  metaAgro?: MetaAgro;          // paramètres de la pleine terre
}

export interface Structure {
  id: string;
  type: StructureType;
  name: string;
  x: number; z: number;     // centre, en mètres
  rotation: number;         // degrés
  width: number;            // m (axe local x)
  length: number;           // m (axe local z)
  height: number;           // m (faîtage / dos / bordure selon le type)
  metaAgro?: MetaAgro;
  open?: boolean;           // tunnel: extrémités ouvertes ; serre: ventilation ouverte ; couche: châssis entrouvert
}

export interface Plant {
  id: string;
  type: string;             // clé du catalogue
  x: number; z: number;     // position au sol, en mètres (monde)
  growth: number;           // 0 (semis) .. 1 (maturité)
  parentId?: string | null; // structure contenant le plant (sinon pleine terre)
  datePlantation?: string;  // YYYY-MM-DD : pilote le stade par degrés-jours
  precocite?: 'precoce' | 'tardive';  // profil de la variété (absent = mi-saison) : ajuste la somme de degrés-jours jusqu'à maturité
  variete?: string;         // nom libre de la variété
  area?: 'verger';          // absent = zone pleine terre (repère du terrain) ; 'verger' = repère propre au verger
  name?: string;
}

/** Culture planifiée : semis sous abri ou mise en place à une date donnée. */
export interface PlanItem { id: string; type: string; zoneId: string; date: string; count: number; kind: 'semis-abri' | 'plantation'; note?: string }

/** Culture terminée (arrachée en fin de cycle) ou échouée (non-levée) : retirée de la scène 3D et des calculs, conservée pour l'historique et la rotation. */
export interface ArchivedPlant { id: string; type: string; name?: string; zoneId: string; datePlantation?: string; dateFin: string; statut: 'termine' | 'echec' }

export interface Garden {
  version: 1;
  name: string;
  terrain: Terrain;
  structures: Structure[];
  plants: Plant[];
  /** Zone verger (optionnelle) : repère propre [0,width]x[0,length], uniquement des arbres. */
  verger?: { width: number; length: number; metaAgro?: MetaAgro };
  plan?: PlanItem[];
  journal?: JournalEntry[];
  archive?: ArchivedPlant[];
}

export interface PlantSpec {
  id: string; name: string; emoji: string;
  spacingCm: number;   // espacement conseillé (diamètre du disque d'encombrement)
  heightM: number;     // hauteur adulte
  color: string;       // couleur du disque / pastille
  model?: string;      // clé du générateur procédural (défaut = id)
  glb?: string;        // si renseigné : modèle .glb (ex. "/models/tomate.glb") à la place du procédural
  glbScale?: number;
  // ---- paramètres agronomiques (valeurs indicatives, éditables) ----
  group?: string;      // rubrique du catalogue (Légumes-fruits, Choux, Aromatiques…)
  leaf?: string;       // couleur du feuillage (modèles génériques)
  category?: 'arbre';  // fruitier : réservé à la zone verger
  family?: string;
  tBase?: number; tUpper?: number;   // °C, degrés-jours de croissance
  gddMat?: number;                    // degrés-jours (base tBase) du semis/plantation à la récolte
  frostMin?: number;                  // °C : en dessous, dégâts de gel
  heatMax?: number;                   // °C : au-delà, stress (montaison, avortement)
  kcIni?: number; kcMid?: number;     // coefficients culturaux FAO-56
  rootM?: number; pDep?: number;      // profondeur racinaire (m), fraction d'épuisement admissible
  perennial?: boolean; plantMonths?: number[]; harvestMonths?: number[];
  successionWeeks?: number;           // semis échelonnés
}

export type CoverMode = 'normal' | 'xray' | 'hidden';

// ---------------------------------------------------------------- Extension agronomique (tous les champs sont optionnels)
export type SoilType = 'sableux' | 'limoneux' | 'argileux' | 'humifere';
export type Exposure = 'sud' | 'est' | 'ouest' | 'nord' | 'mi-ombre';
export type Irrigation = 'aucun' | 'arrosoir' | 'tuyau' | 'goutte_a_goutte';
export interface MetaAgro {
  typeSol?: SoilType; exposition?: Exposure;
  sousAbri?: boolean;           // zone sous serre / tunnel / châssis (climat estimé à l'intérieur)
  modeArrosage?: Irrigation; voileProtection?: boolean;
  paillage?: 'aucun' | 'organique' | 'plastique';   // réduit l'évaporation du sol (FAO-56 ch. 10)
}
export interface Localisation { lat: number; lon: number; nom?: string }
export type JournalType = 'arrosage' | 'semis' | 'plantation' | 'recolte' | 'traitement' | 'protection' | 'observation' | 'sonde' | 'note';
export interface JournalEntry {
  id: string; date: string;        // YYYY-MM-DD
  type: JournalType;
  zoneId?: string | null;          // id de structure, 'ground' = pleine terre
  plantType?: string;
  quantity?: number; unit?: 'L' | 'mm' | 'kg' | '%';  // arrosage L ou mm, récolte kg, sonde % volumique
  note?: string;
}
