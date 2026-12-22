/**
 * CE QUE LE REPORT DES CORRECTIONS DU MOTEUR FAIT DE CHAQUE ÉLÉMENT D'UN PLAN DE COACHING (772, 773). Pur : sans réseau ni base ; il ne
 * fait que décider, lib/app/planCoachingCorrections.ts écrit. Jamais une suppression, jamais un déplacement.
 *
 * LA RÈGLE, à partir du lundi qui suit (jamais la semaine en cours) :
 *   - une séance n'est INTACTE que si on le prouve : la révision Nolio est celle de la pose, et sa date est celle posée. Sinon elle reste.
 *   - intacte, elle n'est réécrite que si le moteur a changé ce qu'il écrit pour elle, et seuls les champs changés partent ;
 *   - une séance absente n'est jamais reposée ; ce que le coach a ajouté n'est jamais touché ;
 *   - une semaine « touchée » (une séance modifiée, déplacée, supprimée ou ajoutée) ne reçoit ni ajout ni repose : des contenus seulement.
 */
import { avecLignesSansTest, elementsDeLaSemaine, filtrerCibles, type Element, type Pose, type SemaineVendue,
  empreinteDeCibles, empreinteDeTexte } from './planVenduEnvoi';
import { texteSimple } from './trameNolio';

export type Vue = Record<string, unknown> & { id: string; date_start?: string; revision?: string };
export type DansNolio = { seances: Vue[]; notes: Vue[]; courses: Vue[] };
export type Base = NonNullable<Pose['moteur']>;
export type Nomme = { date: string; nom: string };
export type Correction = { cle: string; element: Element; pose: Pose; champs: Record<string, unknown>; base: Base };
export type APoser = { cle: string; element: Element; base: Base | null };
export type Decisions = {
  corrections: Correction[];
  // Nouvelles (ajouts) ou refusées par Nolio à l'envoi (reposes) : posées.
  ajouts: APoser[]; reposes: APoser[];
  // Nouvelles qu'on ne pose pas : notées pour que « Reprendre l'envoi » ne les pose pas non plus.
  ecartees: { cle: string; id: string }[];
  laissees: (Nomme & { raison: 'retouchee' | 'supprimee' | 'improuvable' | 'disparue' | 'nouvelle' | 'refusee' | 'incertaine' })[];
  notesNonReportees: number;
};

