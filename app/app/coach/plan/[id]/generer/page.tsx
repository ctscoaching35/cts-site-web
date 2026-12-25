import Link from 'next/link';
import { notFound } from 'next/navigation';
import CadreCoach from '@/components/app/CadreCoach';
import GenererLePlan, { type Formulaire } from '@/components/app/coach/GenererLePlan';
import { Carte, LIEN } from '@/components/app/Ui';
import { jourParis } from '@/lib/apercu';
import { preparerLePlan } from '@/lib/app/actionsPlanCoaching';
import { chargeDepuisNolio, objectifCoache } from '@/lib/app/coaching';
import { demonstrationCoachOuverte } from '@/lib/app/demonstrationCoachPorte';
import { etatDeDemonstration, etatVoulu } from '@/lib/app/demonstrationCoachPlan';
import { departPropose, etatDuBouton, lienDuPlan, TEXTES_PLAN } from '@/lib/app/ecranPlanCoaching';
import { exigerCoach } from '@/lib/app/nolio';
import { plansDeCoachingDe } from '@/lib/app/planCoachingStockage';
import { dateLongue, jMoins } from '@/lib/app/plan';
import { clientService, espaceCoachOuvert } from '@/lib/app/supabase';

// Toujours calculée à la visite : la page lit la session du coach.
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// LE PLAN D'UN COACHING, L'ÉCRAN DU COACH (21/12, décisions 732 à 746) : préparer, puis générer et envoyer d'un seul geste dans le Nolio du coaché (pas de relecture ici). La page ne fait que LIRE
// (le formulaire prérempli, par `preparerLePlan`, qui n'écrit rien et n'envoie rien) ; générer et envoyer ne partent que d'un clic, dans
// components/app/coach/GenererLePlan.tsx. Un objectif déjà lancé par l'ancienne écriture, semaine par semaine, n'a pas de génération : une phrase le dit.
// En démonstration (coachés fictifs) : ?etat=reprise, ?etat=envoye montrent les états d'après ; rien ne s'enregistre, rien ne part.
type Saisie = Parameters<typeof preparerLePlan>[1];

export default async function PlanDeCoaching({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ etat?: string }> }) {
  if (!espaceCoachOuvert()) notFound();
  const coach = await exigerCoach();
  const { id } = await params;
  const o = await objectifCoache(coach.compteId, id);
  if (!o) notFound();
  const { data: ligne } = await clientService().from('plans').select('demarre_le, course_nom, course_date, parametres').eq('id', id).maybeSingle();
  if (!ligne || (ligne.parametres as { fond?: unknown } | null)?.fond) notFound();
  const demonstration = demonstrationCoachOuverte();
  const voulu = demonstration ? etatVoulu((await searchParams).etat) : 'aucun';
  const jour = jourParis();
  const course = { nom: String(ligne.course_nom ?? ''), date: String(ligne.course_date ?? '') };
  const stocke = (await plansDeCoachingDe([id])).get(id) ?? null;
  const ancien = etatDuBouton({ demarre_le: ligne.demarre_le, coaching: stocke ? true : undefined, envoi: stocke?.envoi }) === 'ancien';
  const prenom = o.athlete.nom.split(' ')[0];
  const debut = departPropose(jour, course.date);

  // Le formulaire, avec le départ prérempli (le lundi qui vient ; le coach le change à sa guise).
  const saisie: Saisie = { date_debut: debut };
  let formulaire: Formulaire | null = null;
  let alerte: string | null = null;
  if (!ancien) {
    const lu = await preparerLePlan(id, saisie);
    if (!lu.ok) alerte = lu.message;
    else formulaire = demonstration && voulu !== 'aucun' ? { ...lu, etat: etatDeDemonstration(voulu) } : lu;
  }
  // Sa plus longue sortie lue dans Nolio (avec son accord), pour préremplir la sortie longue ; lecture seule, et seulement tant que le plan reste à générer.
  const charge = !demonstration && formulaire?.etat.etat === 'aucun' ? await chargeDepuisNolio(coach.compteId, o.athlete.nolio_athlete_id).catch(() => null) : null;
  const sortieLue = demonstration ? { min: 100, date: jour } : charge?.longueMin && charge.longueLe ? { min: charge.longueMin, date: charge.longueLe } : null;
  // Le jour où l'envoi a commencé : la plus ancienne pose de ce plan.
  const poses = o.envois.filter((e) => String(e.semaine).startsWith('vendu:')).map((e) => String(e.envoye_le)).sort();
  const envoyeLe = demonstration && formulaire?.etat.etat === 'envoye' ? jour : poses[0] ? jourParis(new Date(poses[0])) : null;
  const passee = course.date < jour;
  const e = formulaire?.etat;
  const surtitre = ancien ? 'Objectif' : e?.etat === 'envoye' && e.envoi === 'fait' ? 'Plan de coaching · envoyé' : e && e.etat !== 'aucun' ? 'Plan de coaching · envoi à reprendre' : 'Plan de coaching · à générer';

  return (
    <CadreCoach actif="athletes" titre={course.nom} surtitre={surtitre} retour={{ href: `/app/coach/athlete/${o.athlete.id}`, libelle: o.athlete.nom }}
      phrase={<>{dateLongue(course.date, true)}{!passee ? ` · ${jMoins(jour, course.date)}` : ''}</>}>
      {demonstration && (
        <p className="text-t-note text-gris">
          Démonstration, coaché fictif. Voir l’écran :{' '}
          {([['aucun', 'à générer'], ['reprise', 'envoi à reprendre'], ['envoye', 'envoyé']] as const).map(([cle, nom], i) => (
            <span key={cle}>{i > 0 && ' · '}<Link href={cle === 'aucun' ? lienDuPlan(id) : `${lienDuPlan(id)}?etat=${cle}`} className="font-bold text-vert underline underline-offset-2">{nom}</Link></span>
          ))}
        </p>
      )}
      {ancien && (
        <Carte className="!p-5 space-y-2">
          <p className="text-sm leading-relaxed text-indigo">{TEXTES_PLAN.ancien}</p>
          <Link href={`/app/coach/plan/${id}`} className={LIEN}>Voir l’objectif ›</Link>
        </Carte>
      )}
      {!ancien && !formulaire && <Carte className="!p-5"><p role="alert" className="text-sm font-semibold text-indigo">{alerte ?? 'Le formulaire n’a pas pu être préparé.'}</p></Carte>}
      {formulaire && passee && formulaire.etat.etat === 'aucun' && (
        <Carte className="!p-5"><p className="text-sm text-indigo">La course est passée : il n’y a plus de plan à écrire pour elle.</p></Carte>
      )}
      {formulaire && !(passee && formulaire.etat.etat === 'aucun') && (
        <GenererLePlan key={`${id}:${voulu}`} planId={id} prenom={prenom} aujourdhui={jour} initial={formulaire} saisieInitiale={saisie} envoyeLe={envoyeLe}
          demonstration={demonstration} alerte={alerte} sortieLue={sortieLue} />
      )}
    </CadreCoach>
  );
}
