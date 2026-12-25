import Link from 'next/link';
import clsx from 'clsx';
import { notFound } from 'next/navigation';
import CadreCoach from '@/components/app/CadreCoach';
import hab from '@/components/app/habillage/habillage.module.css';
import { Carte, Surtitre } from '@/components/app/Ui';
import { garderObjectif, retirerObjectif } from '@/lib/app/actionsCoaching';
import { allureDepuisVitesse } from '@/lib/app/allureCoach';
import { objectifCoache } from '@/lib/app/coaching';
import { demandesDuCoach } from '@/lib/app/demandes';
import { lienDuPlan, planDeLObjectif, TEXTES_PLAN } from '@/lib/app/ecranPlanCoaching';
import { lienFicheCourse } from '@/lib/app/ficheCourse';
import { lienNolioAthlete } from '@/lib/app/liensNolio';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { motsDuCoach } from '@/lib/app/motsDuCoach';
import { exigerCoach } from '@/lib/app/nolio';
import { dateLongue, jMoins } from '@/lib/app/plan';
import { estPlanDeCoaching } from '@/lib/app/planCoachingDonnees';
import { plansDeCoachingDe } from '@/lib/app/planCoachingStockage';
import { aujourdhuiParis } from '@/lib/app/signauxSuivi';
import { clientService, espaceCoachOuvert } from '@/lib/app/supabase';

// Toujours calculée à la visite : la page lit la session du coach.
export const dynamic = 'force-dynamic';

