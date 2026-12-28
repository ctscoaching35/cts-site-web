/**
 * LA PAGE « TON PLAN », les données (décisions 679 à 687, 692 du coach) : lit `ton_plan` tel que le moteur le rend
 * (`resume.ton_plan` de POST /v1/plan-vendu/resume avant l'achat, `plan.ton_plan` après) et le met à la forme de la page.
 * Lecture défensive : une réponse bancale rend null, jamais une page cassée. Fonctions pures, sans réseau.
 * Restent ici les textes que le moteur ne rend pas : « Vivre ton plan » (680) et la note sous les tests (675).
 */
export type TypeSemaine = 'charge' | 'allegee' | 'affutage' | 'course';

export type EtapeDuPlan = {
  cle: string; nom: string;
  // Première et dernière semaine de l'étape (de 1 à N).
  de: number; a: number;
  texte?: string;
  allegees: { semaine: number; texte?: string }[];
};
export type RendezVousDuPlan = {
  date: string; titre: string; genre: 'test' | 'fiche' | 'course';
  // Vrai : « la semaine du », la date est son lundi.
  semaine?: boolean; texte?: string;
};
export type VueTonPlan = {
  course: { nom: string; format: string; date: string };
  debut: string;
  seancesParSemaine: number;
  semaines: TypeSemaine[];
  // Le volume de chaque semaine, en minutes (683) : le relief de la frise.
  volumes: number[];
  etapes: EtapeDuPlan[];
  recoit: { seances: number; renfos: number };
  faitPourToi: string[];
  chiffres: { depart: string; slDepart: string; slPlusLongue: string; plusGrosseSemaine: string };
  rendezVous: RendezVousDuPlan[];
  mots: { mot: string; definition: string }[];
  // Sous les tests (675).
  noteTests?: string;
};

// Les espaces insécables et l'apostrophe courbe des textes affichés : « page « Tes tests » » ne se coupe plus.
export function typographier(texte: string): string {
  return texte
    .replace(/(\p{L})'(?=\p{L})/gu, '$1’')
    .replace(/page « /g, 'page\u00a0« ')
    .replace(/« /g, '«\u00a0')
    .replace(/ ([»:;!?])/g, '\u00a0$1')
    .replace(/Tes tests/g, 'Tes\u00a0tests');
}

const NOTE_TESTS = 'Entre tes résultats dans ton app, page « Tes tests » : tes séances suivantes s’y règlent.';

// « Vivre ton plan » : les six règles (680), dans la voix du plan. `attention` : l'encadré ambre (686).
export const VIVRE_TON_PLAN: { titre: string; texte: string; attention?: boolean }[] = [
  { titre: 'Ton plan est fait pour toi', texte: 'Il est écrit d’après tes réponses : ta course, ton expérience, ce que tu cours aujourd’hui, tes jours, ta côte. Il part de ce que tu fais déjà et monte d’un cran à la fois. Il ne change plus : à toi de l’écouter.' },
  { titre: 'L’effort ressenti d’abord', texte: 'Chaque séance donne une zone et un effort sur 10. Si la montre et tes sensations divergent, l’effort prime : la chaleur, la fatigue et le relief font monter la FC.' },
  { titre: 'Une séance manquée ne se rattrape pas', texte: 'Reprends ton plan là où il en est, sans doubler la suivante ni allonger ta sortie longue.' },
  { titre: 'Un jour sans', texte: 'Fatigue inhabituelle, mauvaise nuit, jambes plus lourdes : fais la séance en endurance, ou plus courte. Si ça dure plus de quelques jours, garde les faciles et passe les dures jusqu’à ce que ça revienne.' },
  { titre: 'Douleur ou maladie', attention: true, texte: 'Une douleur qui change ta foulée ou qui monte pendant la séance : arrête et consulte un professionnel de santé. Avec de la fièvre, aucune séance. Après plus d’une semaine sans courir : une semaine en endurance seulement, aux durées du plan, puis reprends-le là où il en est.' },
  { titre: 'Tu peux déplacer une séance', texte: 'Dans Nolio, si ta semaine bouge. Garde un jour facile ou de repos entre deux séances dures, et la veille de ta sortie longue facile.' },
];

// Les noms des formats (moteur, NOMS_FORMAT) et des étapes si l'une arrive sans nom.
const FORMATS: Record<string, string> = { TC: 'Trail Court', TM: 'Trail Marathon', TL: 'Trail Long', UT: 'Ultra' };
const ETAPES: Record<string, string> = { fondations: 'Fondations', developpement: 'Développement', specifique: 'Spécifique', affutage: 'Affûtage' };
const TYPES: readonly string[] = ['charge', 'allegee', 'affutage', 'course'];

type Objet = Record<string, unknown>;
const objet = (v: unknown): Objet | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Objet) : null);
const liste = (v: unknown): Objet[] => (Array.isArray(v) ? v.map(objet).filter((o): o is Objet => o !== null) : []);
const texte = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
const nombre = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const date = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) ? v : null);
const enFrancais = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

