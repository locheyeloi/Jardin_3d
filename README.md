# Jardin 3D

Application web (PWA) pour modéliser son jardin à **échelle réelle** (1 unité 3D = 1 m), le visualiser en 2D/3D et le consulter sur iPhone, hors ligne.

React + TypeScript + Vite + Three.js (`@react-three/fiber`, `@react-three/drei`) + Tailwind + `vite-plugin-pwa`.

## Lancer

```bash
npm install
npm run dev        # http://localhost:5173 (accessible sur le réseau local)
npm run build      # build de production dans dist/
```

## Arborescence

```
src/
  types.ts                 schéma JSON (Garden / Terrain / Structure / Plant)
  store.ts                 état métier + UI (zustand), historique annuler/rétablir, sauvegarde auto (localStorage)
  config/
    catalog.json           catalogue de plantes (éditable) ; "glb" optionnel pour un modèle réel
    catalog.ts             accès au catalogue
    structures.ts          dimensions par défaut / limites des structures
  data/exampleGarden.ts    jardin d'exemple 10 m × 6 m
  lib/
    geometry.ts            rotations, point-dans-rectangle, chevauchement (SAT), hauteur de support
    placements.ts          plants -> positions 3D (Y auto) + détection de surcharge
    io.ts                  validation, export / import JSON
    exportUsdz.ts          export AR Quick Look (.usdz)
  three/                   rendu uniquement (aucune donnée métier)
    Scene.tsx              Canvas, caméras 2D/3D, outils, glisser-déposer
    Terrain.tsx            sol, grille, cotes
    StructureModels.tsx    tunnel, serre verre, couche, planche (paramétriques)
    plantModels.ts         modèles low-poly procéduraux
    Plants.tsx             InstancedMesh par espèce, disques d'encombrement, sélection
  ui/                      barre haute, barre basse, tiroirs, panneau de propriétés
public/icons, vite.config.ts (manifest PWA + service worker)
```

## Schéma JSON

```jsonc
{
  "version": 1,
  "name": "Mon jardin",
  "terrain": { "width": 10, "length": 6,            // mètres (x, z) ; origine = coin nord-ouest
               "vertices": [[0,0],[10,0],[10,6],[0,6]],   // optionnel : terrain polygonal
               "background": null },                       // réservé : fond de plan calibré
  "structures": [
    { "id": "st-tunnel", "type": "tunnel",          // tunnel | glasshouse | coldframe | bed
      "name": "Tunnel tomates",
      "x": 2, "z": 3, "rotation": 0,                // centre en m, rotation en degrés
      "width": 3, "length": 4.5, "height": 1.9,     // m
      "open": false }
  ],
  "plants": [
    { "id": "p1", "type": "tomate",                 // clé de config/catalog.json
      "x": 1.55, "z": 1.2,                          // position monde en m
      "growth": 0.75,                               // 0 = semis, 1 = maturité
      "parentId": "st-tunnel" }                     // structure contenant (null = pleine terre)
  ]
}
```
La hauteur Y d'un plant est calculée à l'affichage selon sa structure (planche, couche, serre, sol).

## Utilisation

- **Haut** : 2D/3D, bâches (normales → rayons X → masquées), grille, étiquettes/cotes, disques d'encombrement, recentrer, export/import JSON, menu.
- **Bas** : Sélection, Structure (ajout), Plante / rangée, Terrain & réglages.
- **Sélection** : toucher un élément, puis le **faire glisser** pour le déplacer. Le panneau permet de régler cotes, position, rotation, croissance, dupliquer, supprimer.
- **Rangée** : choisir une plante, mode « Rangée », toucher le point de départ puis d'arrivée (espacement en cm, nombre ou auto).
- Chevauchement de structures : contour rouge + bandeau d'avertissement.
- **Ajouter une plante** : ajouter une entrée dans `src/config/catalog.json`. Pour un modèle `.glb`, déposer le fichier dans `public/models/` et renseigner `"glb": "models/mon_plant.glb"`.

## Module agronomique (inspiré de Garden Connect)

Bouton **Agro** (barre du bas) : Aujourd'hui · Météo · Calendrier · Carnet · Bilans · Réglages. Commencez par **Réglages → emplacement du jardin**.

