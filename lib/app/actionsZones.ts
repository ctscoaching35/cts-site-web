'use server';
/**
 * « Tes zones » : enregistrer ou effacer le profil d'un plan (cadrage §7.1). La session est vérifiée,
 * le plan doit être à l'athlète (les règles de la base ne lui montrent que les siens), puis le serveur
 * écrit avec la clé de service, comme pour le reste. La FC n'est gardée qu'avec le consentement
 * explicite de l'athlète (Z2) ; un consentement déjà donné pour ce plan vaut pour les tests suivants. Un coaché garde
 * ses tests sur sa fiche (décision coach du 20/10/2026, « ça doit être vivant »).
 */
import { revalidatePath } from 'next/cache';
import { accordDeLAthlete, ficheAthlete, marquerTestsLus } from './coaching';
import { ficheDuCompte } from './demandes';
import { objectifEcrit, plansALaMain, zonesDeLaFicheVersNolio, zonesVersNolio } from './ecriture';
import { modifierLesChamps } from './dossier';
import { clientServeur, clientService } from './supabase';
import { lireEfforts, lireFc, messageSeuils, refusFc, seuilsIncoherents, vitesseCritique } from './zones';

export type EtatZones = { message: string; ok: boolean } | null;

const aujourdhui = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

// Un test de FC se vérifie contre l'autre seuil, déjà gardé ; la vitesse critique seule n'est pas concernée.
function seuilsRefuses(valeurs: Record<string, unknown>, garde: { fc_seuil1?: unknown; fc_seuil2?: unknown } | null | undefined): string | null {
  if (!('fc_seuil1' in valeurs) && !('fc_seuil2' in valeurs)) return null;
  const fc = (cle: 'fc_seuil1' | 'fc_seuil2') => Number(valeurs[cle] ?? garde?.[cle]) || null;
  return seuilsIncoherents(fc('fc_seuil1'), fc('fc_seuil2')) ? messageSeuils(fc('fc_seuil2')!) : null;
}