// « Fait pour toi » (680) : ce qu'il a répondu, en pastilles.
function faitPourToi(f: Objet | null): string[] {
  if (!f) return [];
  const out: string[] = [];
  const jours = Array.isArray(f.jours) ? f.jours.length : 0;
  if (jours) out.push(`${jours} jour${jours > 1 ? 's possibles' : ' possible'}`);
  const sl = texte(f.jour_sl);
  if (sl) out.push(`Sortie longue le ${sl}`);
  const cote = nombre(f.cote_min);
  if (cote !== null) out.push(cote > 0 ? `Une côte de ${enFrancais(cote)} min` : 'Pas de côte');
  if (f.tapis === 'oui' || f.tapis === 'non') out.push(f.tapis === 'oui' ? 'Un tapis' : 'Pas de tapis');
  return out;
}

/** `ton_plan` du moteur, à la forme de la page ; null s'il manque ce sans quoi la page mentirait. */
export function lireTonPlan(brut: unknown): VueTonPlan | null {
  const t = objet(brut);
  const course = objet(t?.course);
  const plan = objet(t?.plan);
  const frise = objet(t?.frise);
  const chiffres = objet(t?.chiffres);
  const cartes = objet(t?.cartes);
  if (!t || !course || !plan || !frise || !chiffres || !cartes) return null;

  const semaines = liste(frise.semaines);
  const n = semaines.length;
  // Une semaine d'un type inconnu, sans volume ou hors de la suite 1..N : rien ne s'invente.
  if (!n || n > 60 || !semaines.every((w, i) => w.numero === i + 1 && typeof w.type === 'string' && TYPES.includes(w.type) && nombre(w.volume_min) !== null)) return null;

  const nom = texte(course.nom);
  const jour = date(course.date);
  const debut = date(plan.debut);
  const seances = nombre(plan.seances_par_semaine);
  const recues = nombre(cartes.seances);
  const renfos = nombre(cartes.renfos);
  const depart = texte(chiffres.depart);
  const slDepart = texte(chiffres.sl_depart);
  const slPlusLongue = texte(chiffres.sl_plus_longue);
  const plusGrosseSemaine = texte(chiffres.plus_grosse_semaine);
  if (!nom || !jour || !debut || seances === null || recues === null || renfos === null || !depart || !slDepart || !slPlusLongue || !plusGrosseSemaine) return null;

  const km = nombre(course.distance_km);
  const dplus = nombre(course.dplus_m);
  const mesure = [km !== null ? `${enFrancais(km)}\u00a0km` : null, dplus !== null ? `${enFrancais(dplus)}\u00a0m de D+` : null].filter(Boolean).join(' et ');
  const format = [FORMATS[String(course.format)], mesure].filter(Boolean).join(', ') || 'Trail';

  const etapes: EtapeDuPlan[] = [];
  for (const e of liste(frise.etapes)) {
    const cle = texte(e.cle);
    const bornes = Array.isArray(e.semaines) ? e.semaines : [];
    const [de, a] = [nombre(bornes[0]), nombre(bornes[1])];
    if (!cle || de === null || a === null || !Number.isInteger(de) || !Number.isInteger(a) || de < 1 || a < de || a > n) continue;
    const dit = texte(e.texte);
    etapes.push({
      cle, nom: texte(e.nom) ?? ETAPES[cle] ?? 'Étape', de, a, texte: dit ? typographier(dit) : undefined,
      allegees: liste(e.allegees).flatMap((x) => {
        const s = nombre(x.semaine);
        const d = texte(x.texte);
        return s === null ? [] : [{ semaine: s, texte: d ? typographier(d) : undefined }];
      }),
    });
  }

  const rendezVous: RendezVousDuPlan[] = liste(t.rendez_vous).flatMap((r) => {
    const d = date(r.date);
    const titre = texte(r.titre);
    const genre = r.genre;
    if (!d || !titre || (genre !== 'test' && genre !== 'fiche' && genre !== 'course')) return [];
    const dit = texte(r.texte);
    return [{ date: d, titre: typographier(titre), genre, semaine: r.semaine_du_lundi === true, texte: dit ? typographier(dit) : undefined }];
  });

  return {
    course: { nom, format, date: jour },
    debut,
    seancesParSemaine: seances,
    semaines: semaines.map((w) => w.type as TypeSemaine),
    volumes: semaines.map((w) => w.volume_min as number),
    etapes,
    recoit: { seances: recues, renfos },
    faitPourToi: faitPourToi(objet(t.fait_pour_toi)),
    chiffres: { depart, slDepart, slPlusLongue, plusGrosseSemaine },
    rendezVous,
    mots: liste(t.mots).flatMap((m) => {
      const mot = texte(m.mot);
      const definition = texte(m.definition);
      return mot && definition ? [{ mot, definition: typographier(definition) }] : [];
    }),
    noteTests: rendezVous.some((r) => r.genre === 'test') ? typographier(NOTE_TESTS) : undefined,
  };
}
