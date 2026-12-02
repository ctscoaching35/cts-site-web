import { NextResponse, type NextRequest } from 'next/server';
import { API_URL } from '@/lib/plan';
import type { Plan } from '@/lib/app/plan';
import { planAchete } from '@/lib/app/acheteurs';
import { quitterLAttenteDuProfil } from '@/lib/app/coaching';
import { objectifEcrit, reprogrammerSortie } from '@/lib/app/ecriture';
import { parametresDuObjectifV9 } from '@/lib/app/parametresPlanV9';
import { parametresDuPlanV9 } from '@/lib/app/passeUnPlanV9';
import { avecLeGpx } from '@/lib/app/gpxV9';
import { avecLesEntreesGardees } from '@/lib/app/entreesGardees';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { messageAuCoach } from '@/lib/app/erreursDuCoach';
import { garderLeGpxDuPlan, lireLaTraceV9 } from '@/lib/app/traceV9';
import { modifierLaCourseDeLObjectif } from '@/lib/app/modifierCourseObjectif';
import { coachConnecte } from '@/lib/app/nolio';
import { clientService } from '@/lib/app/supabase';
import { enTetesMoteur } from '@/lib/app/cleMoteur';

// CE QUE POST /v1/trame LIT D'UN OBJECTIF REFAIT, AVANT DE L'ENREGISTRER. Sous la 9.x, des paramètres à plat, ceux du passage du dimanche (lib/app/parametresPlanV9.ts), et non la forme rangée avec le plan
// (`champs`) : sans cela, le moteur refusait tout objectif modifié (vu le 26/11/2026). Ce qui est rangé ne change pas. Sous la 8.x, la forme rangée, comme avant.
async function pourLeMoteur(planId: string, parametres: Record<string, unknown>, plan: Plan, coache: boolean): Promise<Record<string, unknown>> {
  if (!(await moteurEstV9())) return parametres;
  const o = await objectifEcrit(planId);
  if (o) return parametresDuObjectifV9({ ...o, parametres, plan });
  // Un objectif envoyé en entier (avant le 19/10/2026) n'avait pas de paramètres, ni d'objectif écrit à relire : ceux qu'on vient de recevoir, sans sa fiche.
  return parametresDuPlanV9({ parametres, profil: {}, coache, accordLecture: false, premierLundi: plan.semaines.find((s) => s.lundi)?.lundi ?? null }, null);
}

