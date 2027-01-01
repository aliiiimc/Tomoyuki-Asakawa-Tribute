# Endless Tide — a tribute to Tomoyuki Asakawa

> *ゆくえなき夜に* — « vers une nuit sans destination » (1993)

Un hommage interactif à l'album **Endless Tide** de Tomoyuki Asakawa (朝川朋之).
Une seule mer de nuit, rendue en direct avec Three.js, qui change d'âme au fil des
huit morceaux. Le paysage est celui de la pochette : la colline en diagonale, les pins,
la traînée de lumière. Au large, un volcan enneigé, seul sur la mer, répond à Hokusai ;
partout ailleurs l'eau va jusqu'au ciel. De vrais nuages passent devant la lune ou le
soleil, et la mer les reflète.

Sur la même île, à l'abri derrière la colline, un second album : **Dream** (夢, 2002), plus
doux et plus aquatique. Une lagune tiède avec **une saison sur chaque rive**, un hamac, une
harpe posée sur l'eau dont on peut jouer, une barque. On choisit son album à l'entrée, et on
passe de l'un à l'autre à tout moment, à pied ou par le panneau **Albums** (`N`).

Derrière les collines, un sentier descend vers **une autre mer**, blanche et bleue, où l'on
n'entend que les vagues et un peu de vent : la grève blanche (白い渚), faite d'après
*プリオシンの浜辺* (« La plage du Pliocène ») de Ken-ichiro Isoda.

Le concept complet (arc, partition visuelle, direction artistique) est dans
[`docs/concept.md`](docs/concept.md).

## Lancer le site

```bash
npm ci
```

```bash
npm run dev
```

Ouvrir l'URL affichée (http://localhost:5173). Pour une version de production :

```bash
npm run build
```

Le dossier `dist/` est un site statique, à héberger n'importe où (GitHub Pages, Netlify…).
Les tests de relief, de parcours, de collision, de partition et du jardin d'eau se lancent
avec `npm test`.

### Mise en ligne

Le site est fait pour **Cloudflare** (Workers Builds), relié à ce dépôt : dossier racine `/`,
construction `npm run build`, déploiement `npx wrangler deploy`. `wrangler.jsonc` lui dit de
servir `dist`. La version de Node est dans `.node-version`, les en-têtes (dont le droit au MIDI) dans
`public/_headers`. Une fois l'adresse connue, l'écrire dans `src/data/site.js` : les pages qui
intègrent le site y envoient ceux qui veulent jouer au MIDI.

## L'image

Tout est calculé en direct, sans aucune image ni modèle importé :

- **La mer** : houle en huit bandes, rides de vent au pixel, chemin de lumière physique,
  reflets de l'île, du volcan et des nuages, crêtes translucides, lagon et écume.
- **Le ciel** : cumulus volumétriques et cirrus, halo, Voie lactée, étoile filante de temps
  en temps. La lune devient soleil selon l'humeur (`sun`).
- **L'horizon** : un seul cône, à la Fuji, et trois groupes d'îlots bas, sculptés par une
  vraie simulation d'érosion (`npm run bake:mountains`, une dizaine de secondes, résultat
  livré avec le site). Tout le reste, et le sud entier, n'est que la mer.
- **La grève blanche** : un vallon de *susuki* argentés, plus de deux cents mètres de plage, du sable de cristal qui scintille
  grain par grain, un haut-fond du lait au turquoise puis au bleu, des aiguilles de roche
  blanche coiffées de pins, une barque, un bois flotté, des goélands qui s'envolent quand on
  approche, et des pas qui s'impriment dans le sable.
- **L'île** : ombres portées, herbe brin à brin où passent les rafales, pins *kuromatsu*
  en plateaux, grand cerisier en fleur, hydrangéas, falaises, mouettes et pétales au vent.
- **Le jardin d'eau** : une lagune peu profonde dont on voit le fond, lotus et nénuphars,
  iris, saules, cerisier pleureur, érables et ginkgo, pruniers et camélias, une cascade,
  un pont rouge en arc, une grande porte ronde, des carpes, des méduses de lumière la nuit,
  un chat, des hirondelles et des bannières *koinobori*. Tout est modelé en code.
- **Le mouvement** : une caméra qui part et arrive en douceur, un regard et une foulée
  amortis en mode Explore. Le réglage système « réduire les animations » est respecté.
- **La fluidité d'abord** : si la machine peine, la résolution et la densité de l'herbe
  baissent d'elles-mêmes (sauf si `quality` est imposé dans l'URL).
