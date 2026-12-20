/**
 * LES CIBLES APRÈS UN TEST (689) : quand l'acheteur entre un test dans « Tes tests », le site écrit ses zones dans son
 * Nolio, puis ajoute les cibles aux séances À VENIR que l'app a posées. Une mise à jour (PATCH des étapes seules) : rien
 * n'est supprimé, la séance ne change pas, et le texte ne perd que la ligne « Sans test » de la valeur arrivée (714) ; une
 * séance ou un texte qu'il a retouché ou supprimé reste comme il l'a laissé. Ce qui manque se rattrape au passage de la nuit (lib/app/planVenduEnvoi.ts, envoyerLesPlansVendus).
 */
import { jourParis } from '@/lib/apercu';
import { compteDuCoach } from './ecriture';
import { appelNolio, listeNolio, moiNolio, refusNolio } from './nolio';
import {
  avecLignesSansTest, BUDGET_ENVOI_MS, empreinteDeCibles, empreinteDeTexte, filtrerCibles, garderLesPoses, lireLesPoses, lirePlanVendu, metriquesDisponibles,
  noterLEnvoi, prendreLeVerrou, profilDeLApp, rendreLeVerrou, requete, CHEMINS, type BilanEnvoi, type PlanVendu,
} from './planVenduEnvoi';
import { SCHEMA_VENDU } from './planVenduDonnees';
import { reperesDeBase } from './reperes';
import { clientService } from './supabase';
import { envoyerAvecRepli } from './trameNolio';
import { ecrireZonesNolio } from './zonesNolio';

const signature = (p: { vc_ms: number | null; fc_seuil1: number | null; v_seuil1_ms: number | null; fc_seuil2: number | null }) =>
  [p.vc_ms, p.fc_seuil1, p.v_seuil1_ms, p.fc_seuil2].map((x) => x ?? '').join('|');