async function enregistrer(planId: string, consentement: boolean, valeurs: Record<string, unknown>): Promise<EtatZones> {
  const supabase = await clientServeur();
  const { data: session } = await supabase.auth.getClaims();
  const compteId = session?.claims?.sub;
  if (!compteId) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const coache = await enregistrerSurLaFiche(compteId, planId, valeurs);
  if (coache) return coache;
  const { data: plan } = await supabase.from('plans').select('id').eq('id', planId).maybeSingle();
  if (!plan) return { ok: false, message: 'Cette préparation n’est pas dans ton compte.' };
  const { data: existant } = await supabase.from('zones').select('plan_id, fc_seuil1, fc_seuil2').eq('plan_id', planId).maybeSingle();
  const refusSeuils = seuilsRefuses(valeurs, existant);
  if (refusSeuils) return { ok: false, message: refusSeuils };
  if (!existant && !consentement)
    return { ok: false, message: 'Coche la case pour que City to Summit garde tes valeurs : sans ton accord, rien n’est enregistré.' };
  const { error } = await clientService()
    .from('zones')
    .upsert({ plan_id: planId, compte_id: compteId, ...valeurs, maj_le: new Date().toISOString() });
  if (error) {
    console.error(`Tes zones, plan ${planId} :`, error.message);
    // La table des zones borne encore D′ (20 à 600 m) tant que la migration du 30/12/2026 n'est pas passée.
    return { ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie dans un moment.' };
  }
  // ZN1 : les mêmes zones dans Nolio, pour un plan écrit semaine par semaine.
  const o = await objectifEcrit(planId).catch(() => null);
  if (o) await zonesVersNolio(o).catch(() => null);
  revalidatePath('/app', 'layout');
  return { ok: true, message: 'C’est enregistré : tes séances affichent leurs nouveaux repères.' };
}

// Le test d'un coaché, sur sa fiche (décision coach du 20/10/2026) : avec l'accord donné à son coach (E3), sa source
// « saisi par l'athlète » ; ses zones suivent tout de suite (l'app et Nolio, ZN1), ses séances à partir de la semaine
// écrite le dimanche suivant (la semaine en cours ne se réécrit pas). Un test écrit dans ses semaines et pas encore lu
// est marqué lu, pour que la lecture dans Nolio ne revienne pas dessus. null : ce plan n'est pas l'un de ses objectifs.
async function enregistrerSurLaFiche(compteId: string, planId: string, valeurs: Record<string, unknown>): Promise<EtatZones> {
  const service = clientService();
  const moi = await ficheDuCompte(compteId);
  // Sans objectif (planId vide, décision coach du 20/10/2026) : sa fiche seule.
  const { data: lien } = moi && planId
    ? await service.from('coaching').select('plan_id').eq('plan_id', planId).eq('athlete_id', moi.id).maybeSingle()
    : { data: moi ? { plan_id: '' } : null };
  const fiche = lien && moi ? await ficheAthlete(moi.coach_id, moi.id) : null;
  if (!fiche || !moi) return null;
  if (!(await accordDeLAthlete(moi.coach_id, moi.id)))
    return { ok: false, message: 'Ton coach attend encore ton accord pour garder tes repères : réponds oui à son message, puis reviens ici.' };
  const refusSeuils = seuilsRefuses(valeurs, fiche);
  if (refusSeuils) return { ok: false, message: refusSeuils };
  const le = aujourdhui();
  const r3 = (x: unknown) => Math.round(Number(x) * 1000) / 1000;
  const sources = { ...fiche.reperes_sources };
  const maj: Record<string, unknown> = {};
  const lus: ['parole' | 'vitesse_critique' | 'fc_seuil2', Record<string, unknown>][] = [];
  if (typeof valeurs.fc_seuil1 === 'number') {
    const v1 = valeurs.v_seuil1_ms === null ? null : r3(valeurs.v_seuil1_ms);
    Object.assign(maj, { fc_seuil1: valeurs.fc_seuil1, v_seuil1_ms: v1 });
    sources.fc_seuil1 = { le, source: 'athlete' };
    lus.push(['parole', { fc_seuil1: valeurs.fc_seuil1, v_seuil1_ms: v1 }]);
  }
  if (typeof valeurs.vc_ms === 'number') {
    Object.assign(maj, { vc_ms: r3(valeurs.vc_ms), d_prime_m: Math.round(Number(valeurs.d_prime_m)) });
    sources.vc_ms = { le, source: 'athlete' };
    lus.push(['vitesse_critique', { vc_ms: maj.vc_ms, d_prime_m: maj.d_prime_m, le }]);
  }
  if (typeof valeurs.fc_seuil2 === 'number') {
    maj.fc_seuil2 = valeurs.fc_seuil2;
    sources.fc_seuil2 = { le, source: 'athlete' };
    lus.push(['fc_seuil2', { fc_seuil2: valeurs.fc_seuil2 }]);
  }
  const { error } = await modifierLesChamps(service, moi.id, { ...maj, reperes_sources: sources }, 'athlete', compteId);
  if (error) {
    console.error(`Tes zones, fiche ${moi.id} :`, error.message);
    return { ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie dans un moment.' };
  }
  for (const [cle, resultat] of lus) await marquerTestsLus(fiche, cle, resultat, 'athlete');
  const o = planId ? await objectifEcrit(planId).catch(() => null) : null;
  if (o) await zonesVersNolio(o).catch(() => null);
  else if (!planId) await zonesDeLaFicheVersNolio(moi.id).catch(() => null);
  revalidatePath('/app', 'layout');
  // C47 (audits du 05/11/2026) : programmé à la main ou sans objectif, aucune semaine ne s'écrit le dimanche ; c'est son
  // coach qui en tient compte. Validé par le coach le 05/11/2026 (1A).
  const aLaMain = !planId || (await plansALaMain().catch(() => new Set<string>())).has(planId);
  return { ok: true, message: aLaMain
    ? 'C’est enregistré, ton coach le voit : tes zones changent dès maintenant, et ton coach en tient compte pour ta semaine suivante.'
    : 'C’est enregistré, je le vois : tes zones changent dès maintenant, tes séances à partir de la semaine que je prépare dimanche.' };
}

// L'allure du palier, en deux champs (minutes, secondes) par km, comme le calculateur : un clavier de téléphone
// en chiffres n'a pas de « : ». undefined si les deux sont vides, null si elle est illisible ou hors de 2:30 à 12:00.
const lireAllurePalier = (form: FormData) => {
  let m = String(form.get('allure_min') ?? '').trim();
  let sec = String(form.get('allure_sec') ?? '').trim();
  // « 6:30 » écrit en entier dans la première case se lit aussi.
  const entiere = !sec && /^(\d{1,2})\s*[:'’.,h]\s*(\d{2})$/.exec(m);
  if (entiere) [m, sec] = [entiere[1], entiere[2]];
  if (!m && !sec) return undefined;
  if (!/^\d{1,2}$/.test(m) || !/^\d{0,2}$/.test(sec) || Number(sec || 0) > 59) return null;
  const t = Number(m) * 60 + Number(sec || 0);
  return t >= 150 && t <= 720 ? Math.round((1000 / t) * 1000) / 1000 : null;
};

export async function enregistrerParole(planId: string, _e: EtatZones, form: FormData): Promise<EtatZones> {
  const tape = String(form.get('fc') ?? '');
  const fc = lireFc(tape);
  if (fc === null) return { ok: false, message: refusFc('Test de la parole', tape) };
  const v = lireAllurePalier(form);
  if (v === null) return { ok: false, message: 'Écris ton allure en minutes et secondes, entre 2:30 et 12:00 par km : par exemple 6 et 00 pour 6:00/km.' };
  return enregistrer(planId, form.get('consentement') === 'on', {
    fc_seuil1: fc, fc_seuil1_le: aujourdhui(), v_seuil1_ms: v ?? null,
  });
}

export async function enregistrerFcSeuil2(planId: string, _e: EtatZones, form: FormData): Promise<EtatZones> {
  const tape = String(form.get('fc') ?? '');
  const fc = lireFc(tape);
  if (fc === null) return { ok: false, message: refusFc('FC au seuil 2', tape) };
  return enregistrer(planId, form.get('consentement') === 'on', { fc_seuil2: fc, fc_seuil2_le: aujourdhui() });
}

export async function enregistrerVitesseCritique(planId: string, _e: EtatZones, form: FormData): Promise<EtatZones> {
  const efforts = lireEfforts([1, 2].map((i) => [String(form.get(`duree${i}`) ?? ''), String(form.get(`distance${i}`) ?? '')]));
  if ('erreur' in efforts) return { ok: false, message: efforts.erreur };
  const [a, b] = efforts;
  const vc = vitesseCritique(a, b);
  if ('erreur' in vc) return { ok: false, message: vc.erreur };
  return enregistrer(planId, form.get('consentement') === 'on', {
    vc_ms: vc.vc_ms, d_prime_m: vc.d_prime_m, vc_efforts: [a, b], vc_le: aujourdhui(),
  });
}

export async function effacerZones(planId: string): Promise<void> {
  const supabase = await clientServeur();
  const { data: session } = await supabase.auth.getClaims();
  const { data: plan } = await supabase.from('plans').select('id').eq('id', planId).maybeSingle();
  if (!session?.claims?.sub || !plan) return;
  await clientService().from('zones').delete().eq('plan_id', planId).eq('compte_id', session.claims.sub);
  revalidatePath('/app', 'layout');
}