- **Une machine qui reste froide** : soixante images par seconde quand on se déplace, trente
  quand on regarde ou qu'on écoute, et un nombre de pixels plafonné sur les écrans Retina.
  Le panneau du son propose trois images : *Light*, *Balanced* (par défaut) et *Finest*.
  L'herbe, le relief et les fonds marins qu'on ne peut pas voir ne sont pas dessinés.

## L'expérience

- **Deux albums, un seul monde** : *Endless Tide* sur la côte, *Dream* autour de la lagune.
  Chacun a sa lumière, ses plans, ses humeurs, sa partition et ses textes. Qui s'éloigne à
  pied vers l'autre rivage reçoit une invitation à changer de musique.
- **Listen with the album** : le lecteur YouTube joue l'album choisi, et le paysage suit
  la musique en temps réel (humeurs, caméra, titres, murmures). Si la vidéo est
  indisponible, le site bascule tout seul sur le mode sans musique.
- **Le silence de la grève** : en descendant, la météo de l'album s'efface, puis sa musique,
  et tout revient en remontant. On peut s'asseoir sur le bois flotté, lire la plaque de
  porcelaine et chercher trois noix vieilles d'un million d'années.
- **Explore the coast (mode jouable)** : déambuler librement en première personne sur
  une **côte 3D continue** : criques, falaises, jetée, colline aux pins, chemin *Michi*
  (`道`), jardin et maison côtière, jusqu'aux récifs sous-marins. Le relief sur lequel
  on marche est celui que l'on voit. On peut suivre la carte dans **Places** (`P`),
  épingler une direction et rejoindre un lieu à pied, ou s'y rendre directement.
  `V` et le bouton de mode basculent entre **Explore** et **Cinema**.
- **Drift without music** : une mer, du vent, de la pluie et des pas sur le sable/bois/herbe,
  générés (Web Audio), remplacent l'album. Aucun instrument ne joue sans une main : ni harpe,
  ni piano, ni clochette.
- **Interactions** : cliquer ou appuyer sur `R` pour créer un cercle de lumière sur l'eau.
  Un clic ne joue jamais de note, dans aucun des deux albums. Appuyer sur `E` près de la balançoire du jardin pour la pousser ou près
  de la chaise de la chambre pour contempler la mer par la fenêtre.
- **Au jardin d'eau** (`E` près de chaque chose) : s'allonger dans le **hamac** jusqu'à
  s'endormir et se réveiller à une autre saison, **jouer de la harpe** (voir plus bas), dériver en **barque**, prendre
  un **bouquet** et l'offrir à l'eau, mettre une **lanterne** à flot, caresser le **chat**.
- **La harpe** : une harpe de concert, 47 cordes sur six octaves et demie. Les touches
  `1` à `8` jouent huit accords arpégés ; les trois rangées de lettres donnent une corde par
  touche, chaque rangée une octave au-dessus de l'autre ; la souris ou les doigts balaient
  les cordes. Six gammes au choix (les pédales de la vraie
  harpe) ; en changer est silencieux. Le glissando part de la
  dernière corde jouée, court sur une octave, plus loin si on garde `Espace`, et revient. `Échap` pour se lever. Elle ne joue jamais seule et ne sonne que sous la main.
  Le son est calculé corde par corde, partiel par partiel, sans aucun échantillon : point
  d'attaque du doigt, caisse, double extinction, et les autres cordes qui répondent.
- **La harpe au clavier MIDI** (pensé pour l'Akai MPK mini mk3, marche avec les autres) :
  s'asseoir à la harpe et cliquer sur **MIDI**. Les touches jouent leur vraie note (*True
  notes*) ou seulement celles du style choisi (*In the style*), avec la force du doigt ; les
  8 pads jouent les 8 accords, une octave plus haut en banque B ; les potards règlent K1 le
  volume, K2 la brillance, K3 l'écho, K4 la résonance, K5 le style, K6 l'octave ; le joystick
  plie la note. Un potard ne prend la main qu'en passant par la valeur du moment, et ne coupe
  jamais le son. Le bouton clignote et nomme chaque note reçue. *Set pads* apprend où commencent les pads d'un autre réglage. Il faut Chrome,
  Edge ou Firefox (pas Safari), et une page ouverte directement : une page qui l'intègre n'a
  pas le droit d'utiliser le MIDI.
