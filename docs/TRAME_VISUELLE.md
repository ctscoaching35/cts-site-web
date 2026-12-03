# La trame visuelle de l'app CTS

Proposition du 01/12/2026, à valider par le coach. Une fois validée : tout ce qui s'ajoute ou se modifie dans l'app
s'appuie sur cette trame. Elle part de l'accueil du visiteur, la page jugée la plus aboutie.

- À voir en vrai : `/app/trame` (en développement seulement), montée avec les vrais composants. Les preuves : les fiches Hydratation et Descente (`/app/bibliotheque/hydratation`, `/app/bibliotheque/descente`).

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

### Bloc sauge — `BlocSauge` (`.blocSauge`, `.blocTitre`), et deux colonnes — `.avecCote`, `.principal`, `.cote`, `.groupe`
- **Bloc sauge** : un groupe de lignes ou de questions dans une carte, petit titre vert ; `aFaire` pose le point ambre, `droite` une
  étiquette ; `.resumeBlocs` en met trois côte à côte. Pas hors d'une carte. **Deux colonnes** (ordinateur) : le contenu, et une colonne
  de 384 px qui reste à l'écran s'il est assez haut (`DeuxColonnes` dans un composant du navigateur) ; `.groupe` garde un titre de section avec ses cartes.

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
- **Choix** : deux options, `.seg` ; plusieurs, des pastilles `.chip` ; une réponse d'une phrase, `.choixLong` ; une grille, `.caseMoment`. Plusieurs lignes : `.saisieLongue`.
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

Écarts connus : « Tes zones », « Tes tests » et « Tes badges » gardent leur surtitre ; la fiche que remplit le coach garde ses listes déroulantes.

**La famille 1 (03/12/2026)** : les pages communes au compte gratuit et au coaché. `/app/trame` montre les briques du §5.
- **Page d'une course** : « Sa fiche » à gauche (trois blocs sauge, ou ce qu'il reste à remplir avec un point ambre), « Ton inscription » et « Sa
  place dans ta saison » à droite. **Ajout** : l'inscription en pastilles. **« Nouvelle course »** : une carte, deux blocs sauge, le bouton vert dedans.
- **Fiche de course** : chaque volet en deux sections côte à côte, déterminants, effort et zones en blocs sauge. **Calculateurs** (peau
  seule) : tests à gauche et résultat à droite ; « Imprimer » en contour. Calendrier, bibliothèque, fiches : inchangés, sans photo de détail.

**La famille 2 (03/12/2026)** : le compte, la connexion, « Aller plus loin », « Bienvenue », les réglages.
- **Compte** : ce qui se règle à gauche, en blocs sauge (« Tes réglages » ; « Ton coach », « Nolio et tes données », « L'app ») ; « Ta connexion » à
  droite. Sans accord, un point ambre. La carte d'installation vide ne s'affiche plus. La santé de l'acheteur : l'encadré d'attention.
- **« Me connecter »** : une carte, accords en blocs sauge, bouton vert au bout ; « Ce qui est gardé » en section. **« Aller plus loin »** : la photo
  des coachs à côté de « Le coaching humain ». **« Demander le coaching »** : une carte, sept blocs sauge, pastilles, sommaire à droite.
- Écarts : `Questionnaire` (nouvel objectif) et la partie « plan » d'« Aller plus loin » (fermée, non vue) restent à faire.

**La famille 3 (03/12/2026)** : l'espace du coach (`CadreCoach`) et « Tes données ». Le bandeau porte le menu (`.menuCoach`), le titre, le retour et l'action
de la page (`.teteCoach`) ; plus de menu à gauche. **Page d'un athlète (9.x)** : ce qui se fait à gauche, sous des titres de section ; sa carte d'identité à droite
(`.coteDevant` : écrite avant le contenu, donc en tête sur téléphone). Un champ qui manque : un bloc sauge cerclé. **« Tes données »** : un titre par graphique, deux colonnes.

**La famille 4 (03/12/2026)** : les pages de l'acheteur d'un plan. **Accueil** : ce qui est à faire devant (`.avant`), l'objectif et sa montagne à droite (`.suit` : elle reste à l'écran), « Ta semaine » et la fiche de la semaine en
sections, bouton clair sur l'indigo. **« Ta préparation »**, **dossier de course**, **« Tes tests »** : ce qui se lit à gauche, la montagne, les chiffres ou la règle à droite. Sur téléphone, l'ordre d'avant.

## 6. Ce qui n'est pas encore dans la trame

- Fait au lot 1 (01/12/2026) : les fiches « checklist », « rpe » et « zones », les documents légaux, les deux calculateurs (`CadreSite`, option `peau` ; un jeton de plus s'ajoute à `JETONS_PEAU`, un test le vérifie). Lot 2
  (02/12/2026) : les jetons deviennent des noms Tailwind ; `Ui.tsx` et les pages du visiteur, du compte gratuit et du coaché n'ont plus de valeur en dur ; un seul bouton vert par écran. Lot 3 (02/12/2026) : l'accueil de l'athlète, « Ta
  préparation », le dossier de course, la fiche d'une course de préparation et « Tes tests » s'ouvrent sur le bandeau ; `plan/ensemble`, `plan/jour-j` et `seance/[id]` sont des redirections.
- Fait à la famille 1, à la famille 2, à la famille 3 et à la famille 4 (03/12/2026) : le §5 (ci-dessus) ; `BlocSauge`, `DeuxColonnes`, `.avecCote`, `.groupe`,
  `.menuCoach`, `.rang.fine`, `.avant`, `.suit` ; `/app/trame` montre les briques des quatre familles.
- Reste (écarts connus) :
  - **Hors des pages alignées** : `EnTeteApp` et `EnTeteMarque` (calendrier de l'acheteur d'un plan, `EnTeteGratuit`, fiche privée d'une course) ; le questionnaire
    d'achat (`components/plan/Questionnaire.tsx`, aussi sur la page de vente du site, hors des jetons) ; « Tes tests » : trois boutons verts, un par test ; dans
    l'espace du coach : le corps des pages sous la 8.x, la page d'un objectif, « Urgent », les demandes, plusieurs zones ambre sur la page d'un athlète.
  - **Dessins et données** : la montagne, la route et le damier de l'accueil (`TableauDeBord`), les couleurs des séances (`charte`), des familles de la bibliothèque (`ToutesLesFiches`), des états d'inscription (`lib/app/saison.ts`) et
    du profil de la course (`ProfilCourse`) sont des valeurs de dessin ou de données, pas des jetons (l'ambre y sert aussi de couleur de famille et d'état) ; les tracés de `Graphiques` et les états du coach aussi. Les tailles Tailwind
    de base (`text-sm`, `text-xs`) restent.
  - **Fenêtre du bas** : la croix de fermeture passe sur le champ du haut au défilement. **Tableau « tronçon par tronçon »** : cinq colonnes sur téléphone.
- Pages du plan : rien n'est rendu visible avant le lancement (vérifié en démonstration seulement).
