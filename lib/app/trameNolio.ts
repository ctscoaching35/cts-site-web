import type { Genre, SeanceEnvoyee } from './coaching';

// L'empreinte d'une note ou d'un bandeau dans Nolio (l'API ne leur donne pas de révision) : ce que l'app y pose.
export const empreinte = (n: Record<string, unknown>) =>
  JSON.stringify([n.name ?? '', n.date_start ?? '', n.date_end ?? null, n.note_type ?? null, String(n.color ?? '').toLowerCase()]);

// L'EMPREINTE DU CONTENU D'UNE SÉANCE (D4, décision coach du 04/11/2026, « A ») : une retouche se juge sur le contenu de
// la séance, pas sur sa révision Nolio, qui change aussi quand le coach la déplace. Son nom, sa durée, son RPE et ses
// étapes (le genre, l'intensité, les répétitions, la durée ou la distance, les cibles) ; ni sa date, ni ses commentaires,
// ni sa description, ni sa couleur. Gardée à l'envoi (SeanceEnvoyee.contenu), comparée à la séance lue dans Nolio.
type Noeud = Record<string, unknown>;
const CLES_CIBLE = ['type', 'metric', 'percent', 'percent_max', 'zone', 'stream', 'rpe', 'value', 'value_max', 'unit'];
const mesure = (m: unknown) => {
  const x = (m ?? null) as { value?: unknown; unit?: unknown } | null;
  return x && typeof x.value === 'number' ? [x.value, x.unit ?? null] : null;
};
const noeudCanonique = (n: Noeud): unknown => [n.kind ?? null, n.intensity ?? null, typeof n.times === 'number' ? n.times : null,
  mesure(n.duration), mesure(n.distance),
  (Array.isArray(n.targets) ? (n.targets as Noeud[]) : []).map((c) => CLES_CIBLE.map((k) => c[k] ?? null)),
  (Array.isArray(n.steps) ? (n.steps as Noeud[]) : []).map(noeudCanonique)];
export const empreinteSeance = (s: Record<string, unknown>) => JSON.stringify([
  String(s.name ?? '').normalize('NFC').replace(/\s+/g, ' ').trim(), mesure(s.duration),
  typeof s.rpe === 'number' ? s.rpe : null, (Array.isArray(s.workout) ? (s.workout as Noeud[]) : []).map(noeudCanonique)]);

// La date d'un élément posé : le début gardé dans son empreinte ; vide si elle est illisible.
export function dateDe(x: SeanceEnvoyee) {
  try {
    return String((JSON.parse(x.revision ?? '') as unknown[])[1] ?? '');
  } catch {
    return '';
  }
}

export type Voulu = { genre: Genre; corps: Record<string, unknown> };

// Inchangé : même nom, même début. L'empreinte gardée vient de la réponse de Nolio, qui peut écrire autrement le type
// d'une note ou sa couleur : comparer le reste réécrirait pour rien un bandeau identique.
function inchange(x: SeanceEnvoyee, voulu: Voulu) {
  try {
    const [nom, debut] = JSON.parse(x.revision ?? '') as unknown[];
    return nom === (voulu.corps.name ?? '') && debut === (voulu.corps.date_start ?? '');
  } catch {
    return false;
  }
}
export type ActionTrame =
  | { quoi: 'garder'; x: SeanceEnvoyee; touche: boolean }
  | { quoi: 'reecrire'; x: SeanceEnvoyee; voulu: Voulu }
  | { quoi: 'retirer'; x: SeanceEnvoyee }
  | { quoi: 'poser'; jourId: string; voulu: Voulu };

