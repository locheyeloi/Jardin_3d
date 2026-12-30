import type { CropRule } from './rules';
/** Règles des cultures ajoutées (valeurs usuelles du jardinage, INDICATIVES). Fichier généré puis éditable à la main. */
export const MORE: Record<string, CropRule> = {
 "aubergine": {
  "companions": [
   "basilic",
   "haricot",
   "poivron"
  ],
  "antagonists": [
   "pomme-de-terre",
   "fenouil"
  ],
  "yieldKg": 2,
  "shelter": "souhaite",
  "sun": "plein",
  "indoorWeeks": 9
 },
 "piment": {
  "companions": [
   "basilic",
   "carotte",
   "oignon"
  ],
  "antagonists": [
   "fenouil",
   "haricot"
  ],
  "yieldKg": 0.4,
  "shelter": "souhaite",
  "sun": "plein",
  "indoorWeeks": 9
 },
 "tomate-cerise": {
  "companions": [
   "basilic",
   "carotte",
   "oignon",
   "poireau",
   "salade",
   "radis",
   "persil",
   "ciboulette"
  ],
  "antagonists": [
   "pomme-de-terre",
   "chou",
   "fenouil"
  ],
  "yieldKg": 2.5,
  "shelter": "souhaite",
  "sun": "plein",
  "indoorWeeks": 7
 },
 "physalis": {
  "companions": [
   "basilic",
   "oignon"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 1,
  "shelter": "souhaite",
  "sun": "plein",
  "indoorWeeks": 8
 },
 "mais-doux": {
  "companions": [
   "haricot-grimpant",
   "courge-butternut",
   "potimarron",
   "potiron",
   "pois",
   "concombre",
   "melon"
  ],
  "antagonists": [
   "tomate"
  ],
  "yieldKg": 0.4,
  "shelter": "indifferent",
  "sun": "plein",
  "rowCm": 75
 },
 "courge-butternut": {
  "companions": [
   "mais-doux",
   "haricot-grimpant",
   "capucine",
   "radis"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 4,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 3
 },
 "potimarron": {
  "companions": [
   "mais-doux",
   "haricot-grimpant",
   "capucine"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 3,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 3
 },
 "potiron": {
  "companions": [
   "mais-doux",
   "haricot-grimpant",
   "capucine"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 8,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 3
 },
 "patisson": {
  "companions": [
   "haricot",
   "capucine",
   "radis"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 3,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 3
 },
 "melon": {
  "companions": [
   "basilic",
   "mais-doux",
   "capucine"
  ],
  "antagonists": [
   "pomme-de-terre",
   "concombre"
  ],
  "yieldKg": 2,
  "shelter": "souhaite",
  "sun": "plein",
  "indoorWeeks": 4
 },
 "pasteque": {
  "companions": [
   "capucine",
   "mais-doux"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 4,
  "shelter": "souhaite",
  "sun": "plein",
  "indoorWeeks": 4
 },
 "cornichon": {
  "companions": [
   "haricot",
   "radis",
   "aneth",
   "salade",
   "oignon"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 2,
  "shelter": "souhaite",
  "sun": "plein",
  "indoorWeeks": 4
 },
 "pois": {
  "companions": [
   "carotte",
   "radis",
   "navet",
   "salade",
   "concombre",
   "mais-doux",
   "menthe"
  ],
  "antagonists": [
   "oignon",
   "ail",
   "echalote",
   "poireau",
   "cebette"
  ],
  "yieldKg": 0.15,
  "shelter": "indifferent",
  "sun": "plein",
  "rowCm": 40
 },
 "pois-mange-tout": {
  "companions": [
   "carotte",
   "radis",
   "navet",
   "salade",
   "concombre",
   "mais-doux"
  ],
  "antagonists": [
   "oignon",
   "ail",
   "echalote",
   "poireau",
   "cebette"
  ],
  "yieldKg": 0.2,
  "shelter": "indifferent",
  "sun": "plein",
  "rowCm": 40
 },
 "haricot-grimpant": {
  "companions": [
   "mais-doux",
   "carotte",
   "concombre",
   "courgette",
   "salade",
   "fraise",
   "pomme-de-terre",
   "tournesol",
   "capucine"
  ],
  "antagonists": [
   "oignon",
   "ail",
   "echalote",
   "poireau",
   "poivron",
   "fenouil",
   "betterave"
  ],
  "yieldKg": 0.4,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "feve": {
  "companions": [
   "pomme-de-terre",
   "carotte",
   "salade",
   "mais-doux",
   "epinard"
  ],
  "antagonists": [
   "ail",
   "oignon",
   "echalote",
   "poireau",
   "fenouil"
  ],
  "yieldKg": 0.25,
  "shelter": "indifferent",
  "sun": "plein",
  "rowCm": 40
 },
 "epinard": {
  "companions": [
   "fraise",
   "feve",
   "chou",
   "radis",
   "pois"
  ],
  "antagonists": [],
  "yieldKg": 0.3,
  "shelter": "indifferent",
  "sun": "mi-ombre",
  "rowCm": 25
 },
 "mache": {
  "companions": [
   "fraise",
   "poireau",
   "oignon",
   "carotte"
  ],
  "antagonists": [],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "mi-ombre",
  "rowCm": 15
 },
 "roquette": {
  "companions": [
   "salade",
   "radis",
   "carotte",
   "betterave"
  ],
  "antagonists": [],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "mi-ombre",
  "rowCm": 15
 },
 "blette": {
  "companions": [
   "oignon",
   "chou",
   "haricot",
   "chou-fleur",
   "brocoli"
  ],
  "antagonists": [
   "betterave",
   "pomme-de-terre"
  ],
  "yieldKg": 0.6,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 3
 },
 "chicoree": {
  "companions": [
   "poireau",
   "fenouil",
   "carotte",
   "tomate"
  ],
  "antagonists": [],
  "yieldKg": 0.4,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 4
 },
 "scarole": {
  "companions": [
   "poireau",
   "fenouil",
   "carotte",
   "tomate"
  ],
  "antagonists": [],
  "yieldKg": 0.4,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 4
 },
 "laitue-romaine": {
  "companions": [
   "carotte",
   "radis",
   "fraise",
   "poireau",
   "oignon",
   "concombre",
   "tomate",
   "ail"
  ],
  "antagonists": [],
  "yieldKg": 0.35,
  "shelter": "indifferent",
  "sun": "mi-ombre",
  "indoorWeeks": 4
 },
 "mesclun": {
  "companions": [
   "carotte",
   "radis",
   "fraise",
   "poireau",
   "oignon"
  ],
  "antagonists": [],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "mi-ombre",
  "rowCm": 15
 },
 "pak-choi": {
  "companions": [
   "salade",
   "oignon",
   "carotte",
   "radis",
   "aneth"
  ],
  "antagonists": [
   "fraise"
  ],
  "yieldKg": 0.3,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 4
 },
 "endive": {
  "companions": [
   "carotte",
   "poireau",
   "tomate"
  ],
  "antagonists": [],
  "yieldKg": 0.2,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "pourpier": {
  "companions": [
   "tomate",
   "poivron",
   "aubergine",
   "courgette"
  ],
  "antagonists": [],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "oseille": {
  "companions": [
   "fraise",
   "poireau",
   "laitue-romaine"
  ],
  "antagonists": [
   "pois",
   "haricot"
  ],
  "yieldKg": 0.2,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "celeri-branche": {
  "companions": [
   "poireau",
   "tomate",
   "haricot",
   "chou",
   "chou-fleur",
   "brocoli"
  ],
  "antagonists": [
   "pomme-de-terre",
   "mais-doux"
  ],
  "yieldKg": 0.4,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 8
 },
 "fenouil": {
  "companions": [
   "aneth",
   "pourpier"
  ],
  "antagonists": [
   "tomate",
   "haricot",
   "haricot-grimpant",
   "pois",
   "chou",
   "carotte",
   "salade",
   "poivron",
   "aubergine",
   "piment"
  ],
  "yieldKg": 0.3,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "rhubarbe": {
  "companions": [
   "fraise",
   "chou",
   "chou-fleur",
   "brocoli"
  ],
  "antagonists": [],
  "yieldKg": 1.5,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "artichaut": {
  "companions": [
   "feve",
   "pois",
   "salade"
  ],
  "antagonists": [],
  "yieldKg": 1,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "asperge": {
  "companions": [
   "persil",
   "basilic",
   "tomate",
   "coriandre"
  ],
  "antagonists": [
   "oignon",
   "ail",
   "echalote"
  ],
  "yieldKg": 0.3,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "chou-fleur": {
  "companions": [
   "salade",
   "oignon",
   "haricot",
   "celeri-branche",
   "betterave",
   "pomme-de-terre"
  ],
  "antagonists": [
   "tomate",
   "fraise",
   "ail"
  ],
  "yieldKg": 0.7,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 5
 },
 "brocoli": {
  "companions": [
   "salade",
   "oignon",
   "celeri-branche",
   "betterave",
   "pomme-de-terre"
  ],
  "antagonists": [
   "tomate",
   "fraise",
   "ail"
  ],
  "yieldKg": 0.6,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 5
 },
 "chou-rave": {
  "companions": [
   "salade",
   "betterave",
   "oignon",
   "celeri-branche"
  ],
  "antagonists": [
   "tomate",
   "fraise",
   "haricot"
  ],
  "yieldKg": 0.4,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 4
 },
 "chou-bruxelles": {
  "companions": [
   "salade",
   "celeri-branche",
   "oignon",
   "pomme-de-terre"
  ],
  "antagonists": [
   "tomate",
   "fraise",
   "ail"
  ],
  "yieldKg": 0.8,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 6
 },
 "chou-frise": {
  "companions": [
   "salade",
   "oignon",
   "betterave",
   "celeri-branche"
  ],
  "antagonists": [
   "tomate",
   "fraise",
   "ail"
  ],
  "yieldKg": 0.8,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 6
 },
 "chou-rouge": {
  "companions": [
   "salade",
   "oignon",
   "betterave",
   "celeri-branche",
   "haricot"
  ],
  "antagonists": [
   "tomate",
   "fraise",
   "ail"
  ],
  "yieldKg": 1.2,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 5
 },
 "betterave": {
  "companions": [
   "oignon",
   "chou-rave",
   "salade",
   "ail",
   "navet",
   "echalote"
  ],
  "antagonists": [
   "haricot-grimpant",
   "blette",
   "mais-doux"
  ],
  "yieldKg": 0.25,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "navet": {
  "companions": [
   "pois",
   "salade",
   "radis",
   "oignon",
   "ail"
  ],
  "antagonists": [
   "pomme-de-terre",
   "chou"
  ],
  "yieldKg": 0.2,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "panais": {
  "companions": [
   "radis",
   "ail",
   "oignon",
   "salade",
   "poireau"
  ],
  "antagonists": [],
  "yieldKg": 0.3,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "celeri-rave": {
  "companions": [
   "poireau",
   "tomate",
   "haricot",
   "chou",
   "chou-fleur",
   "brocoli"
  ],
  "antagonists": [
   "pomme-de-terre",
   "mais-doux"
  ],
  "yieldKg": 0.5,
  "shelter": "indifferent",
  "sun": "plein",
  "indoorWeeks": 8
 },
 "radis-noir": {
  "companions": [
   "salade",
   "carotte",
   "pois",
   "navet"
  ],
  "antagonists": [
   "chou"
  ],
  "yieldKg": 0.2,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "salsifis": {
  "companions": [
   "oignon",
   "poireau",
   "carotte"
  ],
  "antagonists": [],
  "yieldKg": 0.15,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "rutabaga": {
  "companions": [
   "pois",
   "salade",
   "oignon"
  ],
  "antagonists": [
   "pomme-de-terre",
   "fraise"
  ],
  "yieldKg": 0.5,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "topinambour": {
  "companions": [
   "haricot",
   "pois"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 0.8,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "patate-douce": {
  "companions": [
   "haricot",
   "aneth",
   "capucine"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 0.5,
  "shelter": "souhaite",
  "sun": "plein",
  "indoorWeeks": 8
 },
 "raifort": {
  "companions": [
   "pomme-de-terre",
   "haricot"
  ],
  "antagonists": [],
  "yieldKg": 0.5,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "ail": {
  "companions": [
   "carotte",
   "tomate",
   "fraise",
   "betterave",
   "salade",
   "laitue-romaine",
   "pomme-de-terre"
  ],
  "antagonists": [
   "haricot",
   "haricot-grimpant",
   "pois",
   "feve",
   "chou",
   "asperge"
  ],
  "yieldKg": 0.04,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "echalote": {
  "companions": [
   "carotte",
   "tomate",
   "fraise",
   "betterave",
   "salade"
  ],
  "antagonists": [
   "haricot",
   "haricot-grimpant",
   "pois",
   "feve",
   "asperge"
  ],
  "yieldKg": 0.12,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "cebette": {
  "companions": [
   "carotte",
   "salade",
   "tomate",
   "fraise",
   "betterave"
  ],
  "antagonists": [
   "haricot",
   "pois",
   "feve",
   "asperge"
  ],
  "yieldKg": 0.03,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "ciboulette": {
  "companions": [
   "carotte",
   "tomate",
   "fraise",
   "salade",
   "pomme-de-terre"
  ],
  "antagonists": [
   "haricot",
   "pois"
  ],
  "yieldKg": 0.05,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "persil": {
  "companions": [
   "tomate",
   "asperge",
   "radis",
   "poireau",
   "pois"
  ],
  "antagonists": [
   "salade"
  ],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "coriandre": {
  "companions": [
   "pois",
   "epinard",
   "aneth"
  ],
  "antagonists": [
   "fenouil"
  ],
  "yieldKg": 0.05,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "cerfeuil": {
  "companions": [
   "radis",
   "salade",
   "carotte"
  ],
  "antagonists": [],
  "yieldKg": 0.04,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "aneth": {
  "companions": [
   "concombre",
   "cornichon",
   "chou",
   "salade",
   "pak-choi",
   "pomme-de-terre"
  ],
  "antagonists": [
   "carotte",
   "fenouil",
   "tomate"
  ],
  "yieldKg": 0.05,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "menthe": {
  "companions": [
   "chou",
   "chou-fleur",
   "tomate",
   "pois"
  ],
  "antagonists": [
   "persil"
  ],
  "yieldKg": 0.2,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "thym": {
  "companions": [
   "chou",
   "aubergine",
   "tomate",
   "fraise"
  ],
  "antagonists": [],
  "yieldKg": 0.05,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "romarin": {
  "companions": [
   "carotte",
   "chou",
   "haricot",
   "sauge"
  ],
  "antagonists": [],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "sauge": {
  "companions": [
   "carotte",
   "chou",
   "romarin",
   "fraise",
   "tomate"
  ],
  "antagonists": [
   "concombre"
  ],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "origan": {
  "companions": [
   "tomate",
   "poivron",
   "courgette",
   "aubergine"
  ],
  "antagonists": [],
  "yieldKg": 0.05,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "estragon": {
  "companions": [
   "aubergine",
   "tomate"
  ],
  "antagonists": [],
  "yieldKg": 0.05,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "sarriette": {
  "companions": [
   "haricot",
   "haricot-grimpant",
   "oignon"
  ],
  "antagonists": [],
  "yieldKg": 0.05,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "melisse": {
  "companions": [
   "tomate",
   "courgette"
  ],
  "antagonists": [],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "lavande": {
  "companions": [
   "romarin",
   "thym",
   "sauge"
  ],
  "antagonists": [],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "capucine": {
  "companions": [
   "courgette",
   "courge-butternut",
   "potimarron",
   "potiron",
   "tomate",
   "radis",
   "pommier"
  ],
  "antagonists": [],
  "yieldKg": 0.05,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "souci": {
  "companions": [
   "tomate",
   "pomme-de-terre",
   "chou",
   "courgette"
  ],
  "antagonists": [],
  "yieldKg": 0.02,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "tagete": {
  "companions": [
   "tomate",
   "aubergine",
   "poivron",
   "pomme-de-terre"
  ],
  "antagonists": [],
  "yieldKg": 0.02,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "bourrache": {
  "companions": [
   "fraise",
   "tomate",
   "courgette",
   "chou",
   "courge-butternut"
  ],
  "antagonists": [],
  "yieldKg": 0.05,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "tournesol": {
  "companions": [
   "mais-doux",
   "haricot-grimpant",
   "concombre",
   "courgette"
  ],
  "antagonists": [
   "pomme-de-terre"
  ],
  "yieldKg": 0.1,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "groseillier": {
  "companions": [
   "ail",
   "oignon"
  ],
  "antagonists": [],
  "yieldKg": 2,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "cassissier": {
  "companions": [
   "ail",
   "oignon"
  ],
  "antagonists": [],
  "yieldKg": 2.5,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "groseillier-maquereau": {
  "companions": [
   "ail",
   "oignon"
  ],
  "antagonists": [],
  "yieldKg": 2,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "myrtillier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 2,
  "shelter": "indifferent",
  "sun": "mi-ombre"
 },
 "murier-ronce": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 3,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "abricotier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 25,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "cognassier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 20,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "neflier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 15,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "amandier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 5,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "noisetier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 5,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "noyer": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 20,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "chataignier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 25,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "olivier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 15,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "murier-arbre": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 20,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "kaki": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 40,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "citronnier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 20,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "oranger": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 30,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "grenadier": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 10,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "kiwi": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 20,
  "shelter": "indifferent",
  "sun": "plein"
 },
 "vigne": {
  "companions": [],
  "antagonists": [],
  "yieldKg": 6,
  "shelter": "indifferent",
  "sun": "plein"
 }
};
