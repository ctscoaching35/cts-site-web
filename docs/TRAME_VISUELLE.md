# La trame visuelle de l'app CTS

Proposition du 01/12/2026, à valider par le coach. Une fois validée : tout ce qui s'ajoute ou se modifie dans l'app
s'appuie sur cette trame. Elle part de l'accueil du visiteur, la page jugée la plus aboutie.

- À voir en vrai : `/app/trame` (en développement seulement), montée avec les vrais composants.
- Les preuves : les fiches Hydratation et Descente (`/app/bibliotheque/hydratation`, `/app/bibliotheque/descente`).

## 1. Les cinq principes

1. **Chaque page s'ouvre sur le bandeau indigo.** Courbes de niveau, surtitre menthe, grand titre blanc. La première
   carte du contenu monte sur le bandeau. On reconnaît l'app dès le haut de l'écran.
2. **La couleur a un sens, toujours le même.** Indigo : le cadre. Vert : l'action et le message clé. Menthe : l'accent.
   Blanc : la lecture et la saisie. Ambre : l'attention, et rien d'autre.
3. **Rien n'est posé sur le vide.** Tout contenu vit dans une carte arrondie, avec une ombre douce. Seuls un titre de
   section et sa phrase d'introduction se posent sur le fond crème.
4. **Une page, une idée forte.** Un message clé en tête, au plus. Une bande indigo en fin de page, au plus. Un seul
   bouton vert par écran.
5. **Des photos vraies, des sujets entiers.** Les photos de Romain et Juliette, jamais de banque d'images. La tête
   dégagée, rien de coupé. Chaque cadrage se vérifie à l'œil, sur téléphone et sur ordinateur.

## 2. Les jetons : une seule feuille

Toutes les valeurs sont des variables nommées, en tête de `components/app/habillage/habillage.module.css` (bloc
`.racine`, aussi posé sur la page entière de l'app par `.jetons`). On n'écrit plus une couleur, un rayon, une ombre ou une
taille de texte « en dur » dans une page. En Tailwind, les jetons ont leur nom (`tailwind.config.ts`) : `text-gris`, `bg-sauge`,
`border-bord`, `text-t-detail`, `rounded-carte`, `rounded-bouton`, `shadow-relief`. Un test vérifie que chaque nom existe dans la feuille.

### Couleurs

| Jeton | Valeur | Usage |
|---|---|---|
| `--indigo` | #2F2D4E | Bandeau, bande de fin, blocs de date, titres sur fond clair |
| `--indigo-nuit` | #211F38 | Message bref en bas d'écran, voile des fenêtres |
| `--vert` | #0C6E5F | Bouton principal, message clé, liens, surtitres sur fond clair |
| `--vert-fonce` | #085044 | Survol du vert, texte des étiquettes sauge |
| `--menthe` | #8FD1C3 | Tiret des titres, surtitres et chiffres sur indigo, puces |
| `--creme` | #F3F7F0 | Fond de l'app |
| `--sauge`, `--sauge-clair` | #E8EFE3, #F7FAF4 | Fond d'icône, étiquettes, blocs dans une carte de lecture |
| `--blanc` | #FFFFFF | Cartes de lecture et de saisie |
| `--encre`, `--gris` | #1A1A1A, #5E5C78 | Texte courant, texte secondaire |
| `--bord`, `--bord-champ`, `--bord-survol` | #DCE6D7, #D5DED0, #A9D3C6 | Bord d'une carte, d'un champ, au survol |
| `--sur-indigo`, `--sur-indigo-discret` | #E8EFE3, #C9C7DC | Texte courant et texte discret sur l'indigo |
| `--verre`, `--verre-bord` | blanc à 8 % et 14 % | Cartes translucides sur l'indigo |
| `--ambre`, `--ambre-fond`, `--ambre-bord`, `--ambre-texte` | #E0A12E… | Encadré d'attention, « à compléter » |
| `--violet` | #8C86D9 | Réservé au curseur du style de coureur |
| `--danger` | #9A3B2C | Erreur de saisie, geste qui efface |

Règles : jamais de rouge vif. Jamais de vert et d'ambre dans la même carte. Le texte sur menthe est indigo.

### Typographie (Montserrat)

| Jeton | Téléphone | Ordinateur | Usage |
|---|---|---|---|
| `--t-accueil` | 31 | 40 | Titre d'un accueil |
| `--t-page` | 27 | 34 | Titre d'une page, dans le bandeau |
| `--t-bande` | 22 | 22 | Titre d'une bande indigo, d'une fenêtre |
| `--t-section` | 19 | 22 | Titre de section (tiret menthe), message clé sur ordinateur |
| `--t-carte` | 18 | 18 | Titre d'une carte |
| `--t-chiffre` | 17 | 17 | Chiffre d'un repère, message clé sur téléphone |
| `--t-champ` | 16 | 16 | Texte d'un champ (jamais moins : sinon l'iPhone zoome), petit titre |
| `--t-fort` | 15 | 15 | Titre d'une rangée, texte de lecture sur téléphone |
| `--t-texte` | 14 | 14 | Texte courant d'une carte |
| `--t-detail` | 13 | 13 | Détail, texte d'un bouton secondaire |
| `--t-note` | 12 | 12 | Note, libellé d'un champ, pastille |
| `--t-sur` | 11 | 11 | Surtitre en capitales espacées |
| `--t-micro` | 10 | 10 | Étiquette d'un repère, mois d'un bloc de date |