| Fonction | Réalisation |
|---|---|
| Localisation + météo hyperlocale à 7 jours | Open-Meteo (gratuit, sans clé), mise en cache hors ligne, rafraîchie à l'ouverture (> 3 h) |
| 10 ans d'archives météo | Open-Meteo Archive, mise en cache 60 jours : calendrier, records |
| Alertes gel / chaleur / pluie / vent / neige à 7 jours | seuils personnalisables |
| Bilan hydrique FAO-56 par zone, sans capteur | ET₀ + coefficient cultural + réserve utile du sol ; recommandation en mm et litres ; recalibré par l'arrosage coché ou une mesure d'humidité saisie au carnet |
| Maladies (7 modèles) | publiés : Hutton (mildiou), TOMCAST (alternariose), Mills (tavelure) ; règles simplifiées signalées : botrytis, oïdium, alliacées, Bremia |
| Ravageurs en degrés-jours (10 espèces) | seuils Univ. Wisconsin convertis en °C ; « indicatif » = ordre de grandeur |
| Croissance par degrés-jours | Réglages → croissance automatique : pilote le stade à partir de `datePlantation` |
| Calendrier de plantation à votre adresse | simulation sur 10 ans, fenêtre retenue si récolte atteinte ≥ 8 années sur 10 |
| Climat sous abri | décalage de température estimé, pluie supprimée, voile de protection |
| Tâches dynamiques par type d'action | arroser, protéger, surveiller, récolter, semer ; recalculées dès qu'une tâche est cochée ; reportées selon vos jours disponibles |
| Carnet de jardin, bilans mensuels / annuels | récoltes, eau apportée et économisée (estimation), score, records |
| Score de santé 0-100 | moyenne et minimum de 4 sous-indicateurs (eau, météo, maladies, diversité) |
| Calques 3D | Eau (sol brun sec → bleu humide) et Risques (halos et badges 💧 🦠 🐛 ❄️ 🔥) |