- **Le piano** : un vieux piano droit sous la fenêtre de la maison, face à la mer. `E` pour
  s'asseoir ; deux claviers sous les lettres (`Z`… et `Q`…), la souris, les doigts ou un clavier
  MIDI ; `Espace` tient la pédale. Trois caractères, au choix ou au potard K5 : *Felt*
  (feutre et brume), *Crystal* (clair, un halo à l'octave), *Old dream* (lointain, une vieille
  bande). Calculé touche par touche, sans échantillon : marteau, cordes doublées, une floraison
  qui monte après l'attaque, une grande salle, les autres cordes quand la pédale est tenue.
- **Apprendre un morceau**, à la harpe comme au piano : la prochaine corde ou touche s'éclaire et
  le morceau attend. Une note compte dans n'importe quelle octave et sonne là où elle est écrite.
  *Melody* ou *Both hands*, reprise par passage, *Listen* pour un exemple. Deux morceaux libres de
  droits : la *Gymnopédie n° 1* de Satie (1888) et *Clair de lune* de Debussy (1905), d'après les
  éditions CC0 du projet Mutopia (Evin Robertson, Keith OHara). Pour en ajouter un, un fichier
  dans `src/data/pieces/`.
- **Le train sur la mer** : deux voitures font le tour de l'île sur une voie posée à fleur d'eau,
  1,6 km, une halte au bout de la jetée et une devant la grève blanche. `E` pour monter, `Échap`
  pour descendre à la prochaine halte. À bord, le soir vient et la mer se calme. Hommage au train
  du *Voyage de Chihiro*, redessiné ; silencieux devant la grève blanche, absent du mode Cinema.
- **Morceau 5, *Tayutai*** : une lumière s'approche. Maintenir le clic pour la garder…
  jusqu'à ce qu'il faille la laisser partir.
- **Sound** (icône haut-parleur) : un curseur pour la harpe, la mer, le vent, la pluie, le
  jardin (cascade, oiseaux, grillons) et les pas, plus l'album quand il joue.
  Le réglage est gardé dans le navigateur.
