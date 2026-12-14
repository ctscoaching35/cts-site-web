/**
 * Modifier et compléter une fiche déjà gardée (demande du coach du 14/12/2026). Pur, hors l'appel au moteur : ce qui repart,
 * ce qui se garde de l'ancienne fiche, et quand des repères nouveaux demandent un recalcul. Le fichier GPX n'étant conservé
 * nulle part, une fiche modifiée sans nouveau fichier garde le profil déjà établi, tant que la distance et le D+ ne bougent pas.
 */
import {
  allegerReponse, appelerCourseLibre, construireDemande, type DemandeCourseLibre, type Dossier, type EntreesDossier,
  type ReponseCourseLibre, type SaisieCourse,
} from './courseLibre';

export type Reperes = DemandeCourseLibre['reperes'] | null;

export const saisieDeLaFiche = (d: Dossier): SaisieCourse => ({
  nom: d.reponse.course.nom ?? '', date: d.reponse.course.date, temps: d.entrees.temps_cible,
  distance: String(d.reponse.course.distance_km).replace('.', ','), dplus: String(Math.round(d.reponse.course.dplus_m)),
});

export const aUneTrace = (d: Dossier) => d.reponse.course.trace && !d.reponse.course.trace_ignoree && Boolean(d.reponse.profil.points);

const nombreDe = (t: string) => Number(t.replace(/\s/g, '').replace(',', '.'));
export const memeParcours = (r: ReponseCourseLibre, s: SaisieCourse) =>
  Math.abs(nombreDe(s.distance) - r.course.distance_km) < 0.05 && Math.round(nombreDe(s.dplus)) === Math.round(r.course.dplus_m);

// La nouvelle réponse (temps, date, repères) avec le parcours établi par la trace d'origine.
export function garderLaTrace(ancienne: ReponseCourseLibre, nouvelle: ReponseCourseLibre): ReponseCourseLibre {
  return {
    ...nouvelle,
    course: { ...nouvelle.course, trace: true, dmoins_m: ancienne.course.dmoins_m, dmoins_estime: ancienne.course.dmoins_estime },
    profil: ancienne.profil, pentes: ancienne.pentes, secteurs: ancienne.secteurs,
    determinants: { ...nouvelle.determinants, mecanique: ancienne.determinants.mecanique, sans_trace: null },
  };
}

const empreinte = (r: Reperes | undefined) => JSON.stringify([r?.vc_ms ?? null, r?.fc_seuil1 ?? null, r?.fc_seuil2 ?? null]);
// Des repères nouveaux (un test fait, une valeur changée) demandent de recalculer. Sans aucun repère lu, on ne touche à rien :
// une lecture manquée n'efface pas les zones d'une fiche.
export const reperesOntChange = (d: Dossier, reperes: Reperes) => Boolean(reperes) && empreinte(reperes) !== empreinte(d.entrees.reperes);

export type Recalcul = { ok: true; entrees: EntreesDossier; reponse: ReponseCourseLibre } | { ok: false; message: string };

export async function recalculerFiche(d: Dossier, saisie: SaisieCourse, reperes: Reperes, gpx: Blob | null = null,
  appel: typeof fetch = fetch): Promise<Recalcul> {
  const garder = !gpx && aUneTrace(d) && memeParcours(d.reponse, saisie);
  // Une trace remplacée : la distance et le D+ viennent d'elle, sauf s'ils ont été retapés.
  const aSaisir = gpx && aUneTrace(d) && memeParcours(d.reponse, saisie) ? { ...saisie, distance: '', dplus: '' } : saisie;
  const demande: DemandeCourseLibre = { ...construireDemande(aSaisir, { reperes }), ...(d.entrees.experience ? { experience: d.entrees.experience } : {}) };
  const r = await appelerCourseLibre(demande, gpx, appel);
  if (!r.ok) return { ok: false, message: r.message };
  const reponse = garder ? garderLaTrace(d.reponse, r.reponse) : allegerReponse(r.reponse);
  return { ok: true, entrees: { ...demande, trace: Boolean(gpx) || garder }, reponse };
}