Graisses : 800 pour les titres et les chiffres, 700 pour les libellés et boutons, 600 pour un message clé, 400 à 500
pour le texte. Les très grands chiffres (compte à rebours, jour d'un bloc de date) se règlent au cas par cas.

### Rayons, ombres, espacement

| Jeton | Valeur | Usage |
|---|---|---|
| `--rayon-champ` | 12 px | Champs |
| `--rayon-bouton` | 14 px | Boutons, fonds d'icône |
| `--rayon-bloc` | 16 px | Bloc à l'intérieur d'une carte, carte translucide |
| `--rayon` | 20 px | Toute carte, la bande indigo |
| `--rayon-bandeau` | 28 px | Bas du bandeau, haut d'une fenêtre |
| `--relief` | ombre douce | Toute carte blanche, à toutes les largeurs |
| `--relief-haut` | ombre plus haute | Carte cliquable survolée (ordinateur) |
| `--ombre-couleur` | ombre indigo | Carte de couleur, message clé |
| `--ombre-fenetre` | ombre large | Fenêtre, calendrier ouvert |
| `--halo` | anneau vert | Champ actif |
| `--pas` | 14 px (18 sur ordinateur) | Entre deux cartes |
| `--marge` | 16 px (32 sur ordinateur) | Bord de page |
| `--dans` | 16 px | Marge intérieure d'une carte |

Pastilles et étiquettes : rayon complet (999 px). Largeur de contenu sur ordinateur : 1 136 px, centrée.

## 3. Le catalogue des briques

Fichiers : `components/app/habillage/Bandeau.tsx` (bandeau), `Briques.tsx` (briques), `Pieces.tsx` (pictos, pastilles,
photo), `SelecteurDate.tsx` (calendrier). Feuilles : `habillage.module.css`, et `fiche.module.css` pour la carte de lecture.

### Bandeau — `Page`, `Bandeau`, `Titre`, `Corps`
- **Sert à** : ouvrir la page. Retour à gauche, logo, surtitre, titre, une phrase.
- **Variantes** : *accueil* (grand titre, dessin du relief, classe `heroVisiteur`) ; *page* (`<Bandeau>` + `<Titre>`) ;
  *sous carte* (`sousCarte` + `<Corps monte>` : la première carte monte dessus) ; *avec repères* (`<Reperes nuit>` dedans).
- **Quand** : toujours, une fois, en haut.
- **Pas** : deux bandeaux ; un bandeau sans titre ; un paragraphe de plus de trois lignes dedans.

### Titre de section — `TitreSection`
- **Sert à** : nommer un groupe de cartes. Tiret menthe au-dessus, à toutes les largeurs.
- **Pas** : dans une carte (là, c'est le titre de carte) ; plus de cinq ou six par page.

### Carte de couleur — `CartesCouleur`, `CarteCouleur` (tons `n`, `v`, `m`, `b`)
- **Sert à** : une entrée vers un outil ou une page. Icône, titre, une phrase, un appel en capitales.
- **Quand** : par deux ou par quatre, en haut de page, montant sur le bandeau.
- **Pas** : seule ; pour afficher un contenu (c'est une porte, pas une vitrine) ; avec un aperçu inventé.

### Message clé — `MessageCle`
- **Sert à** : l'idée à retenir d'une page. Carte verte, étiquette « À retenir », deux ou trois phrases.
- **Quand** : en tête d'une fiche ou d'un résultat, juste sous le bandeau.
- **Pas** : deux par page ; pour une alerte (c'est l'encadré d'attention) ; pour un bouton.

### Carte de lecture — `CarteLecture` (`fiche.module.css`)
- **Sert à** : lire un texte long. Titres à tiret menthe, mots forts en indigo, liens soulignés de menthe.
- **Dedans** : *deux colonnes* (`.deux-colonnes`, blocs sauge) ; *schéma* (`.schema`) ; *tableau* (`.tableau`) ;
  *encadré d'attention* (`.attention`).
- **Quand** : fiches, explication d'un calculateur, document.
- **Pas** : pour un formulaire ; pour trois lignes (une carte simple suffit).

### Tableau — `.tableau` dans une carte de lecture
- **Sert à** : comparer des valeurs. En-tête sauge en capitales, chiffres alignés à droite.
- **Pas** : plus de trois colonnes sur téléphone ; pour une liste simple (des puces suffisent).

### Encadré d'attention — `<Carte attention>`, `.attention` dans une carte de lecture
- **Sert à** : ce qu'il ne faut pas rater : santé, donnée manquante, date à confirmer. Fond ambre clair.
- **Pas** : plus d'un par section ; pour vendre ; jamais en rouge.

### Carte simple — `Carte` (`.carte`, `.cT`, `.cH`, `.cP`)
- **Sert à** : un bloc de contenu court ou un formulaire. Surtitre vert, titre, contenu.
- **Pas** : une carte dans une carte (dedans, on prend un bloc sauge ou une rangée sans ombre).

### Bloc sauge — `BlocSauge` (`.blocSauge`, `.blocTitre`, `.blocCorps`)
- **Sert à** : un groupe de lignes ou de questions dans une carte blanche. Fond sauge clair, petit titre vert en capitales.
- **Options** : `aFaire` (le point ambre du groupe à remplir), `droite` (une étiquette après le titre : « facultative »).
- **Variante** : `.resumeBlocs`, trois blocs côte à côte sur ordinateur (le résumé d'une fiche : parcours, effort, nutrition).
- **Pas** : hors d'une carte ; un bloc dans un bloc ; un champ sauge (champs et pastilles restent blancs).

### Deux colonnes — `.avecCote`, `.principal`, `.cote` ; `.groupe`
- **Sert à** : sur ordinateur, le contenu à gauche et une colonne étroite (384 px) qui reste à l'écran quand l'écran est
  assez haut : un réglage, un sommaire, un résultat. Sur téléphone, l'un sous l'autre.
- **`.groupe`** : un titre de section et ses cartes, que rien ne sépare (les volets d'une fiche de course, sur deux colonnes).
- **Pas** : trois colonnes ; une colonne étroite plus longue que le contenu ; une colonne vide (sans elle, le contenu ne
  dépasse pas 760 px).

### Rangée d'état — `Rangee`, `BlocDate`, `PastilleEtat`, `RepereFiche`
- **Sert à** : une ligne d'une liste : une course, un outil, une chose à faire. Date ou icône, titre, détail, état.
- **Quand** : calendrier, listes, « à faire ». Cliquable : chevron à droite, la carte se soulève au survol.
- **Pas** : plus de deux pastilles par rangée ; un paragraphe dans le détail.

### Cartes de repères — `Reperes` (clair, ou `nuit` sur l'indigo), `.zones` pour les zones
- **Sert à** : les chiffres à retenir. Étiquette en petites capitales, valeur en gras, unité en petit.
- **Quand** : par trois. Distance, dénivelé, temps ; FC et allures.
- **Pas** : une phrase dans un repère ; plus de six.

### Formulaire et champs — `Champ`, `SelecteurDate`, `.seg`, `.chip`, `.deux`
- **Sert à** : saisir. Libellé au-dessus, champ de 48 px de haut, halo vert quand il est actif.
- **Dates** : toujours `SelecteurDate`, jamais le calendrier du navigateur.
- **Choix** : deux options, `.seg` ; plusieurs, des pastilles `.chip`.
- **Pas** : un champ hors d'une carte ; un texte d'aide de plus d'une ligne ; une erreur ailleurs que sous son champ.

### Boutons — `Bouton` (tons `vert`, `contour`, `clair`, `indigo` ; `court`)
- **Vert** : l'action principale, une par écran, en pleine largeur dans un formulaire.
- **Contour** : l'action secondaire. **Clair** : sur l'indigo. **Court** : hors formulaire, à la largeur du texte.
- **Pas** : deux boutons verts côte à côte ; un texte de plus de quatre mots ; des capitales.

### Pastilles — `PastilleEtat`, `RepereFiche`, `.mq`, `.jm`, `.tag`
- **Sert à** : un état ou une mesure courte : « Inscriptions ouvertes », « Fiche prête », « 4 minutes de lecture », « J-42 ».
- **Pas** : cliquable (une pastille informe) ; plus de trois mots.

### Photo et texte — `PhotoTexte`, `Photo`, `Texte`
- **Sert à** : donner de l'air et du vrai. Photo entière ; sur ordinateur à côté du texte, sur téléphone au-dessus.
- **Photo d'une fiche** : à gauche de la carte de lecture sur ordinateur, entière ; sur téléphone, au-dessus, cadrée
  (4:5 pour une photo debout, 3:2 pour une photo couchée), le point gardé réglé photo par photo.
- **Pas** : une photo coupant une tête ou des pieds ; deux photos qui se suivent sans texte ; du texte sur la photo.

### Bande indigo — `BandeIndigo`, `Verres`
- **Sert à** : le message de fin : le coaching, la suite. Même indigo et mêmes courbes que le bandeau, cartes translucides.
- **Quand** : en bas de page, une seule fois. `PlaceFixe` (« Envie qu'on te suive ») en est une.
- **Pas** : au milieu d'une page ; deux par page ; plus de trois cartes translucides ; rien des plans avant le lancement.

## 4. Comment ajouter ou modifier une page

Liste de contrôle, dans l'ordre.

1. **Partir de `/app/trame`.** Chercher la brique qui fait déjà le travail. Si aucune ne convient, on en parle avant de
   coder : une nouvelle brique entre d'abord dans ce document.
2. **Composer** : `<Page>`, `<Bandeau>` avec `<Titre>`, puis `<Corps>`. La première carte monte sur le bandeau si elle
   est forte (cartes de couleur, message clé).
3. **Hiérarchie** : un message clé au plus, un bouton vert au plus, une bande indigo au plus, tout en bas.
4. **Aucune valeur en dur** : couleurs, rayons, ombres, tailles viennent des jetons. Pas de nouvelle classe si une
   brique existe.
5. **Textes** : « tu », phrases courtes, ton naturel. On écrit « CTS ». Aucun genre déduit d'un prénom. Aucun texte qui
   invite l'acheteur d'un plan à échanger avec le coach. Rien des plans visible avant le lancement.
6. **Photos** : une photo du coach, sujet entier, tête dégagée. Vérifier le cadrage à l'œil aux deux largeurs.
7. **Vérifier au rendu**, pas seulement dans le code : 390 px (téléphone) et 1 440 px (ordinateur). Rien ne déborde,
   rien n'est posé sur le vide, les cibles font 44 px de haut au moins.
8. **Tests** : `node --test scripts/test-*.mjs` et `npx tsc --noEmit -p .`. Code et tests dans des commits séparés.
9. **Mettre à jour ce document** si une brique change, et la page `/app/trame` avec elle.

## 5. Le corps des pages

Décision du coach du 03/12/2026 (« A ») : sous le bandeau, plus de pile de cartes blanches. Première page : « Ton profil » du coaché.
1. **Des sections.** Les cartes se rangent sous deux ou trois `TitreSection` ; la carte ne redit pas le titre de sa section.
2. **Une photo de détail entre deux sections**, une par page (`<Photo detail>`) : entière sur téléphone, en bande 5:2 sur
   ordinateur, le point gardé réglé photo par photo. Un détail (chaussures, gourde, montre), jamais un visage coupé.
3. **Des blocs sauge dans les cartes.** Chaque groupe de lignes ou de questions est un `.blocSauge`, avec son petit titre
   vert (`.blocTitre`). Champs et pastilles restent blancs. Jamais une carte dans une carte.
4. **Une question courte se répond par des pastilles** (sept réponses de trois mots au plus) : des `.chip` qui portent leur
   bouton radio ou leur case, le choix en indigo. Une échelle commune à plusieurs questions se dit une fois, sous le groupe.
5. **Une seule zone ambre par page** : la carte « À compléter », un lien par champ ; le champ n'a plus qu'un point ambre (`.aFaire`).
6. **Ce qui est à faire passe devant.** Tant qu'il manque une réponse, le bandeau porte le titre et la phrase de ce qu'il
   faut remplir, puis « À compléter » et le formulaire ouvert ; ce qui se lit vient après. Tout rempli, l'ordre revient.
7. **Sur ordinateur, deux colonnes** : une colonne étroite qui reste à l'écran (la carte d'identité, ou « À compléter » en
   sommaire) et le contenu. Formulaire : champs de 48 px, texte de 16 px, un seul bouton vert.

Écarts connus : « Tes zones », « Tes tests » et « Tes badges » gardent leur surtitre ; la fiche que remplit le coach garde
ses listes déroulantes.

**La famille 1 (03/12/2026) : les pages communes au compte gratuit et au coaché.** `/app/trame` montre les briques du §5.
- **La page d'une course** (`/app/courses?c=`) : « Sa fiche » à gauche (son résumé en trois blocs sauge, puis les deux
  boutons côte à côte ; ou ce qu'il reste à remplir, en blocs sauge avec un point ambre), « Ton inscription » et « Sa place
  dans ta saison » à droite, dans la colonne qui reste à l'écran. Une course du coaching, qui se lit seulement : une colonne.
- **L'ajout d'une course** : l'état de l'inscription se choisit en pastilles (avant, une liste déroulante).
- **« Nouvelle course »** : une seule carte ; « Sa trace GPX » et « Tes repères » en blocs sauge ; le bouton vert dedans.
- **La fiche de course** : chaque volet en deux sections à tiret menthe, côte à côte sur ordinateur. Parcours : le type, le
  profil (ses tronçons dans la même carte). Effort : les déterminants en deux blocs sauge, l'effort du jour J et les zones
  en deux blocs sauge. Nutrition : la stratégie, les fiches à lire.
- **Les calculateurs** (peau seule) : sur ordinateur, les tests à gauche et le résultat à droite (profil) ; « Ta course »
  et « Toi » côte à côte, les consignes sur deux colonnes (nutrition). Le cadre ne redit plus le titre au-dessus du bandeau.
- **Le calendrier** (« Ta saison ») et **la bibliothèque** avaient déjà le bandeau, le fil ou les familles, et la colonne
  qui reste à l'écran : rien n'y change. Les fiches habillées non plus.
- **Pas de photo de détail** dans la famille 1 : ce sont des pages outils, et la seule photo de détail vérifiée (les
  chaussures) sert déjà au profil et à l'accueil.

Écarts de la famille 1 : dans la fiche de course, l'échelle des quatre types et le texte de « Selon le terrain » viennent de
blocs partagés avec le dossier de l'acheteur (`BlocsCourse`), non repris ; dans les calculateurs, les groupes de choix ne
peuvent pas devenir des blocs sauge sans toucher au HTML du site ; le bouton « Imprimer » y reste vert à côté du message clé.

## 6. Ce qui n'est pas encore dans la trame

- Fait au lot 1 (01/12/2026) : les fiches « checklist », « rpe » et « zones » (carte de lecture : coches, « Pour comprendre »,
  tableau des sept zones), les documents légaux (briques de la trame, texte de la page du site) et les deux calculateurs.
- Les calculateurs gardent leur page du site (HTML et calcul inchangés) : `CadreSite` (option `peau`) y injecte
  `public/app/peau-calculateur.css`, qui ne contient que des jetons de la trame, copiés de la feuille de l'habillage. Un
  jeton de plus utilisé par la peau s'ajoute à la liste `JETONS_PEAU` de `CadreSite` (un test le vérifie).
- Fait au lot 2 (02/12/2026) : les jetons deviennent des noms Tailwind pour toute la page de l'app ; `Ui.tsx` (cartes, boutons,
  champs, pastille de date) et les pages et composants de l'app du visiteur, du compte gratuit et du coaché n'ont plus de
  couleur, de taille, de rayon ni d'ombre en dur ; « Tes données », « Bienvenue » et « Nouvel objectif » s'ouvrent sur le bandeau ;
  un seul bouton vert par écran (« Aller m'inscrire », « Installer l'app » et « Une course sur route » passent en secondaire) ;
  la carte d'installation vide de « Bienvenue » se masque. Vérifié au rendu à 1 440 et 390 : sélecteur de date, fenêtres d'ajout
  d'une course, page d'une course, « Mon calendrier de courses », profil et ses tests, dossier d'une course de démonstration,
  connexion, « Me connecter », bibliothèque.
- Fait au lot 3 (02/12/2026) : l'accueil de l'athlète (acheteur d'un plan : ses quatre états, sans objectif, préparation arrêtée,
  entre deux objectifs, accueil complet) s'ouvre sur le bandeau (date, « Bonjour », compte) par un cadre commun (`Cadre`, dans
  `AccueilAthlete.tsx`). L'accueil du coaché (`AccueilCoache`) l'avait déjà : il perd ses valeurs en dur. « Ta préparation »
  (`app/app/plan`), le dossier de course (`DossierObjectif`), la fiche d'une course de préparation et « Tes tests » (`plan/zones`)
  prennent le bandeau (retour à gauche, nom de la course ou titre) ; `EnTeteCourse` et `CorpsFichePreparation` ont l'option
  `sansTitre` (dans l'app le titre est dans le bandeau, la fiche privée hors de l'app garde le sien). Les cartes de `TableauDeBord`
  prennent les jetons (couleurs, tailles, rayons, ombre des cartes ; blocs sable en sauge). Les pages `plan/ensemble`, `plan/jour-j`
  et `seance/[id]` ne sont que des redirections ; « Aller plus loin » et « Sans plan » avaient déjà le bandeau. Vérifié au rendu à
  1 440 et 390 en démonstration (acheteur, et coaché avec `?coache=1`), sans débordement à 390. Rien des plans n'est rendu visible.
- Fait à la famille 1 (03/12/2026) : le corps des pages (§5) sur la page d'une course, l'ajout, « Nouvelle course », la fiche
  de course et les deux calculateurs ; les briques `BlocSauge`, `.avecCote` et `.groupe` ; `/app/trame` complétée (blocs sauge,
  pastilles à bouton radio, point ambre, colonne qui reste, photo de détail) ; le retour de `CadreSite` aux jetons. Vérifié au
  rendu à 1 440 et 390, compte gratuit et coaché en démonstration.
- Reste (écarts connus) :
  - **Hors des pages alignées** : `EnTeteApp` et `EnTeteMarque` (encore utilisés par le calendrier de l'acheteur d'un plan, « Tes données »
    de l'espace coach, `EnTeteGratuit`, la fiche privée d'une course ; la bibliothèque et « Ta saison » ont le bandeau) ; l'espace du coach (`CadreCoach`, `app/app/coach/*`, `TableauDeBord`,
    `TableauAthletes`, `Graphiques`, `SemaineQuiArrive`). Ils prennent déjà les noms de `Ui.tsx` et les jetons, pas encore le bandeau.
  - **Dessins de l'accueil** : la montagne, la route et le damier d'arrivée (`TableauDeBord`) gardent leurs blancs translucides et leur
    menthe en valeur de dessin ; les couleurs des séances d'une semaine (`charte`) sont des couleurs de données ; `Graphiques`
    (31 valeurs) n'est pas repris ; « Aller plus loin » garde quelques `rounded-xl` et `text-teal` (valeurs égales aux jetons).
  - **Palettes de données** : les six couleurs des familles de la bibliothèque (`ToutesLesFiches`), les six couleurs d'état des
    inscriptions (`lib/app/saison.ts`, dont un orange et un vert clair sans jeton) et les couleurs du profil de la course
    (`ProfilCourse`, un dessin) sont des valeurs de données, pas des jetons. L'ambre y sert de couleur de famille et d'état, en plus
    de l'attention.
  - **Tailles Tailwind de base** (`text-sm`, `text-xs`) : égales à `--t-texte` et `--t-note`, laissées telles quelles.
  - **Fenêtre du bas** : la croix de fermeture reste fixe pendant le défilement et passe sur le bord droit du champ du haut.
  - **Tableau « tronçon par tronçon »** d'un dossier de course : cinq colonnes sur téléphone (la trame en tolère trois).
  - **Carte « Installer l'app »** du compte : sans contenu sur un navigateur qui ne propose pas l'installation, il reste le titre.
- Pages du plan : rien n'est rendu visible avant le lancement (vérifié en démonstration seulement).