/** Un plan envoyé en entier : ses zones si ses repères ont changé, puis les cibles qui manquent. null : rien à faire. */
export async function mettreAJourLesCibles(planId: string, { budgetMs = BUDGET_ENVOI_MS, aujourdhui = jourParis() } = {}): Promise<BilanEnvoi | null> {
  const debut = Date.now();
  const p = await lirePlanVendu(planId);
  const plan = p?.donnees.vendu.plan as unknown as PlanVendu | null | undefined;
  if (!p || !plan || p.donnees.vendu.arretee_le || p.nolio_statut !== 'actif' || !p.nolio_athlete_id || p.course_date < aujourdhui) return null;
  const profil = await profilDeLApp(p.compte_id);
  const dispo = metriquesDisponibles(profil);
  const sig = signature(profil);
  const envoi = p.donnees.vendu.envoi ?? { etat: 'en_cours' as const };
  const zonesAFaire = sig !== '|||' && envoi.profil !== sig;
  const poses = await lireLesPoses(planId);
  const originales = new Map(plan.semaines.flatMap((s) => s.nolio?.seances ?? []).map((x) => [x.id, x]));
  const manquantes = [...poses].flatMap(([cle, ligne]) => ligne.filter((x) => x.nolio_id && !x.genre
    && originales.get(x.jour_id)?.metriques.some((m) => dispo.has(m) && !(x.cibles ?? []).includes(m))).map((x) => ({ cle, x })));
  if (!zonesAFaire && !manquantes.length) return null;
  const coachId = await compteDuCoach();
  if (!coachId) throw new Error('compte du coach introuvable');
  if (!await prendreLeVerrou(planId, coachId)) return { plan: planId, quoi: 'envoi déjà en cours' };
  let ajoutees = 0;
  try {
    const d = { usr: p.nolio_athlete_id, moi: (await moiNolio()).id === p.nolio_athlete_id };
    const soucis: string[] = [];
    if (zonesAFaire) {
      const { zones } = await reperesDeBase();
      // Le moteur muet : les zones attendent la nuit suivante.
      if (zones.tableau.lignes.length) {
        soucis.push(...await ecrireZonesNolio(d.usr, d.moi, profil, zones).catch((e) => [e instanceof Error ? e.message : String(e)]));
        // Un refus de Nolio : les zones se retentent la nuit suivante.
        if (!soucis.length) await noterLEnvoi(p, { ...envoi, profil: sig });
      }
    }
    if (manquantes.length) {
      const params = new URLSearchParams({ date_from: aujourdhui, date_to: p.course_date });
      if (!d.moi) params.set('athlete', d.usr);
      const dansNolio = new Map((await listeNolio<{ id: string; revision?: string; date_start?: string }>(`planned/trainings/?${params}&with_revision=true`))
        .map((x) => [x.id, x]));
      for (const { cle, x } of manquantes) {
        if (Date.now() - debut > budgetMs) break;
        const vue = dansNolio.get(String(x.nolio_id));
        // Absente : passée, ou supprimée par lui. On ne la repose jamais.
        if (!vue || String(vue.date_start ?? '').slice(0, 10) <= aujourdhui) continue;
        let version = vue.revision ?? null;
        let texteIntact = true;
        if (version !== x.revision) {
          // Sa révision a bougé (déplacée, ou retouchée) : retouchée, elle reste comme il l'a laissée.
          const r = await appelNolio('GET', `${CHEMINS.seance}${x.nolio_id}/${requete(d)}`);
          if (r.statut !== 200 || !r.corps || empreinteDeCibles(r.corps) !== x.contenu) continue;
          version = (r.corps.revision as string) ?? version;
          texteIntact = empreinteDeTexte(r.corps) === x.texte;
        }
        const originale = originales.get(x.jour_id)!;
        const workout = filtrerCibles(originale.nolio.workout, dispo) as unknown;
        // 714 : la description repart sans la ligne de la valeur arrivée, sauf s'il a retouché le texte.
        const perimee = texteIntact && Object.keys(originale.sans_test ?? {}).some((m) => dispo.has(m));
        const texte = perimee ? avecLignesSansTest(originale.nolio, originale.sans_test, dispo).description_html : undefined;
        const r = await envoyerAvecRepli({ workout, ...(texte ? { description_html: texte } : {}) },
          (c) => appelNolio('PATCH', `${CHEMINS.seance}${x.nolio_id}/${requete(d)}`, c, version ? { 'If-Match': version } : {}));
        if (r.statut === 429) break;
        if (r.statut === 409) continue;
        if (r.statut !== 200) { soucis.push(refusNolio(r, `les cibles de la séance du ${String(originale.nolio.date_start)}`)); break; }
        const ligne = poses.get(cle)!;
        x.revision = (r.corps?.revision as string) ?? version;
        x.contenu = empreinteDeCibles(r.corps && Array.isArray(r.corps.workout) ? r.corps : { ...originale.nolio, workout });
        x.cibles = originale.metriques.filter((m) => dispo.has(m));
        if (texte) x.texte = empreinteDeTexte(r.corps?.description_html || r.corps?.description ? r.corps : { description_html: texte });
        await garderLesPoses(planId, coachId, cle, ligne);
        ajoutees += 1;
      }
    }
    if (soucis.length) console.error(`Cibles du plan ${planId} :`, soucis.join(' ; '));
    return { plan: planId, quoi: 'cibles à jour', poses: ajoutees, ...(soucis.length ? { erreur: soucis.join(' ; ') } : {}) };
  } finally {
    await rendreLeVerrou(planId);
  }
}

/** Après un test entré dans l'app : les plans achetés du compte. Rien à faire sans plan acheté. */
export async function apresUnTest(compteId: string): Promise<void> {
  const { data } = await clientService().from('plans').select('id').eq('compte_id', compteId).eq('schema', SCHEMA_VENDU);
  if (!data?.length) return;
  const { after } = await import('next/server');
  after(async () => {
    for (const p of data) {
      await mettreAJourLesCibles(String(p.id)).catch((e) => console.error(`Cibles du plan ${p.id} :`, e instanceof Error ? e.message : e));
    }
  });
}