// L'objectif d'un coaché, côté coach (25/12, 384) : son plan à générer ou déjà parti, sa fiche de course, et de quoi le retirer. Le plan est écrit en entier et se
// retouche dans Nolio : plus de semaines suivies ici (les données gardées restent en base). Ses courses de préparation sont sur sa fiche, sous l'objectif.
export default async function ObjectifCoache({ params }: { params: Promise<{ id: string }> }) {
  if (!espaceCoachOuvert()) notFound();
  const coach = await exigerCoach();
  const { id } = await params;
  const o = await objectifCoache(coach.compteId, id);
  if (!o) notFound();
  const mots = motsDuCoach(await moteurEstV9().catch(() => false));
  const { data: ligne } = await clientService().from('plans').select('parametres').eq('id', id).maybeSingle();
  const demandes = await demandesDuCoach(coach.compteId).catch(() => []);
  // La demande de retrait de l'athlète, en attente (décision coach du 20/10/2026).
  const retrait = demandes.find((d) => d.plan_id === id) ?? null;
  const nolio = o.athlete.nolio_athlete_id;
  const jour = aujourdhuiParis();
  const { course } = o.plan;
  const planDe = planDeLObjectif((await plansDeCoachingDe([id])).get(id));
  const fond = Boolean(o.plan.fond);
  // Un objectif créé d'un clic ne porte que sa course : ni fiche ni ancien questionnaire à rouvrir.
  const courseSeule = estPlanDeCoaching({ donnees: o.plan });
  const statut = planDe === 'envoye' ? 'plan envoyé dans Nolio' : planDe === 'a_reprendre' ? 'plan généré, envoi à reprendre' : 'plan à générer';
  const valeurs = [o.athlete.fc_seuil1 && mots.cibles.fc1(String(o.athlete.fc_seuil1)), o.athlete.v_seuil1_ms && mots.cibles.vs1(allureDepuisVitesse(o.athlete.v_seuil1_ms)),
    o.athlete.vc_ms && mots.cibles.vc(allureDepuisVitesse(o.athlete.vc_ms)), o.athlete.fc_seuil2 && mots.cibles.fc2(String(o.athlete.fc_seuil2))].filter(Boolean).join(' · ');
  return (
    <CadreCoach actif="athletes" titre={course.nom} surtitre={`Objectif · ${fond ? 'saison de fond' : statut}`} retour={{ href: `/app/coach/athlete/${o.athlete.id}`, libelle: o.athlete.nom }}
      phrase={<>
            {dateLongue(course.date, true)}{course.distance_km ? ` · ${Math.round(course.distance_km)} km` : ''}{course.dplus_m ? ` · ${mots.dplus(course.dplus_m.toLocaleString('fr-FR'))}` : ''}
            {course.temps_cible ? ` · chrono visé ${course.temps_cible}` : ''}{course.date >= jour ? ` · ${jMoins(jour, course.date)}` : ''}
            <br />
            {nolio ? '' : 'Pas encore associé à Nolio : choisis son nom sur sa fiche. '}{valeurs ? mots.cibles.liste(valeurs) : mots.cibles.sans}
      </>}
      action={<>
          {!courseSeule && !fond && ligne?.parametres && course.date >= jour && (
            <Link href={`/app/coach/nouveau?athlete=${o.athlete.id}&modifier=${id}`} className={clsx(hab.lienClair, hab.press)}>Modifier</Link>
          )}
          {!courseSeule && !fond && <a href={lienFicheCourse(id)} target="_blank" rel="noopener" className={clsx(hab.lienClair, hab.press)}>Fiche de course</a>}
          <a href={lienNolioAthlete(nolio)} target="_blank" rel="noopener" className={clsx(hab.lienClair, hab.press)}>Ouvrir dans Nolio</a>
      </>}>
      {retrait && (
        <Carte id="retrait" className="!p-5 space-y-3 border-[1.5px] border-ambre-bord scroll-mt-6">
          <p className="text-sm text-indigo">
            <strong>{o.athlete.nom}</strong> a retiré cet objectif de son calendrier. « Retirer l’objectif » le fait partir de ton espace et,
            dans Nolio, ce qui est encore à venir ; le passé reste. « Le garder » le remet dans son app.
          </p>
          <div className="flex flex-wrap gap-2">
            <form action={retirerObjectif.bind(null, id)}>
              <button type="submit" className="min-h-11 px-4 rounded-champ bg-indigo text-blanc text-sm font-bold">Retirer l’objectif</button>
            </form>
            <form action={garderObjectif.bind(null, retrait.id)}>
              <button type="submit" className="min-h-11 px-4 rounded-champ border border-indigo/25 bg-blanc text-indigo text-sm font-bold">Le garder</button>
            </form>
          </div>
        </Carte>
      )}

      {!fond && (
        <Carte className="!p-5 space-y-3.5">
          <Surtitre>Son plan</Surtitre>
          <p className="text-t-detail text-gris leading-relaxed">{planDe === 'envoye' ? TEXTES_PLAN.apresEnvoi : planDe === 'a_reprendre' ? TEXTES_PLAN.generePasParti : TEXTES_PLAN.unSeulGeste}</p>
          <Link href={lienDuPlan(id)} className="inline-flex items-center min-h-11 px-4 rounded-champ bg-vert text-blanc text-sm font-bold">
            {planDe === 'envoye' ? TEXTES_PLAN.voir : planDe === 'a_reprendre' ? TEXTES_PLAN.reprendreLEnvoi : TEXTES_PLAN.genererSonPlan} ›
          </Link>
        </Carte>
      )}

      <details className="bg-blanc rounded-bloc border border-indigo/[0.08] px-5 py-4 text-t-detail text-gris">
        <summary className="cursor-pointer min-h-8 font-bold text-indigo">Retirer cet objectif</summary>
        <p className="mt-2 mb-3 leading-relaxed">
          {ligne?.parametres
            ? 'Il quitte ton espace coach. Dans Nolio, ce qu’il a posé et qui est encore à venir part aussi (bandeaux, notes, séances, questionnaires, course) ; le passé reste.'
            : 'Il quitte ton espace coach. Les séances déjà envoyées restent dans Nolio.'}
        </p>
        <form action={retirerObjectif.bind(null, id)}>
          <button type="submit" className="min-h-11 px-4 rounded-champ border border-indigo/25 bg-blanc text-indigo font-bold">Retirer {course.nom}</button>
        </form>
      </details>
    </CadreCoach>
  );
}