export const lundiDe = (iso: string): string => {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
/** Le lundi qui SUIT `jour` (strictement) : la semaine en cours ne se touche jamais, même un lundi. */
export const lundiSuivant = (jour: string): string => {
  const d = new Date(`${lundiDe(jour)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7);
  return d.toISOString().slice(0, 10);
};

// Comparaison sans l'ordre des clés : la base (jsonb) ne le garde pas.
export const canonique = (v: unknown): string => JSON.stringify(v ?? null, (_, x) =>
  (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

export const corpsDe = (b: Base, dispo: Set<string>) => avecLignesSansTest({ ...b.nolio, workout: filtrerCibles(b.nolio.workout, dispo) }, b.sans_test, dispo);
export const basesDesSeances = (semaines: SemaineVendue[]): Map<string, Base> => new Map(semaines.flatMap((s) => s.nolio?.seances ?? [])
  .map((x) => [x.id, { nolio: x.nolio, ...(x.sans_test ? { sans_test: x.sans_test } : {}) }]));

// Jamais `date_start` : rien ne se déplace.
const CHAMPS = ['sport', 'name', 'duration', 'rpe', 'show_rpe', 'color', 'workout'] as const;
export function champsChanges(avant: Record<string, unknown>, apres: Record<string, unknown>): Record<string, unknown> {
  const c: Record<string, unknown> = {};
  for (const k of CHAMPS) if (canonique(avant[k]) !== canonique(apres[k])) c[k] = apres[k] ?? null;
  if (canonique([avant.description_html, avant.description]) !== canonique([apres.description_html, apres.description])) {
    if (typeof apres.description_html === 'string' && apres.description_html.trim()) c.description_html = apres.description_html;
    else c.description = apres.description ?? '';
  }
  return c;
}

const jour = (v: unknown) => String(v ?? '').slice(0, 10);
const tableau = (revision: unknown): unknown[] => { try { return JSON.parse(String(revision)) as unknown[]; } catch { return []; } };
const texteDe = (n: Record<string, unknown>) => texteSimple(String(n.description_html || n.description || '')).replace(/\s+/g, ' ').trim();

export function decider({ anciennes, nouvelles, poses, dansNolio, dispo, lundi, course }: {
  anciennes: SemaineVendue[]; nouvelles: SemaineVendue[]; poses: Map<string, Pose[]>; dansNolio: DansNolio; dispo: Set<string>;
  lundi: string; course: Element;
}): Decisions {
  const d: Decisions = { corrections: [], ajouts: [], reposes: [], ecartees: [], laissees: [], notesNonReportees: 0 };
  const cleDe = (n: number) => `vendu:S${n}`;
  const elements = (ss: SemaineVendue[]) => new Map(ss.flatMap((s) => elementsDeLaSemaine(s, dispo, lundi)
    .map((e) => [e.id, { cle: cleDe(s.numero), e }] as const)));
  const avant = elements(anciennes);
  const apres = elements(nouvelles);
  const basesAvant = basesDesSeances(anciennes);
  const basesApres = basesDesSeances(nouvelles);
  const lignes = [...poses].flatMap(([cle, l]) => l.map((pose) => ({ cle, pose })));
  const posees = new Map(lignes.map((x) => [x.pose.jour_id, x]));
  const vues = new Map([...dansNolio.seances, ...dansNolio.notes].map((v) => [String(v.id), v]));
  const touchees = new Set<string>();
  const disparues = new Set<string>();
  const envoyees = new Set<string>();

  // Ce qu'il a ajouté : tout ce que Nolio montre et que le site n'a pas posé.
  const nosIds = new Set(lignes.map((x) => String(x.pose.nolio_id ?? '')));
  // Une pose restée sans réponse (coupure) : retrouvée par son nom et sa date, elle est à nous ; absente, elle n'est jamais reposée.
  for (const { pose } of lignes) {
    if (!pose.tentative) continue;
    const e = apres.get(pose.jour_id)?.e ?? avant.get(pose.jour_id)?.e;
    if (!e || e.date < lundi) continue;
    const vue = [...dansNolio.seances, ...dansNolio.notes].find((v) => !nosIds.has(String(v.id)) && v.name === e.corps.name && jour(v.date_start) === e.date);
    if (vue) nosIds.add(String(vue.id));
    else if (e.genre === 'seance') d.laissees.push({ date: e.date, nom: String(e.corps.name ?? ''), raison: 'incertaine' });
  }
  for (const v of [...dansNolio.seances, ...dansNolio.notes, ...dansNolio.courses.filter((c) => jour(c.date_start) !== course.date)]) {
    if (!nosIds.has(String(v.id))) touchees.add(lundiDe(jour(v.date_start)));
  }

  for (const { cle, pose } of lignes) {
    if (!pose.nolio_id || pose.genre === 'course' || pose.genre === 'cycle') continue;
    const vue = vues.get(String(pose.nolio_id));
    // Déplacé : la semaine d'arrivée est touchée, quelle que soit celle de départ.
    if (pose.genre === 'note') {
      const [nom, date] = tableau(pose.revision);
      const posee = jour(date);
      if (vue && jour(vue.date_start) !== posee) touchees.add(lundiDe(jour(vue.date_start)));
      if (posee < lundi) continue;
      const voulue = avant.get(pose.jour_id)?.e.corps;
      if (!vue || jour(vue.date_start) !== posee || vue.name !== nom || (voulue && texteDe(vue) && texteDe(vue) !== texteDe(voulue))) touchees.add(lundiDe(posee));
      continue;
    }
    const base = pose.moteur ?? basesAvant.get(pose.jour_id);
    const posee = jour(base?.nolio.date_start);
    if (vue && posee && jour(vue.date_start) !== posee) touchees.add(lundiDe(jour(vue.date_start)));
    if (!base || posee < lundi) continue;
    const semaine = lundiDe(posee);
    envoyees.add(semaine);
    const nom = { date: posee, nom: String(base.nolio.name ?? '') };
    const nouvelle = apres.get(pose.jour_id);
    if (!nouvelle) disparues.add(semaine);
    if (!vue) { touchees.add(semaine); d.laissees.push({ ...nom, raison: 'supprimee' }); continue; }
    const prouvee = Boolean(pose.revision) && !pose.retrouvee;
    // Double verrou : la révision de Nolio, et ce qu'on a posé relu dans la séance (contenu, texte), quand la liste le rend. Au
    // moindre écart, la séance est tenue pour retouchée : on la laisse.
    const memeContenu = !pose.contenu || !Array.isArray(vue.workout) || empreinteDeCibles(vue) === pose.contenu;
    const memeTexte = !pose.texte || !texteDe(vue) || empreinteDeTexte(vue) === pose.texte;
    const intacte = prouvee && vue.revision === pose.revision && jour(vue.date_start) === posee && memeContenu && memeTexte;
    if (!intacte) touchees.add(semaine);
    if (!nouvelle) { d.laissees.push({ ...nom, raison: 'disparue' }); continue; }
    const baseApres = basesApres.get(pose.jour_id)!;
    const champs = champsChanges(corpsDe(base, dispo), corpsDe(baseApres, dispo));
    if (!intacte) {
      // Nommée même si le moteur ne la change pas : c'est une retouche que le coach doit retrouver.
      d.laissees.push({ ...nom, raison: prouvee ? 'retouchee' : 'improuvable' });
      continue;
    }
    if (Object.keys(champs).length) d.corrections.push({ cle, element: nouvelle.e, pose, champs, base: baseApres });
  }

  // Ce que Nolio avait refusé à l'envoi (rien n'y est) et les séances que la nouvelle version ajoute.
  for (const [id, { cle, e }] of apres) {
    const deja = posees.get(id)?.pose;
    const refusee = Boolean(deja?.erreur);
    const nouvelle = !deja && !avant.has(id) && e.genre === 'seance';
    // Une note que la nouvelle version date autrement, dans une semaine déjà partie : « Reprendre l'envoi » ne la posera pas en double.
    if (!deja && !avant.has(id) && e.genre !== 'seance' && envoyees.has(lundiDe(e.date))) { d.ecartees.push({ cle, id }); d.notesNonReportees += 1; }
    if (!refusee && !nouvelle) continue;
    const date = e.genre === 'cycle' ? jour(e.corps.date_start) : e.date;
    if (date < lundi) continue;
    const semaine = lundiDe(date);
    const nom = { date, nom: String(e.corps.name ?? '') };
    const base = basesApres.get(id) ?? null;
    if (refusee) {
      if (touchees.has(semaine)) d.laissees.push({ ...nom, raison: 'refusee' });
      else d.reposes.push({ cle: posees.get(id)!.cle, element: e, base });
    } else if (envoyees.has(semaine) && !touchees.has(semaine) && !disparues.has(semaine)) {
      // Une séance partie de la même semaine : la nouvelle la remplacerait, elle ferait double.
      d.ajouts.push({ cle, element: e, base });
    } else {
      d.ecartees.push({ cle, id });
      d.laissees.push({ ...nom, raison: 'nouvelle' });
    }
  }

  // La course refusée à l'envoi, si rien n'est à sa date dans Nolio.
  const refusDeLaCourse = poses.get('vendu:course')?.[0]?.erreur;
  if (refusDeLaCourse && course.date >= lundi && !dansNolio.courses.some((c) => jour(c.date_start) === course.date)) {
    if (touchees.has(lundiDe(course.date))) d.laissees.push({ date: course.date, nom: String(course.corps.name ?? ''), raison: 'refusee' });
    else d.reposes.push({ cle: 'vendu:course', element: course, base: null });
  }

  // Notes et bandeaux : Nolio n'en donne pas de révision, rien ne prouve qu'ils sont intacts, ils ne sont pas réécrits.
  const texte = (e: Element) => canonique([e.corps.name, texteDe(e.corps)]);
  for (const [id, { e }] of apres) {
    if (e.genre !== 'seance' && avant.has(id) && texte(e) !== texte(avant.get(id)!.e)) d.notesNonReportees += 1;
  }
  return d;
}
