/**
 * Les séances types de chaque zone, en épuré (maquette validée par le coach le 21/12/2026, piste A) : une ligne par séance, son
 * dessin en barres (la hauteur dit l'intensité, la largeur la durée, la récupération en gris), sa notation compacte et sa
 * récupération. Les formes et les doses sont celles de ses gabarits du 23/11 (CTS_GABARITS_SEANCES.md, §2.3 à 2.8), validées
 * « telles quelles » le 05/12/2026 : aucun chiffre nouveau, seulement l'écriture raccourcie. Le RPE, la FC et l'allure ne sont
 * plus redits ici : la ligne de la zone les donne déjà, juste au-dessus. Une astuce courte par zone. Sans placement dans une
 * semaine. Les mêmes séances pour toutes les versions de l'app (gratuite, plan, coaching) : components/app/SeancesTypes.tsx.
 */

// Une barre du dessin : un effort, une récupération (en gris, à sa durée) ou un simple espace (une récupération sans durée écrite).
export type Barre = { genre: 'effort' | 'recup' | 'espace'; duree: number };
export type SeanceType = { terrain: string; barres: Barre[]; dose: string; recup: string };
// hauteur : celle des barres d'effort, en % du dessin (dix fois le RPE de la zone).
export type SeancesDeLaZone = { hauteur: number; seances: SeanceType[]; astuce: string };

export const LEGENDE_RECUP = 'récup : en trottinant sur le plat, la redescente en côte.';

const effort = (duree: number): Barre => ({ genre: 'effort', duree });

// Des blocs à la suite. entre : la récupération entre deux blocs, en minutes (une seule, ou une par intervalle) ; 'espace' : une
// récupération sans durée écrite (la redescente) ; null : aucune pause (les navettes).
function blocs(durees: number[], entre: number | number[] | 'espace' | null): Barre[] {
  return durees.flatMap((d, i): Barre[] => {
    if (i === 0 || entre === null) return [effort(d)];
    if (entre === 'espace') return [{ genre: 'espace', duree: 0 }, effort(d)];
    return [{ genre: 'recup', duree: Array.isArray(entre) ? entre[i - 1]! : entre }, effort(d)];
  });
}

// Des séries de répétitions courtes, collées dans leur série. entreSeries : la récupération entre deux séries, en minutes, ou un espace.
function series(nombre: number, repetitions: number, duree: number, entreSeries: number | 'espace'): Barre[] {
  return Array.from({ length: nombre }).flatMap((_, i): Barre[] => [
    ...(i === 0 ? [] : [entreSeries === 'espace' ? { genre: 'espace' as const, duree: 0 } : { genre: 'recup' as const, duree: entreSeries }]),
    ...Array.from({ length: repetitions }, () => effort(duree)),
  ]);
}

const ZONES: SeancesDeLaZone[] = [
  { // Récupération
    hauteur: 20,
    seances: [
      { terrain: 'Plat', barres: [effort(30)], dose: '30 min', recup: 'footing très facile' },
      { terrain: 'Côte', barres: [], dose: 'Marche', recup: 'pas de séance en côte' },
    ],
    astuce: 'C’est une récupération, pas un entraînement : en cas de doute, raccourcis.',
  },
  { // Endurance fondamentale
    hauteur: 30,
    seances: [
      { terrain: 'Plat', barres: [effort(45)], dose: '45 min', recup: 'd’un seul tenant' },
      { terrain: 'Vallonné', barres: [effort(45)], dose: '45 min', recup: 'au même effort' },
    ],
    astuce: 'C’est l’effort qui règle l’allure, pas le relief.',
  },
  { // Seuil 1
    hauteur: 45,
    seances: [
      { terrain: 'Plat', barres: blocs([20, 15, 10], 3), dose: '20 · 15 · 10 min', recup: 'récup 3 min · de plus en plus vite' },
      { terrain: 'Côte', barres: blocs([10, 10, 10], 'espace'), dose: '3 × 10 min', recup: 'en montée' },
      { terrain: 'Côte d’1 min', barres: blocs([12, 10, 8], null), dose: '12 · 10 · 8 min', recup: 'en navettes, sans pause' },
    ],
    astuce: 'Le même effort d’un bloc à l’autre, sans accélérer à la fin.',
  },
  { // Tempo
    hauteur: 60,
    seances: [
      { terrain: 'Plat', barres: blocs([5, 8, 10, 8, 5], 2), dose: '5 · 8 · 10 · 8 · 5 min', recup: 'récup 2 min' },
      { terrain: 'Côte', barres: blocs([8, 8, 8], 'espace'), dose: '3 × 8 min', recup: 'en montée' },
      { terrain: 'Côte d’1 min', barres: blocs([3, 5, 7, 5, 3], null), dose: '3 · 5 · 7 · 5 · 3 min', recup: 'en navettes, sans pause' },
    ],
    astuce: 'Trop dur : allonge la récupération plutôt que de ralentir dans le bloc.',
  },
  { // Seuil 2
    hauteur: 70,
    seances: [
      { terrain: 'Plat', barres: blocs([4, 6, 8, 6, 4], 2), dose: '4 · 6 · 8 · 6 · 4 min', recup: 'récup 2 min' },
      { terrain: 'Côte', barres: blocs([4, 4, 4, 4, 4], 'espace'), dose: '5 × 4 min', recup: 'en montée' },
      { terrain: 'Côte d’1 min', barres: series(2, 10, 1, 'espace'), dose: '2 × (10 × 1 min)', recup: 'redescente RPE 3' },
    ],
    astuce: 'La même intensité de la première à la dernière.',
  },
  { // VO2max : la côte d'1 min fait la même séance que la côte, une seule ligne.
    hauteur: 80,
    seances: [
      { terrain: 'Plat', barres: blocs([4, 3, 2, 1], [3, 2.5, 2]), dose: '4 · 3 · 2 · 1 min', recup: 'récup 3 min · 2 min 30 · 2 min' },
      { terrain: 'Côte', barres: series(2, 6, 1, 3), dose: '2 × (6 × 1 min)', recup: 'récup 3 min entre les séries' },
    ],
    astuce: 'Ta FC n’atteint cette zone qu’en fin de séance.',
  },
  { // Sprint : des strides en fin d'endurance ; le dessin montre 6 strides, le bas de la fourchette.
    hauteur: 90,
    seances: [
      { terrain: 'Plat', barres: blocs([1, 1, 1, 1, 1, 1], 3), dose: '6 à 8 × 20 s', recup: 'récup 1 min en marchant' },
      { terrain: 'Côte', barres: blocs([1, 1, 1, 1, 1, 1], 'espace'), dose: '6 à 8 × 10 à 20 s', recup: 'redescente en marchant' },
    ],
    astuce: 'En fin d’endurance, jamais à bloc : arrête dès que ta vitesse baisse.',
  },
];

// i : le rang de la zone dans le tableau (0, la récupération ; 6, le sprint). Hors du tableau : rien.
export function seancesDeLaZone(i: number): SeancesDeLaZone | null {
  return ZONES[i] ?? null;
}
