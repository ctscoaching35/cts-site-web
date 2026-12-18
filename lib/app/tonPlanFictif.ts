/**
 * PLAN FICTIF, MAQUETTE. Les données de la page de travail « Ton plan » (/app/trame/ton-plan, décision 679 du coach, 17/12/2026) :
 * deux plans INVENTÉS, calculés par le moteur sur des réponses fictives (aucun athlète, aucune donnée de Nolio). Le plan A est le
 * plan montré ; le plan B ne sert qu'à vérifier que la frise tient sur un plan long (ni textes d'étape ni rendez-vous).
 * Les textes des étapes sont ceux des bandeaux de Nolio (une seule source) : « Développement », « Semaine de course » et la première
 * phrase d'une semaine allégée sont décidés (670, 671) ; « Fondations », « Spécifique » et la seconde phrase des semaines allégées 8
 * et 12 sont des BROUILLONS à valider. Rien ici ne part en production : le jour venu, ces valeurs viendront du moteur.
 */
export type TypeSemaine = 'charge' | 'allegee' | 'affutage' | 'course';

export type EtapeFictive = {
  cle: string; nom: string;
  // Première et dernière semaine de l'étape (de 1 à N).
  de: number; a: number;
  texte?: string;
  allegees: { semaine: number; texte: string }[];
};

export type RendezVousFictif = {
  date: string; titre: string; genre: 'test' | 'fiche' | 'course';
  // Vrai : « la semaine du », la date est son lundi.
  semaine?: boolean; texte?: string;
};

export type PlanFictif = {
  cle: 'A' | 'B';
  course: { nom: string; format: string; date: string };
  debut: string;
  seancesParSemaine: number;
  semaines: TypeSemaine[];
  etapes: EtapeFictive[];
  recoit: { seances: number; renfos: number };
  faitPourToi: string[];
  chiffres: { depart: string; slDepart: string; slPlusLongue: string; plusGrosseSemaine: string };
  rendezVous: RendezVousFictif[];
  // Sous les tests (675).
  noteTests?: string;
};

const ALLEGEE = 'Le volume baisse pour que ton corps intègre le travail des semaines précédentes.';
const C: TypeSemaine = 'charge';
const L: TypeSemaine = 'allegee';

export const PLAN_A: PlanFictif = {
  cle: 'A',
  course: { nom: 'Trail fictif', format: 'Trail vallonné de 3 h', date: '2027-05-30' },
  debut: '2027-02-08',
  seancesParSemaine: 4,
  semaines: [C, C, C, L, C, C, C, L, C, C, C, L, C, C, C, 'course'],
  etapes: [
    {
      cle: 'fondations', nom: 'Fondations', de: 1, a: 4,
      // BROUILLON à valider.
      texte: 'La base, sans brusquer. Tu développes le Seuil 1 sur le plat. Et aussi : des navettes pour le dénivelé, ta sortie longue et ton renfo (montée, descente, sauts).',
      allegees: [{ semaine: 4, texte: ALLEGEE }],
    },
    {
      cle: 'developpement', nom: 'Développement', de: 5, a: 8,
      // DÉCIDÉ (670), mot pour mot.
      texte: 'Monter ton plafond. Tu développes le Seuil 2 en vallonné et le Tempo en côte. Et aussi : des navettes pour le dénivelé, ta sortie longue (une fois en conditions de course) et ton renfo (montée, descente, sauts).',
      // Seconde phrase : BROUILLON à valider.
      allegees: [{ semaine: 8, texte: `${ALLEGEE} Tu gardes le Seuil 2 en vallonné et le Seuil 1 en côte, plus courts.` }],
    },
    {
      cle: 'specifique', nom: 'Spécifique', de: 9, a: 15,
      // BROUILLON à valider.
      texte: 'L’allure et le terrain de ta course. Tu développes le Tempo en vallonné et le Seuil 2 en côte. Et aussi : des navettes pour le dénivelé, ta sortie longue (en conditions de course, puis une répétition générale) et ton renfo (montée, descente, sauts).',
      // Seconde phrase : BROUILLON à valider.
      allegees: [{ semaine: 12, texte: `${ALLEGEE} Tu gardes le Tempo en vallonné et le Seuil 2 en côte, plus courts.` }],
    },
    {
      cle: 'course', nom: 'Semaine de course', de: 16, a: 16,
      // DÉCIDÉ (671).
      texte: 'Arriver frais : le volume baisse, tu gardes le Tempo en vallonné, plus court.',
      allegees: [],
    },
  ],
  recoit: { seances: 62, renfos: 15 },
  faitPourToi: ['7 jours possibles', 'Sortie longue le dimanche', 'Une côte de 6 min', 'Pas de tapis'],
  chiffres: { depart: '3 h 42', slDepart: '1 h 25', slPlusLongue: '2 h 30', plusGrosseSemaine: '5 h 42' },
  rendezVous: [
    { date: '2027-03-02', titre: 'Le test de la parole', genre: 'test' },
    { date: '2027-03-05', titre: 'Le test de vitesse critique', genre: 'test' },
    { date: '2027-03-12', titre: 'Le test de FC au seuil 2', genre: 'test' },
    // DÉCIDÉ (676).
    { date: '2027-05-24', titre: 'Ta fiche de course', genre: 'fiche', semaine: true, texte: 'Prépare ta fiche de course dans ton app : ton effort sur le plat, en côte et en descente, et ta nutrition.' },
    { date: '2027-05-30', titre: 'Ta course', genre: 'course' },
  ],
  // DÉCIDÉ (675).
  noteTests: 'Entre tes résultats dans ton app, page « Tes tests » : tes séances suivantes s’y règlent.',
};