// Ce que le réalignement de la trame fait de chaque élément (coaching.realignerTrame), sans rien écrire : passé, en
// cours, sans date lisible ou inchangé (même nom, même début), il est gardé ; supprimé ou retouché par le coach dans Nolio (sa version n'est
// plus celle de l'envoi), gardé aussi (touche) ; sinon réécrit s'il a changé, retiré si le plan ne l'a plus ; ce que
// le plan a de nouveau est posé. dansNolio : { identifiant : version } de ce qui est dans Nolio.
export function actionsTrame(posees: SeanceEnvoyee[], voulus: Map<string, Voulu>, dansNolio: Map<string, string>,
  aujourdhui: string): ActionTrame[] {
  const restant = new Map(voulus);
  const actions: ActionTrame[] = posees.map((x) => {
    const voulu = restant.get(x.jour_id);
    restant.delete(x.jour_id);
    const id = x.nolio_id ? String(x.nolio_id) : null;
    const version = id ? dansNolio.get(id) : undefined;
    if (dateDe(x) <= aujourdhui || (voulu && inchange(x, voulu))) return { quoi: 'garder', x, touche: false };
    if (!id || x.supprimee || version === undefined || version !== x.revision) {
      return { quoi: 'garder', x: id && version === undefined ? { ...x, supprimee: true } : x, touche: true };
    }
    return voulu ? { quoi: 'reecrire', x, voulu } : { quoi: 'retirer', x };
  });
  for (const [jourId, voulu] of restant) actions.push({ quoi: 'poser', jourId, voulu });
  return actions;
}

// Un texte en clair, en HTML, comme Nolio le garde (un paragraphe, les retours à la ligne gardés).
const enHtml = (t: string) => `<p>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</p>`;

// Ce que l'app réécrit d'une séance (tous les champs qu'elle pose, pour que rien de l'ancienne version ne reste),
// d'une note ou d'un bandeau.
export function corpsPatch(corps: Record<string, unknown>, genre: Genre) {
  if (genre === 'note') {
    const { name, date_start, note_type, color, description } = corps;
    return { name, date_start, note_type: note_type ?? null, color: color ?? null, description: description ?? '' };
  }
  if (genre === 'cycle') {
    const { name, date_start, date_end, color, description } = corps;
    // Sa description (le moteur 9.0.1 en écrit une) : la réécriture ne l'envoyait pas et l'ancienne restait (26/11/2026). En HTML, car sur un bandeau qui en a déjà une, Nolio refuse le texte en
    // clair (spécification de son API : « plain text is refused once a description exists »). Un bandeau sans description n'envoie rien : Nolio ne dit pas comment l'effacer.
    const texte = typeof description === 'string' ? description.trim() : '';
    return { name, date_start, date_end, color: color ?? null, ...(texte ? { description_html: enHtml(texte) } : {}) };
  }
  const { sport, name, date_start, duration, rpe, show_rpe, color, description, description_html, workout } = corps;
  return { sport, name, date_start, duration: duration ?? null, rpe: rpe ?? null, show_rpe: show_rpe ?? false, color: color ?? null,
    // La consigne mise en forme du moteur 9.1 (282) passe aussi à la réécriture ; sans elle, le texte comme avant.
    ...(typeof description_html === 'string' && description_html.trim() ? { description_html } : { description: description ?? '' }), workout: workout ?? null };
}

// LA CONSIGNE MISE EN FORME (282), AVEC UN FILET (le coach, 30/11/2026, « Oui, on part comme ça ») : si Nolio refuse une séance qui porte `description_html`, elle repart aussitôt sans ce champ, avec sa `description`
// en texte simple ; aucun coaché ne reste sans séance. Au journal, un nombre, sans nom. Pas sur un conflit (409, retouchée) ni un trop-plein d'appels (429) ; une erreur de Nolio (5xx) ne rejoue pas : la séance
// a pu être créée.
// Le texte simple tiré de la consigne mise en forme : le moteur peut ne plus envoyer `description`.
export function texteSimple(html: string): string {
  return html.replace(/<\/(p|div|li|h[1-6]|ul|ol)>|<br\s*\/?>/gi, '\n').replace(/<li[^>]*>/gi, '- ').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

let htmlRefusees = 0;
export async function envoyerAvecRepli<R extends { statut: number }>(corps: Record<string, unknown>, envoyer: (c: Record<string, unknown>) => Promise<R>): Promise<R> {
  const { description_html: html, description, ...reste } = corps;
  if (typeof html !== 'string' || !html.trim()) return envoyer(corps);
  // Jamais les deux champs ensemble : Nolio refuse (400) quand leurs textes diffèrent (constat du 30/11/2026).
  const r = await envoyer({ ...reste, description_html: html });
  if (r.statut < 400 || r.statut >= 500 || r.statut === 409 || r.statut === 429) return r;
  htmlRefusees += 1;
  console.warn(`description_html refusée : ${htmlRefusees}`);
  return envoyer({ ...reste, description: typeof description === 'string' && description.trim() ? description : texteSimple(html) });
}
