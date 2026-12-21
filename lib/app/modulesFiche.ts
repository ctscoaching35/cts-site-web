/**
 * Les trois modules de la fiche sur la page d'une course (maquette validée par le coach le 21/12/2026) : Parcours, Effort,
 * Nutrition. Pur : ce que chaque module dit selon ce qu'on sait de la course. Aucun chiffre n'est inventé : la distance et
 * le D+ viennent du calendrier, le reste de la fiche (le moteur) et de la stratégie gardée.
 * Sans temps visé, le moteur n'écrit pas de fiche (refus « temps_vise_manquant ») : le Parcours se lit alors d'après la
 * distance et le D+ seuls, avec la règle des quatre types de course (les mêmes seuils que le moteur).
 */
import { NOM_CLASSE, lireClasse, type Classe, type Dossier, type ReponseCourseLibre } from './courseLibre';
import { aUneTrace } from './ficheRecalcul';
import type { Course, ResumeFiche } from './saison';

export type CleModule = 'parcours' | 'effort' | 'nutrition';
// vide : cliquable, il dit ce qu'il attend ; grise : en attente d'une autre info ; partiel : commencé ; complet.
export type EtatModule = 'vide' | 'grise' | 'partiel' | 'complet';
export type ResumeModule = {
  cle: CleModule; etat: EtatModule; fort: string; sous: string;
  // L'étiquette d'un module commencé, et la ligne qui dit ce qui lui manque (titre, détail).
  pastille?: string; manque?: [string, string];
};

// Les ancres des adresses déjà partagées (#jour-j, #nutrition) et le module qu'elles déplient.
export const ANCRES: Record<CleModule, string> = { parcours: 'parcours', effort: 'jour-j', nutrition: 'nutrition' };
export function moduleDeLAncre(hash: string | null | undefined): CleModule | null {
  const h = (hash ?? '').replace(/^#/, '');
  if (h === 'effort') return 'effort';
  return (Object.keys(ANCRES) as CleModule[]).find((k) => ANCRES[k] === h) ?? null;
}

// La page de la course qui porte une fiche : l'ancienne adresse de la fiche y mène, son ancre gardée.
export function pageDeLaFiche(courses: Pick<Course, 'cle' | 'fiche'>[], idFiche: string, base = '/app/courses'): string | null {
  const c = courses.find((x) => x.fiche === `/app/courses/${idFiche}`);
  if (!c) return null;
  return `${base}${base.includes('?') ? '&' : '?'}c=${encodeURIComponent(c.cle)}`;
}
export const avecAncre = (adresse: string, hash: string | null | undefined) => {
  const m = moduleDeLAncre(hash);
  return m ? `${adresse}#${ANCRES[m]}` : adresse;
};
// L'identifiant de la fiche qu'une course porte, quand c'est une fiche de l'app (et non celle d'un plan).
export const idDeLaFiche = (fiche: string | null | undefined): string | null =>
  /^\/app\/courses\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|demo)$/i.exec(fiche ?? '')?.[1] ?? null;

// Le type d'une course d'après son dénivelé par kilomètre : roulant sous 10 m/km, vallonné de 10 à 30, raide de 30 à 50,
// très raide à 50 et plus (doctrine du 18/11/2026, la règle du moteur).
export function classeDeLaDensite(mkm: number): Classe {
  return mkm < 10 ? 'roulant' : mkm < 30 ? 'vallonne' : mkm < 50 ? 'montagne' : 'montagne_raide';
}
export function densiteDe(km: number | null | undefined, dplus: number | null | undefined): number | null {
  if (!km || km <= 0 || dplus == null || dplus < 0) return null;
  return dplus / km;
}

// Ce que dit une fiche lue en entier, dans la forme du résumé que le calendrier range (lib/app/dossiersGratuit.ts).
export function resumeDeLaFiche(d: Dossier): ResumeFiche {
  const c = d.reponse.course;
  const e = d.reponse.effort_jour_j;
  return { classe: c.classe, densite: c.densite_mkm, temps: c.temps_cible, trace: Boolean(aUneTrace(d)), duree: e.duree, plat: e.plat.libelle,
    cote: e.cote.libelle, descente: null, nutrition: d.strategie?.cartes ?? null };
}

const SANS_TRACE = 'Sans trace : la fiche part du dénivelé total.';
const AVEC_TRACE = 'Profil et pentes établis à partir de sa trace GPX.';
const MANQUE_TRACE: [string, string] = ['Ajouter la trace GPX', 'Pour le profil et les pentes.'];
const typeEtDensite = (classe: Classe | null, densite: number | null) =>
  [classe ? NOM_CLASSE[classe] : null, densite != null ? `${Math.round(densite)} m D+/km` : null].filter(Boolean).join(' · ');