// Le plan long : la frise seulement. Les noms d'étape sont ceux du moteur ; aucun texte.
export const PLAN_B: PlanFictif = {
  cle: 'B',
  course: { nom: 'Trail fictif', format: 'Trail de montagne de 10 h', date: '2027-07-25' },
  debut: '2027-02-08',
  seancesParSemaine: 5,
  semaines: [C, C, C, L, C, C, C, L, C, C, C, L, C, C, C, L, C, C, C, L, C, C, 'affutage', 'course'],
  etapes: [
    { cle: 'fondations', nom: 'Fondations', de: 1, a: 4, allegees: [] },
    { cle: 'developpement', nom: 'Développement', de: 5, a: 12, allegees: [] },
    { cle: 'specifique', nom: 'Spécifique', de: 13, a: 22, allegees: [] },
    { cle: 'affutage', nom: 'Affûtage', de: 23, a: 24, allegees: [] },
  ],
  recoit: { seances: 118, renfos: 23 },
  faitPourToi: [],
  chiffres: { depart: '4 h 27', slDepart: '1 h 30', slPlusLongue: '3 h 25', plusGrosseSemaine: '9 h 05' },
  rendezVous: [],
};

// « Vivre ton plan » : les six règles (680), dans la voix du plan.
export const VIVRE_TON_PLAN: { titre: string; texte: string }[] = [
  { titre: 'Ton plan est fait pour toi', texte: 'Il est écrit d’après tes réponses : ta course, ton expérience, ce que tu cours aujourd’hui, tes jours, ta côte. Il part de ce que tu fais déjà et monte d’un cran à la fois. Il ne change plus : à toi de l’écouter.' },
  { titre: 'L’effort ressenti d’abord', texte: 'Chaque séance donne une zone et un RPE. Si la montre et tes sensations divergent, le RPE prime : la chaleur, la fatigue et le relief font monter la FC.' },
  { titre: 'Une séance manquée ne se rattrape pas', texte: 'Reprends ton plan là où il en est, sans doubler la suivante ni allonger ta sortie longue.' },
  { titre: 'Un jour sans', texte: 'Fatigue inhabituelle, mauvaise nuit, jambes plus lourdes : fais la séance en endurance, ou plus courte. Si ça dure plus de quelques jours, garde les faciles et passe les dures jusqu’à ce que ça revienne.' },
  { titre: 'Douleur ou maladie', texte: 'Une douleur qui change ta foulée ou qui monte pendant la séance : arrête et consulte un professionnel de santé. Avec de la fièvre, aucune séance. Après plus d’une semaine sans courir : une semaine en endurance seulement, aux durées du plan, puis reprends-le là où il en est.' },
  { titre: 'Tu peux déplacer une séance', texte: 'Dans Nolio, si ta semaine bouge. Garde un jour facile ou de repos entre deux séances dures, et la veille de ta sortie longue facile.' },
];

// « Les mots du plan » : les familles du plan A, lues par le lexique de l'app (lib/app/motsDeLaSemaine.ts), sans rien y changer.
export const FAMILLES_DU_PLAN_A = ['EF', 'SL', 'Seuil 1', 'Tempo', 'Seuil 2', 'Navettes', 'Renfo'];