// « Ajouter un athlète » et « Nouvel objectif » (CTS_NOLIO_CADRAGE.md, N1, N2, N5, N9) : le questionnaire rempli
// par le coach part au moteur avec le code du coach (CTS_CLE_COACH), sans paiement ; le plan est rangé dans le compte
// du coach, comme objectif de l'athlète (sa fiche, créée au premier objectif). Aucun compte
// ni e-mail pour l'athlète.
export async function POST(request: NextRequest) {
  const coach = await coachConnecte();
  const cle = process.env.CTS_CLE_COACH;
  if (!coach) return NextResponse.json({ message: 'Réservé au coach.' }, { status: 403 });
  // Sous la 9.x, la phrase simple à la place du nom de la variable et de Vercel (lib/app/erreursDuCoach.ts, décision 220 du coach, 24/11/2026, suite) ; le détail reste au journal du serveur.
  if (!cle) return NextResponse.json({ message: await messageAuCoach('Le code du coach (CTS_CLE_COACH) manque dans Vercel.') }, { status: 500 });
  const enTete: Record<string, string> = enTetesMoteur({ 'X-CTS-Coach': cle });
  const formulaire = await request.formData();
  const athleteDemande = String(formulaire.get('athlete_id') ?? '');
  // OM1 : un objectif demandé par le coaché ; sa trace, gardée avec la demande, part si le coach n'en donne pas d'autre.
  const demandeId = String(formulaire.get('demande_id') ?? '');
  const service0 = clientService();
  const { data: demande } = demandeId
    ? await service0.from('objectifs_demandes').select('id, gpx_chemin').eq('id', demandeId).eq('coach_id', coach.compteId).maybeSingle()
    : { data: null };
  formulaire.delete('demande_id');
  // « Modifier l'objectif » (décision coach du 22/10/2026) : l'objectif refait à sa place. En route, sa date, sa distance
  // et son format restent (les bandeaux posés dans Nolio en dépendent), sa durée et sa semaine rejointe aussi.
  const planModifie = String(formulaire.get('plan_id') ?? '');
  formulaire.delete('plan_id');
  const { data: ancien } = planModifie
    // Un objectif à l'ancien format, envoyé en entier (avant le 19/10/2026), passe au format semaine par semaine (décision
    // coach du 23/10/2026, « que tout se modifie ») : ses semaines déjà dans Nolio restent, gardées dans nolio_envois.
    ? await service0.from('plans').select('id, parametres, demarre_le').eq('id', planModifie).eq('compte_id', coach.compteId)
      .maybeSingle()
    : { data: null };
  // UN PLAN ACHETÉ (PL6, décision coach du 04/11/2026 au soir, « A ») : la règle des coachés, tout se modifie avant son
  // départ ; une fois parti, rien ici (le coach voit au cas par cas). Il garde la formule de son achat (sa durée) et son
  // coach de rattachement ; le moteur le refait comme un acheteur (la simulation d'achat du coach : ses gardes, ni
  // durée « auto » ni marqueur du coaching).
  const achete = planModifie && !ancien ? await planAchete(planModifie) : null;
  if (planModifie && !ancien && !achete) return NextResponse.json({ message: 'Cet objectif ne se modifie pas.' }, { status: 404 });
  if (achete?.demarre_le) {
    return NextResponse.json({ message: 'Sa préparation est partie dans Nolio : ce plan acheté ne se modifie plus ici. Vois avec lui au cas par cas.' }, { status: 422 });
  }
  if (achete) {
    let champs: Record<string, unknown>;
    try {
      champs = JSON.parse(String(formulaire.get('intake') ?? ''));
    } catch {
      return NextResponse.json({ message: 'Le formulaire n’a pas pu être lu. Recharge la page et recommence.' }, { status: 400 });
    }
    const avant = { ...achete.intake, ...((achete.parametres.champs ?? {}) as Record<string, unknown>) };
    formulaire.set('intake', JSON.stringify({ ...champs, duree_mois: avant.duree_mois }));
    enTete['X-CTS-Simulation'] = '1';
  }
  const anciensParametres = ((ancien ?? achete)?.parametres ?? {}) as Record<string, unknown>;
  if (ancien?.demarre_le) {
    const avant = (anciensParametres.champs ?? {}) as Record<string, unknown>;
    let champs: Record<string, unknown>;
    try {
      champs = JSON.parse(String(formulaire.get('intake') ?? ''));
    } catch {
      return NextResponse.json({ message: 'Le formulaire n’a pas pu être lu. Recharge la page et recommence.' }, { status: 400 });
    }
    const km = (v: unknown) => Number(String(v ?? '').replace(',', '.'));
    if (String(champs.date_course) !== String(avant.date_course) || km(champs.distance_km) !== km(avant.distance_km)
      || String(champs.format) !== String(avant.format)) {
      if (!(await moteurEstV9())) {
        return NextResponse.json({ message: 'Il est déjà en route : sa date, sa distance et son format ne changent plus. Pour une autre course, retire cet objectif et crée-en un nouveau.' }, { status: 422 });
      }
      // SOUS LA 9.x, EN COACHING (étape 7, lot 2a, décision du coach du 02/12/2026) : sa course change sans rien remettre à zéro, par la même fonction que le geste du coaché
      // (lib/app/modifierCourseObjectif.ts : mêmes garde-fous ; ni l'état, ni l'entrée, ni le départ, ni les semaines écrites ne bougent). Ses jours se changent à part.
      const memes = (a: unknown, b: unknown) => JSON.stringify(Array.isArray(a) ? a.map(String).sort() : String(a ?? ''))
        === JSON.stringify(Array.isArray(b) ? b.map(String).sort() : String(b ?? ''));
      if (['jours_disponibles', 'jour_sl', 'freq_hebdo'].some((k) => avant[k] !== undefined && !memes(champs[k], avant[k]))) {
        return NextResponse.json({ message: 'Enregistre d’abord sa course seule, puis ses jours.' }, { status: 422 });
      }
      const texte = (v: unknown) => (v === null || v === undefined ? '' : String(v));
      const r = await modifierLaCourseDeLObjectif(ancien.id, {
        date: texte(champs.date_course), distance_km: texte(champs.distance_km), dplus_m: texte(champs.dplus_m), dmoins_m: texte(champs.dmoins_m), temps_cible: texte(champs.temps_cible),
      }, { compteId: coach.compteId, coachId: coach.compteId });
      if (!r.ok) return NextResponse.json({ message: r.message }, { status: 422 });
      // Une nouvelle trace donnée avec : son profil s'ajoute, comme « Ajouter la trace ».
      const trace = formulaire.get('gpx');
      const profil = trace instanceof File && trace.size > 0 ? await lireLaTraceV9(trace) : null;
      if (profil && !(await garderLeGpxDuPlan(ancien.id, profil))) console.error(`Trace de ${ancien.id} : le profil n’a pas été gardé avec le plan.`);
      return NextResponse.json({ page: `/app/coach/plan/${ancien.id}`, message: r.message });
    }
    formulaire.set('intake', JSON.stringify({ ...champs, duree_mois: avant.duree_mois }));
  }
  const gpxDonne = formulaire.get('gpx');
  if (demande?.gpx_chemin && !(gpxDonne instanceof File && gpxDonne.size > 0)) {
    const { data: trace } = await service0.storage.from('plans-pdf').download(demande.gpx_chemin);
    if (trace) formulaire.set('gpx', new File([trace], 'trace.gpx', { type: 'application/gpx+xml' }));
  }
  // Sous le moteur v1 (9.x) seulement : le profil de la trace, lu par POST /v1/trace, est gardé avec les paramètres du plan (lib/app/gpxV9.ts) ; sous la 8.x, rien n'est appelé ni gardé de plus.
  const fichierGpx = formulaire.get('gpx');
  const gpxV9 = fichierGpx instanceof File && fichierGpx.size > 0 && (await moteurEstV9()) ? await lireLaTraceV9(fichierGpx) : null;
  const r1 = await fetch(`${API_URL}/v1/checkout`, { method: 'POST', body: formulaire, headers: enTete, cache: 'no-store' });
  const c1 = await r1.json().catch(() => null);
  if (!r1.ok || !c1?.session_id) {
    return NextResponse.json({ message: c1?.message || 'Le moteur n’a pas accepté le questionnaire.' }, { status: 422 });
  }
  const r2 = await fetch(`${API_URL}/v1/plans`, {
    method: 'POST', headers: { ...enTete, 'Content-Type': 'application/json' },
    body: JSON.stringify({ checkout_session_id: c1.session_id }), cache: 'no-store',
  });
  const c2 = await r2.json().catch(() => null);
  if (!r2.ok || !c2?.donnees_url) {
    return NextResponse.json({ message: c2?.message || 'La génération du plan n’a pas abouti.' }, { status: 502 });
  }
  const donnees: Plan = await (await fetch(`${API_URL}${c2.donnees_url}`, { cache: 'no-store', headers: enTetesMoteur() })).json();
  const service = clientService();
  if (ancien) {
    // Gardés : ses courses de préparation, son profil de coureur ; sa trace sans nouvelle trace ; en route, sa semaine
    // rejointe. Avant le départ, un départ programmé s'annule : le coach redémarre l'objectif.
    const nouveaux = (c2.parametres ?? {}) as Record<string, unknown>;
    const parametres = avecLeGpx({
      ...anciensParametres, ...nouveaux,
      plage_dominante: nouveaux.plage_dominante ?? anciensParametres.plage_dominante ?? null,
      bande_majeure: nouveaux.bande_majeure ?? anciensParametres.bande_majeure ?? null,
      ...(ancien.demarre_le ? { declaree_le: anciensParametres.declaree_le } : {}),
    }, gpxV9, anciensParametres);
    // Sous la 9.x, un objectif déjà parti garde ce que le site a posé dans ses réponses (son entrée, sa course d'avant, ce qu'il courait au départ) : lib/app/entreesGardees.ts.
    const gardes = ancien.demarre_le && (await moteurEstV9()) ? avecLesEntreesGardees(parametres, anciensParametres) : parametres;
    const r3 = await fetch(`${API_URL}/v1/trame`, {
      method: 'POST', headers: enTetesMoteur({ 'Content-Type': 'application/json' }), body: JSON.stringify({ parametres: await pourLeMoteur(ancien.id, gardes, donnees, true) }), cache: 'no-store',
    });
    if (!r3.ok) {
      const c3 = await r3.json().catch(() => null);
      return NextResponse.json({ message: c3?.message || 'Le moteur n’a pas accepté ces modifications.' }, { status: 422 });
    }
    const { error } = await service.from('plans').update({
      course_nom: donnees.course.nom, course_date: donnees.course.date, debut_plan: donnees.course.date_debut_plan,
      schema: donnees.schema, version_moteur: donnees.version_moteur, donnees, intake: c2.intake ?? {}, parametres: gardes, trame: null,
      coach_id: coach.compteId,
      ...(ancien.demarre_le ? {} : { depart_prevu: null }),
    }).eq('id', ancien.id);
    if (error) {
      console.error('Objectif modifié :', error.message);
      return NextResponse.json({ message: 'Les modifications n’ont pas pu être enregistrées. Réessaie.' }, { status: 500 });
    }
    return NextResponse.json({ page: `/app/coach/plan/${ancien.id}` });
  }
  if (achete) {
    // Comme un coaché avant son départ : tout est refait, sa trace gardée sans nouvelle trace. Son départ programmé
    // s'annule et le passage quotidien le reprogramme sur la nouvelle date ; pas encore invité, son invitation suit la
    // nouvelle date (lib/app/invitation.ts) ; déjà dans l'équipe, sa sortie suit la nouvelle course.
    const nouveaux = (c2.parametres ?? {}) as Record<string, unknown>;
    const parametres = avecLeGpx({
      ...anciensParametres, ...nouveaux,
      plage_dominante: nouveaux.plage_dominante ?? anciensParametres.plage_dominante ?? null,
      bande_majeure: nouveaux.bande_majeure ?? anciensParametres.bande_majeure ?? null,
    }, gpxV9, anciensParametres);
    const r3 = await fetch(`${API_URL}/v1/trame`, {
      method: 'POST', headers: enTetesMoteur({ 'Content-Type': 'application/json' }), body: JSON.stringify({ parametres: await pourLeMoteur(achete.id, parametres, donnees, false) }), cache: 'no-store',
    });
    if (!r3.ok) {
      const c3 = await r3.json().catch(() => null);
      return NextResponse.json({ message: c3?.message || 'Le moteur n’a pas accepté ces modifications.' }, { status: 422 });
    }
    const { error } = await service.from('plans').update({
      course_nom: donnees.course.nom, course_date: donnees.course.date, debut_plan: donnees.course.date_debut_plan,
      schema: donnees.schema, version_moteur: donnees.version_moteur, donnees, intake: c2.intake ?? {}, parametres, trame: null,
      depart_prevu: null,
    }).eq('id', achete.id).is('demarre_le', null);
    if (error) {
      console.error('Plan acheté modifié :', error.message);
      return NextResponse.json({ message: 'Les modifications n’ont pas pu être enregistrées. Réessaie.' }, { status: 500 });
    }
    if (achete.nolio_athlete_id) {
      await reprogrammerSortie(achete.nolio_athlete_id)
        .catch((e) => console.error(`Sortie de l’équipe du plan ${achete.id} :`, e instanceof Error ? e.message : e));
    }
    return NextResponse.json({ page: '/app/coach/chiffres?partie=plans' });
  }
  const { data: plan, error } = await service.from('plans').insert({
    compte_id: coach.compteId, course_nom: donnees.course.nom, course_date: donnees.course.date,
    debut_plan: donnees.course.date_debut_plan, schema: donnees.schema, version_moteur: donnees.version_moteur,
    donnees, intake: c2.intake ?? {},
    // L'écriture semaine par semaine (T3, 19/10/2026) : les paramètres du moteur ; le coach démarre l'objectif dans Nolio.
    ...(c2.parametres ? { parametres: avecLeGpx(c2.parametres, gpxV9), coach_id: coach.compteId } : {}),
  }).select('id').single();
  if (error || !plan) {
    console.error('Plan coaché :', error?.message);
    return NextResponse.json({ message: 'Le plan n’a pas pu être rangé. Réessaie.' }, { status: 500 });
  }
  // Plus de PDF rangé pour un objectif coaché (décisions coach du 19/10/2026 : le PDF a quitté l'app et l'espace coach) :
  // l'objectif se crée plus vite.
  const nom = String(c2.resume?.athlete || donnees.athlete.nom);
  // La fiche de l'athlète : celle d'un nouvel objectif si elle est au coach, sinon une nouvelle.
  let athleteId: string | null = null;
  if (athleteDemande) {
    const { data } = await service.from('athletes_coaches').select('id').eq('id', athleteDemande).eq('coach_id', coach.compteId).maybeSingle();
    athleteId = data?.id ?? null;
  }
  if (!athleteId) {
    const { data } = await service.from('athletes_coaches').insert({ coach_id: coach.compteId, nom }).select('id').single();
    athleteId = data?.id ?? null;
  }
  const { error: erreurCoaching } = athleteId
    ? await service.from('coaching').insert({ plan_id: plan.id, coach_id: coach.compteId, athlete_nom: nom, athlete_id: athleteId })
    : { error: { message: 'fiche de l’athlète non créée' } };
  if (erreurCoaching) {
    console.error('Coaching :', erreurCoaching.message);
    await service.from('plans').delete().eq('id', plan.id);
    return NextResponse.json({ message: 'Le plan n’a pas pu être rangé. Réessaie.' }, { status: 500 });
  }
  if (demande) await service.from('objectifs_demandes').update({ statut: 'validee', plan_id: plan.id }).eq('id', demande.id);
  // Une fiche créée d'elle-même depuis l'équipe Nolio : son premier objectif rempli, elle quitte la programmation à la main
  // (lot 2, 12/11/2026).
  if (athleteId) await quitterLAttenteDuProfil(coach.compteId, athleteId);
  return NextResponse.json({ page: `/app/coach/plan/${plan.id}` });
}