export function modulesDeLaCourse(c: Pick<Course, 'km' | 'dplus' | 'resume'>): ResumeModule[] {
  const r = c.resume ?? null;
  const densite = r?.densite ?? densiteDe(c.km, c.dplus);
  const classe = (r ? lireClasse(r.classe) : null) ?? (densite != null ? classeDeLaDensite(densite) : null);

  const parcours: ResumeModule = densite == null
    ? { cle: 'parcours', etat: 'vide', fort: 'Donner la distance et le D+', sous: 'Ou ajoute la trace GPX : elle donne les deux.' }
    : r?.trace
      ? { cle: 'parcours', etat: 'complet', fort: typeEtDensite(classe, densite), sous: AVEC_TRACE }
      : { cle: 'parcours', etat: 'partiel', pastille: 'trace à ajouter', fort: typeEtDensite(classe, densite), sous: SANS_TRACE, manque: MANQUE_TRACE };

  const effort: ResumeModule = r?.plat
    ? { cle: 'effort', etat: 'complet', fort: `Sur le plat : ${r.plat}`,
      sous: [r.cote ? `Dans les côtes : ${r.cote}.` : null, r.duree ? `Pour ${r.duree} d’effort.` : null].filter(Boolean).join(' ') }
    : { cle: 'effort', etat: 'vide', fort: 'Choisir ton temps visé', sous: 'Ton effort du jour J part de lui.' };

  const glucides = r?.nutrition?.find((x) => x.nom === 'Glucides');
  const boisson = r?.nutrition?.find((x) => x.nom === 'Boisson');
  const nutrition: ResumeModule = !r?.temps
    ? { cle: 'nutrition', etat: 'grise', fort: 'Préparer ta nutrition', sous: 'Elle part de ton temps visé : choisis-le d’abord.' }
    : glucides
      ? { cle: 'nutrition', etat: 'complet', fort: `${glucides.valeur} de glucides ${glucides.sous}`.trim(),
        sous: boisson ? `Boisson : ${boisson.valeur} ${boisson.sous}`.trim() : 'Ta stratégie est gardée.' }
      : r.nutrition
        ? { cle: 'nutrition', etat: 'complet', fort: 'Ta stratégie est gardée', sous: 'Avec le calculateur CTS.' }
        : { cle: 'nutrition', etat: 'vide', fort: 'Préparer ta nutrition', sous: 'Glucides et boisson, heure par heure, avec le calculateur CTS.' };
  return [parcours, effort, nutrition];
}

/**
 * Les mêmes modules pour la course d'un PLAN (l'objectif d'un acheteur ou d'un coaché, une course de préparation), sur la
 * même page (21/12/2026). Le plan garde ses données : la ligne du Parcours dit le type que le moteur a rendu pour cette
 * course, sinon la distance et le D+ tels que le plan les écrit ; l'Effort n'existe que si le moteur a répondu (le plan n'a
 * pas de grille d'effort à lui) ; la Nutrition lit la stratégie gardée. Rien n'est calculé ici.
 * completer : la personne peut donner elle-même ce qui manque (la trace de l'objectif d'un acheteur). Sinon le module se lit,
 * sans étiquette « à compléter » (une course écrite par le coach n'attend rien du coaché).
 */
export type ResumeModuleDuPlan = Omit<ResumeModule, 'etat'> & { etat: EtatModule | 'neutre' };
export function modulesDuPlan(f: {
  mesure: string; temps: string | null; trace: boolean; reponse: ReponseCourseLibre | null;
  nutrition: ResumeFiche['nutrition']; completer: boolean;
}): ResumeModuleDuPlan[] {
  const r = f.reponse;
  const e = r?.effort_jour_j ?? null;
  // Un plan a toujours son temps visé : sa nutrition n'attend jamais (le tiret ne s'affiche nulle part).
  const [, effort, nutrition] = modulesDeLaCourse({ km: null, dplus: null, resume: {
    classe: r?.course.classe ?? null, densite: r?.course.densite_mkm ?? null, temps: f.temps || '-', trace: f.trace,
    duree: e?.duree ?? null, plat: e?.plat.libelle ?? null, cote: e?.cote.libelle ?? null, descente: null, nutrition: f.nutrition,
  } });
  const parcours: ResumeModuleDuPlan = {
    cle: 'parcours', etat: f.trace ? 'complet' : f.completer ? 'partiel' : 'neutre',
    fort: (r ? typeEtDensite(lireClasse(r.course.classe), r.course.densite_mkm) : '') || f.mesure,
    sous: f.trace ? AVEC_TRACE : SANS_TRACE,
    ...(!f.trace && f.completer ? { pastille: 'trace à ajouter', manque: MANQUE_TRACE } : {}),
  };
  return r ? [parcours, effort!, nutrition!] : [parcours, nutrition!];
}

// L'étiquette de « Sa fiche » : combien de modules ont commencé, ou « complète ».
export function compteDesModules(modules: { etat: string }[]): { complete: boolean; texte: string } {
  const complete = modules.every((m) => m.etat === 'complet');
  const commences = modules.filter((m) => m.etat === 'complet' || m.etat === 'partiel').length;
  return { complete, texte: complete ? 'complète' : `${commences} sur ${modules.length}` };
}