Non reproduit : capteurs Gardena / Netatmo (comptes cloud, hors portée d'une app sans serveur) – remplacés par la saisie manuelle d'une mesure d'humidité ; partage multi-utilisateurs (export/import JSON à la place) ; notifications push.
Les paramètres agronomiques de `catalog.json` sont **indicatifs** et modifiables. Test du moteur sans réseau : `npm test`.

Schéma : `terrain.localisation {lat,lon}`, `structures[].metaAgro {typeSol, exposition, sousAbri, modeArrosage, voileProtection}`, `plants[].datePlantation`, `journal[]`. L'import accepte aussi les clés françaises du rapport (`espece`, `stade`, `zoneId`, `largeur`…).

## Déploiement gratuit

### GitHub Pages
1. Créez un dépôt GitHub et poussez ce dossier sur la branche `main`.
2. Dépôt → Settings → Pages → Source : **GitHub Actions**.
3. Le workflow `.github/workflows/deploy.yml` construit et publie. L'adresse est `https://<utilisateur>.github.io/<depot>/`.

### Vercel
1. vercel.com → Add New Project → importez le dépôt (preset Vite détecté). Deploy.

### Netlify
1. app.netlify.com → Add new site → Import from Git (ou glissez le dossier `dist/` après `npm run build`).

## Installer sur l'iPhone
1. Ouvrez l'adresse HTTPS du site dans **Safari**.
2. Bouton Partager → **Sur l'écran d'accueil** → Ajouter.
3. Lancez l'icône « Jardin 3D » : plein écran, fonctionne hors ligne après la première ouverture.
4. Transférez un plan PC → iPhone : **Exporter JSON**, envoyez-vous le fichier (AirDrop, mail, iCloud), puis **Importer JSON**.

## AR Quick Look (bonus)
Menu → « Export AR .usdz » : sur iPhone, Quick Look s'ouvre et permet de poser le jardin à l'échelle 1:1.


## Navigation (4 onglets)
- **Aujourd'hui** : modèle 3D du jardin (calques Eau/Risques, 2D/3D, bouton « Éditer le jardin » qui ouvre l'éditeur plein écran), tâches du jour, météo.
- **Suivi** : météo, humidité du sol, maladies et ravageurs par zone, aide à la décision (irrigation, maladies, ravageurs, calendrier), bilans.
- **Cultures** : liste par zone, récoltes prévues, ajout d'une culture (placement automatique), plantes à planifier.
- **Jardin** : emplacement, fiabilité des conseils, réglages par zone (sol, arrosage, exposition, voile), alertes, partage JSON.
- Bouton **Déclarer** : carnet (arrosage, récolte, mesure d'humidité…).

## Planification et optimiseur

- **Cultures → Planning** : plan de la saison (semis sous abri + mise en place, successions), rotation des cultures par zone (historique + famille à éviter), associations bonnes/mauvaises, planificateur de besoins (nombre de plants pour une récolte visée).
- **Jardin → ✨ Optimiser le jardin** : indiquez vos cultures et quantités ; l'app propose une disposition (structures + plantes) en respectant espacements, abris, hauteur/ombre, voisinages et rotation. Aperçu avant/après, score, « Appliquer » (annulable).
- Règles dans `src/config/rules.ts` (indicatives, traditionnelles). Sans emplacement renseigné, les dates sont approximatives (mois par défaut).
- Tests : `npm test`.

## Catalogue des cultures (112 entrées)

`src/config/catalog.json` : légumes-fruits, cucurbitacées, légumes-feuilles, choux, racines et tubercules, ail/oignons/poireaux, légumineuses, aromatiques, fleurs utiles, petits fruits, céréales (maïs, tournesol), arbres fruitiers et vigne (zone Verger).
- Chaque fiche porte `group`, `family`, les paramètres agro (degrés-jours, gel, chaleur, kc, racines) et `model` : un des modèles 3D génériques (`a_leaf`, `a_head`, `a_root`, `a_allium`, `a_bush`, `a_stake`, `a_cucurbit`, `a_herb`, `a_stalk`, `a_cane`, `a_tree`, `a_vine`) paramétré par la couleur (`color`), le feuillage (`leaf`), la hauteur et l'espacement, ou un modèle dédié.
- Associations, rendements, semis sous abri : `src/config/rules.more.ts` (symétrisées automatiquement dans `rules.ts`).
- Ajouter une culture = une entrée dans `catalog.json` (+ une règle facultative). `npm test` vérifie la cohérence du catalogue.
- Valeurs agronomiques indicatives (ordres de grandeur) : à ajuster selon votre variété et votre région.

## Modèles agronomiques avancés (`src/agronomy/`) et leurs sources

Ce qui est implémenté, avec la documentation qui le justifie. Tout est calculé dans le navigateur, sans capteur.

- **Double coefficient cultural + paillage** (`src/agro/water.ts`) : ETc = (Ks·Kcb + Ke)·ET₀, Ke limité par l'état de séchage de la couche superficielle (TEW, REW, fw), réduit par un paillage.
- **Degrés-jours plafonnés** (`gdd.ts`) ; **température du sol à 10 cm** (moyenne glissante de 11 jours).
- **Soleil et ombrage** (`solar.ts`, `shade.ts`) : position NOAA, rayonnement estimé (Hargreaves, sans capteur), lancer de rayons contre structures et plants plus hauts ; heures de soleil direct comparées aux besoins des cultures.
- **Abris** (`thermal.ts`) : bilan thermique à un nœud (air + sol superficiel) avec U, transmission et ventilation issus de la littérature ; remplace l'ancien décalage fixe.
- **Excès d'eau** : alerte d'asphyxie racinaire après 3 jours (vigilance) puis 6 jours (élevé) de sol saturé.
- **Maladies** : conseils d'arrosage au pied et d'aération des plants serrés.

**Non implémenté faute de documentation solide** : recalibrage automatique des seuils par les retours « symptôme observé / RAS », jauge de réserve organique par rotation, effet quantitatif de l'ombre sur l'ET₀ et la croissance. Paramètres non publiés (capacité du sol, ventilation ouverte) : valeurs prises dans les plages de la littérature, à valider sur votre abri.

### Sources

- [FAO-56, chapitre 7 : coefficient cultural dual (Kcb + Ke), équations 69 à 78, tableaux 19 et 20](https://www.fao.org/3/x0490e/x0490e0c.htm) : Bilan hydrique à double coefficient (transpiration Kcb + évaporation du sol Ke, TEW, REW, few)
- [FAO-56, chapitre 10 : effets des paillages sur Kc](https://www.fao.org/3/x0490e/x0490e0g.htm) : Réduction de Ke par un paillage (≈ 5 % par tranche de 10 % de surface couverte ; paillage plastique : 50 à 80 % d\'évaporation en moins)
- [Oregon State / IPPC : méthodes de degrés-jours (moyenne simple avec coupure horizontale)](https://hopper.science.oregonstate.edu/CalcMethods.html) : Degrés-jours plafonnés (Tmax bornée au seuil haut, Tmin relevée au seuil bas)
- [UC IPM : concepts des degrés-jours (seuil supérieur et coupure horizontale)](https://ipm.ucanr.edu/WEATHER/ddconcepts.html) : Justification du seuil supérieur et de la coupure horizontale
- [NOAA GML : équations de position du soleil (d\'après Meeus, Astronomical Algorithms)](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) : Déclinaison, angle horaire, élévation et azimut du soleil
- [FAO-56, chapitre 3 : rayonnement extraterrestre Ra et estimation de Rs par la méthode de Hargreaves (éq. 21 et 50)](https://www.fao.org/3/x0490E/x0490e07.htm) : Rayonnement solaire journalier estimé à partir de Tmin / Tmax (sans capteur)
- [Iowa State University Extension : combien de soleil pour un potager (6 h ; légumes-feuilles 3 à 4 h)](https://yardandgarden.extension.iastate.edu/faq/which-vegetables-will-grow-partial-shade) : Seuils d\'ensoleillement par type de culture
- [University of Saskatchewan : définition plein soleil / mi-ombre / ombre (en heures de soleil direct)](https://gardening.usask.ca/articles-and-lists/articles-how-to/assess-sunlight.php) : Classes d\'ensoleillement (≥ 6 h, 4 à 6 h, 2 à 4 h, < 2 h)
- [Modèle de serre à capacité thermique globale (lumped capacitance), Information Processing in Agriculture, 2024](https://doaj.org/article/08ae81a0478d46eca26389e44be02c34) : Structure du bilan thermique à un nœud de l\'abri
- [ASAE EP406 : chauffage, ventilation et refroidissement des serres (tableau 1 : coefficients U ; tableau 2 : infiltration)](https://ceac.arizona.edu/sites/default/files/ASAE%20-.pdf) : Coefficient de déperdition U (plastique simple 6,2 W/m²K, verre simple 6,2) et infiltration
- [University of Georgia B792 : serres, chauffage, ventilation et refroidissement](https://fieldreport.caes.uga.edu/publications/B792/) : Taux de renouvellement d\'air (infiltration 0,5 à 1 vol/h ; été : 1 volume par minute)
- [University of Arkansas, Greenhouse Management : transmission lumineuse des couvertures](https://greenhouse.hosted.uark.edu/Unit03/Printer_Friendly.html) : Transmission : polyéthylène simple 85 à 87 %, verre simple 88 à 94 %
- [Capacité calorifique volumique des sols (1,1 à 3,5 MJ m⁻³ K⁻¹ selon humidité et densité)](https://agris.fao.org/search/en/records/65dff4614c5aef494fe712b0) : Inertie thermique du sol dans le modèle d\'abri
- [Oklahoma State, Rain or Shine : profondeur d\'amortissement de l\'onde thermique journalière du sol (≈ 12 cm)](https://open.library.okstate.edu/rainorshine/chapter/13-4-sub-surface-soil-temperatures/) : Épaisseur de sol participant au stockage de chaleur sur 24 h
- [Zheng et al. : température du sol à 10 cm estimée par une moyenne glissante de 11 jours de la température de l\'air](https://core.ac.uk/download/267582121.pdf) : Température du sol estimée (levée des semis)
- [Frontiers in Plant Science : saturation du sol, hypoxie racinaire et pertes de rendement (moins de 3 à 6 jours : pertes mineures ; plus de 2 semaines : 50 % et plus)](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2026.1927738/full) : Seuils de l\'alerte d\'asphyxie racinaire
- [UF/IFAS : limiter les dégâts d\'inondation sur les cultures légumières (les plants meurent en 2 à 3 jours de sol noyé)](https://ask.ifas.ufl.edu/publication/ss425) : Gravité de l\'asphyxie racinaire des légumes
- [Rao et Li, HortTechnology 2003 : gestion des effets de l\'inondation sur les légumes (buttes, planches surélevées)](https://journals.ashs.org/downloadpdf/view/journals/horttech/13/4/article-p610.pdf) : Conseils de drainage et sensibilité des légumes
- [University of Florida IFAS : durée d\'humectation foliaire (pluie, rosée, irrigation par aspersion)](https://ask.ifas.ufl.edu/publication/ae538) : L\'irrigation sur le feuillage prolonge l\'humectation : conseil goutte-à-goutte
- [Cappaert et Powelson (1990) : densité du couvert, microclimat et pourriture aérienne de la pomme de terre](https://agris.fao.org/search/fr/records/65de5b230f3e94b9e5ce36e7) : Plants serrés : humectation plus longue, maladie plus précoce
- [Alabama Cooperative Extension : l\'espacement des plants, outil de lutte contre les maladies](https://www.aces.edu/blog/topics/gardening/plant-spacings-role-in-disease-control/) : Conseil d\'aération des cultures denses
- [University of Minnesota Extension : associations de plantes au potager (pratiques étayées par la recherche)](https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/companion-planting-in-home-gardens) : Matrice d\'associations (les effets réels varient : à voir comme des indications)

## Rendu 3D réaliste

- **Plantes** (`src/three/plantParts.ts`, `plantModels.ts`) : feuilles courbées avec nervure, bords ondulés et dégradé base → pointe ; feuilles composées (tomate, pomme de terre, framboisier) ; tiges effilées ; fruits lisses et brillants avec calice (tomate, poivron, fraise en cône) ; houppiers d'arbres en masses irrégulières recouvertes de feuilles ; fleurs. Les 112 cultures passent par ces primitives.
- **Variation** : chaque plant a sa propre taille, inclinaison et teinte (stable d'une session à l'autre).
- **Matériau** : PBR avec brillance par sommet (fruits lustrés, feuilles mates), ombres douces 2048 px, reflets d'un environnement de studio généré localement (aucun réseau).
- **Décor** (`look.ts`) : textures procédurales de terre, d'herbe, de bois et de paille ; ciel en dégradé ; touffes d'herbe autour du terrain ; bois texturé pour planches et châssis ; bâche et verre réfléchissants. Le paillage choisi dans l'onglet Jardin se voit au sol (paille ou bâche noire).
- **Budget** : 5 100 sommets par plant en moyenne, 16 000 au maximum (arbres), rendu en instances.
- **Contrôle visuel (dev)** : `npm run dev` puis `/gallery.html?ids=tomate,salade&cam=0,1,2.5&tgt=0,0.5,0` affiche des plantes en gros plan (page absente du build).

## Lot 1 de la feuille de route (fiabilité)
- **Météo robuste** : validation de chaque valeur Open-Meteo (null, NaN, valeurs aberrantes rejetés), une nouvelle tentative en cas d'échec réseau, cache relu avec contrôle.
- **Rayonnement solaire réel** (`shortwave_radiation_sum`) utilisé par le modèle thermique sous abri ; Hargreaves reste le repli.
- **Modèle Météo-France** (AROME/ARPEGE) pour les 4 premiers jours en France métropolitaine, avec repli silencieux sur le modèle par défaut. Non testé en direct depuis l'environnement de développement (réseau bloqué) : à valider sur l'appareil.
- **Données** : `navigator.storage.persist()`, version de format (`SCHEMA_VERSION`) avec migrations séquentielles, mise de côté des données illisibles (`jardin3d:garden:v1:backup`), rappel d'export JSON (plus de 14 jours) et ancienneté du dernier export.
- **Badges de confiance** « Modèle publié » / « Indicatif » sur chaque maladie et ravageur.
- **Biofix** des ravageurs : date de 1re observation ou capture, qui recale le cumul de degrés-jours sur le seuil du 1er stade (UC IPM, Univ. du Wisconsin).
- `restYears` centralisé dans `config/rules.ts`. Tests : `scripts/test-lot1.ts`.

## Lot 2 : cycle de vie et saisie terrain
- **Fin de culture / échec de levée** (panneau d'une plante, ou sélection multiple) : la plante quitte la scène 3D et les calculs, est conservée dans `garden.archive` (annulable) et inscrite au carnet. Une culture terminée compte pour la rotation des familles ; un échec de levée non. Liste « Cultures terminées » dans Cultures > Récoltes.
- **Test de la poignée** (carnet > mesure d'humidité) : 5 états converti en % d'humidité volumique avec la capacité au champ et le point de flétrissement du sol de la zone (USDA NRCS, Program Aid 1619). Précision d'environ une classe.
- Mesure : `computeAgro()` prend environ 26 ms pour 182 plants et 43 ms pour 910 plants (machine de développement, hors calendrier climatique mis en cache). Un Web Worker n'est donc pas justifié pour l'instant.

## Lot 3 : précocité et calendrier
- **Variété et précocité** (panneau d'une plante) : précoce (≈ −15 % de degrés-jours jusqu'à maturité), mi-saison, tardive (≈ +15 %). Ordre de grandeur indicatif, sans source chiffrée : à ajuster d'après vos observations. Évite de dupliquer les fiches du catalogue.
- **Export calendrier `.ics`** (onglet Jardin > Données) : lignes du planning à venir + récoltes estimées, événements sur la journée, via la feuille de partage iOS (s'ouvre dans Calendrier). Pas de notifications push : le calendrier d'iOS fait office de rappel.

## Lot 4 : semis direct (température du sol)
Onglet Suivi > « Semis direct : le sol est-il assez chaud ? » : température du sol à 10 cm (moyenne de l'air sur 11 jours, déjà utilisée par le moteur), aujourd'hui et dans 7 jours (avec la prévision), comparée au minimum de germination de 39 cultures (tables UF/IFAS, Oregon State, Auburn, Alberta ; valeurs °F converties, valeur la plus prudente quand les tables divergent). Verdicts : semis possible (≥ minimum + 3 °C), limite (≥ minimum), trop froid. Les cultures sans seuil documenté n'ont pas de verdict. Le sol est estimé, pas mesuré, et valable en pleine terre.

## Icônes de cultures
Open Crop Icons (OpenFarm), licence CC0 : https://github.com/openfarmcc/open-crop-icons. 79 fichiers SVG copiés dans `public/crop-icons/` (≈ 660 ko, mis en cache hors ligne), associés à 82 cultures dans `src/lib/cropIcons.ts` (cornichon → concombre, pois mange-tout → pois, etc.). Les 30 autres cultures (mâche, oseille, groseillier, figuier, vigne, capucine…) n'ont pas d'équivalent dans la bibliothèque et gardent leur émoji. Composant `CropIcon` : chargé en `<img>` car les SVG embarquent des classes CSS qui entreraient en collision si on les insérait dans la page. Pour ajouter une icône : copier le SVG et ajouter une ligne dans `CROP_ICON`.

## Audit sécurité et robustesse (30 décembre 2026)
**Corrigé**
- Import JSON : plafonds (5 Mo ; 5 000 plantes, 200 structures, 20 000 entrées de carnet), identifiants uniques et sûrs (noms réservés JavaScript refusés), dates impossibles rejetées, énumérations validées, textes tronqués. Le champ `background`, inutilisé, n'est plus recopié.
- Garde-fou central dans le store (`gardenProblem`) : toute modification produisant un NaN, une valeur infinie ou un dépassement de plafond est refusée avec un message, au lieu de corrompre le jardin et sa sauvegarde. `clamp` ne propage plus NaN.
- Stockage local : réglages, cache météo, cache climat et historique de score sont revalidés à la relecture. Données illisibles ou d'une version future : mises de côté (`jardin3d:garden:v1:backup`), jamais écrasées en silence.
- `getRule` ne lit plus les propriétés héritées d'un objet (`constructor`…) : une culture inconnue ne fait plus planter le calcul de rotation.
- Zones vides : plus de NaN ni -Infinity dans les centres et hauteurs de zone. Le calcul agronomique est protégé (le dernier résultat valide est conservé).
- Pastille Santé : plus de faux « 100 » sans météo.
- `ErrorBoundary` : une erreur d'affichage propose Recharger et une sauvegarde de secours, au lieu d'un écran blanc.
- Politique de sécurité du contenu (CSP) : aucun script externe, connexions limitées à Open-Meteo. En-têtes complémentaires pour Netlify (`public/_headers`). Le décodeur Draco de Google n'est plus chargé (aucun modèle .glb ne l'utilise).
- Tests : `scripts/fuzz.ts` (400 jardins piégés), `scripts/fuzz-store.ts` (3 600 actions aléatoires), contrôles supplémentaires dans `test-lot1.ts`.

**Résiduel, assumé**
- `npm audit` : 0 vulnérabilité. Les 4 alertes modérées (glob / minimatch, chaîne de construction) sont résolues par des `overrides` dans `package.json` (minimatch ≥ 11.0.31, glob ≥ 15). Build et PWA vérifiés après le changement.
- GitHub Pages ne permet pas d'en-têtes HTTP personnalisés : seule la CSP par balise meta s'applique (pas de `frame-ancestors`).
- Les données restent en clair dans le stockage local de l'appareil (pas de compte, pas de serveur). Le JSON exporté n'est pas chiffré.
- Jusqu'à 5 000 plantes : le recalcul prend environ 180 ms sur la machine de développement.