- **Moods** : une boussole de six émotions par album (pour *Endless Tide* : sombre, triste,
  profond, tourmenté, heureux, plein d'espoir) pour façonner le monde à la main.
- **Score** : écouter et marquer « ici c'est tourmenté » à la seconde près. Exporter en
  JSON (« Copy as JSON ») pour l'intégrer définitivement dans `src/data/tracks.js`
  ou `src/data/dream.js`.
- **Leave your tide** : écrire ce que l'album nous a fait. Le message passe pendant le
  dernier morceau (stocké dans le navigateur pour l'instant).
- **About** : l'artiste, l'album, la lignée (Whistler, Debussy, Hokusai), crédits et sources.

### Raccourcis

| Touche | Action |
|---|---|
| V | basculer **Explore** (libre) ↔ **Cinema** (guidé) ; Tab reste disponible pour la navigation au clavier hors verrouillage souris |
| ZQSD / WASD / Flèches | marcher, grimper, nager (en mode Explore) |
| Souris (glisser ou cliquer pour verrouiller) | regarder autour de soi |
| J / L · Page préc. / Page suiv. | orienter le regard au clavier |
| Espace / C (ou Ctrl) | sauter / monter et plonger sous l'eau (Explore) · lecture/pause (Cinema) |
| Shift | marcher plus vite |
| E | interagir (balançoire, siège, belvédère ; hamac, harpe, barque, fleurs, lanterne, chat) |
| À la harpe : 1 à 8 | les accords |
| À la harpe : les 3 rangées de lettres | une corde par touche ; Maj pour jouer plus fort |
| À la harpe : Espace · Retour arrière | glissando · étouffer les cordes |
| À la harpe : ← → · ↑ ↓ | changer de gamme · changer d'octave |
| Échap | se lever (harpe, hamac, barque, siège) |
| Début (Home) | revenir à un point de départ sûr |
| R | lancer un cercle de harpe sur l'eau |
| P · M · N | Places · Moods · Albums |
| S · A | Score · About en mode Cinema (boutons disponibles en mode Explore) |
| 1 … 8 (1 … 5 pour *Dream*) | aller au morceau |
| F | plein écran |

**Sur écran tactile** : joystick pour se déplacer, glisser sur la scène pour
regarder, et commandes à l'écran pour interagir, sauter ou plonger.

### Paramètres d'URL (pratique pour vérifier une scène)

- `?album=dream` : ouvrir le site sur le second album
- `?mode=explore` / `&place=beach|hill|path|garden|room|deep|veranda|maples|stall|harp|cherry|bridge` : démarrer en mode jouable à un lieu précis
- `?t=1960` : démarre directement à 32:40 (mode sans musique, sans écran d'accueil)
- `&still` : fige l'horloge
- `&ui=0` : masque l'interface
- `&mood=storm` / `&shot=vast` / `&shot=garden:swing` / `&shot=water:lotus` : force une humeur ou un plan
- `&quality=low` ou `&quality=high` : force la qualité

## Où modifier quoi

| Fichier | Contenu |
|---|---|
| `src/world/terrain.js` | relief continu jusque sous l'eau, surface de collision, biomes, chemin *Michi* et points de repère |
| `src/world/mountains.js` | le volcan et les îlots à l'horizon : roche, neige, forêts, lumière |
| `tools/bake-mountains.mjs` | l'érosion qui les sculpte ; écrit `src/data/ranges.js` |
| `src/world/whiteShore.js` | la grève blanche : vallon, ligne d'eau, haut-fond, rochers, où commence le silence |
| `src/world/whiteCraft.js`, `gulls.js`, `footprints.js` | ce qu'on y trouve : aiguilles, barque, bois flotté, plantes, goélands, traces de pas |
| `src/world/grassField.js` | l'herbe autour du regard |
| `src/render/*` | nuages, ombres, reflets, adaptation à la machine |
| `src/world/foliage.js`, `botany.js`, `coastalCraft.js` | pins, cerisier, fleurs, jardin et balançoire, jetée, repères et collisions des décors |
| `src/world/house.js`, `atelier.js` | maison côtière, véranda, chambre et objets artisanaux |
| `src/player/`, `src/ui/wayfinder.js` | marche et nage, souris/clavier/tactile, orientation et carte de l'île |
| `src/data/albums.js` | les deux albums : tout ce qui les distingue |
| `src/data/dream.js`, `aboutDream.js` | *Dream* : minutages, partition et textes |
| `src/data/waterMoods.js`, `waterShots.js` | humeurs et plans de caméra du jardin d'eau |
| `src/world/lagoon.js` | le creux de la lagune, ses rives et ses sentiers |
| `src/world/garden*.js`, `harp.js` | le jardin d'eau : plantes, vie, objets, interactions, harpe |
| `src/audio/gardenSound.js` | sons du jardin : cascade, oiseaux, grillons |
| `src/data/tracks.js` | minutages, titres, textes, **partition** (humeurs, plans, murmures) |
| `src/data/moods.js` | le vocabulaire des humeurs (couleurs, soleil ou lune, nuages, vagues, pétales, pluie, neige…) |
| `src/data/shots.js` | les plans de caméra sur l'île unifiée |
| `src/data/content.js` | les textes de la section About |
| `src/scene/*` | mer, écume et profondeur, ciel, météo, lumières, vie marine, mouettes et pétales, photographies et rayons |
| `src/post/post.js` | rendu impressionniste doux, bloom, grain, larmes, flou |
| `src/audio/mix.js` | les curseurs du panneau Sound et leurs valeurs par défaut |
| `src/audio/harpVoice.js` | le son de la harpe, corde par corde, ses gammes et ses accords |
| `src/player/harpist.js`, `src/ui/harpPanel.js` | les mains sur la harpe, le clavier et son panneau |
| `src/player/midi.js` | le clavier MIDI : touches, pads, potards |
| `src/audio/pianoVoice.js`, `src/player/pianist.js`, `src/world/piano.js` | le piano : son, mains, meuble |
| `src/player/lesson.js`, `src/player/teacher.js` | les leçons, sans son ni image, et leur lien avec un instrument |
| `src/world/seaRail.js`, `src/world/seaTrain.js` | la voie, le trajet, les voitures et les haltes |
| `src/data/site.js` | l'adresse du site |
| `src/audio/audio.js` | mer, vent, pluie, train, mélange des instruments, filtre sous-marin et bruits de pas |

## Crédits

Hommage de fan, sans affiliation avec Tomoyuki Asakawa, Eastworld ou Della. La musique n'est
jouée que via le lecteur intégré de YouTube. Aucune pochette n'est reproduite : chaque
scène est une interprétation originale, calculée en direct.

Sources : Discogs (release 11622151), Rate Your Music, Album of The Year, Last.fm,
Wikipédia (ja) « 朝川朋之 », Face Music, Akiyama Music, CDJournal. Pour *Dream* : VGMdb
(album 78561), Della (DLDH-1846), Billboard Japan, CDJournal, Tower Records Japan,
Amazon.co.jp, CDJapan. Pour la grève blanche : We Are Busy Bodies et Tobira Records (réédition
2025 de *Beach of the Pliocene*), et *Train de nuit dans la Voie lactée* de Kenji Miyazawa.
