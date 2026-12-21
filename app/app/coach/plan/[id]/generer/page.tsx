import Link from 'next/link';
import { notFound } from 'next/navigation';
import CadreCoach from '@/components/app/CadreCoach';
import GenererLePlan, { type Formulaire } from '@/components/app/coach/GenererLePlan';
import { Carte, LIEN } from '@/components/app/Ui';
import { jourParis } from '@/lib/apercu';
import { preparerLePlan } from '@/lib/app/actionsPlanCoaching';
import { objectifCoache } from '@/lib/app/coaching';
import { demonstrationCoachOuverte } from '@/lib/app/demonstrationCoachPorte';
import { etatDeDemonstration, etatVoulu, SAISIE_DU_BROUILLON } from '@/lib/app/demonstrationCoachPlan';
import { departPropose, etatDuBouton, lienDuPlan, TEXTES_PLAN } from '@/lib/app/ecranPlanCoaching';
import { exigerCoach } from '@/lib/app/nolio';
import { dateLongue, jMoins } from '@/lib/app/plan';
import { clientService, espaceCoachOuvert } from '@/lib/app/supabase';

// Toujours calculée à la visite : la page lit la session du coach.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// LE PLAN D'UN COACHING, L'ÉCRAN DU COACH (21/12, décisions 732 à 746) : préparer, générer, relire, envoyer dans le Nolio du coaché. La page ne fait que LIRE
// (le formulaire prérempli, par `preparerLePlan`, qui n'écrit rien et n'envoie rien) ; générer et envoyer ne partent que d'un clic, dans
// components/app/coach/GenererLePlan.tsx. Un objectif déjà lancé par l'ancienne écriture, semaine par semaine, n'a pas de génération : une phrase le dit.
// En démonstration (coachés fictifs) : ?etat=brouillon, ?etat=reprise, ?etat=envoye montrent les états d'après ; rien ne s'enregistre, rien ne part.
type Saisie = Parameters<typeof preparerLePlan>[1];

export default async function PlanDeCoaching({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ etat?: string }> }) {
  if (!espaceCoachOuvert()) notFound();
  const coach = await exigerCoach();
  const { id } = await params;
  const o = await objectifCoache(coach.compteId, id);
  if (!o) notFound();
  const { data: ligne } = await clientService().from('plans').select('schema, demarre_le, course_nom, course_date, parametres').eq('id', id).maybeSingle();
  if (!ligne || (ligne.parametres as { fond?: unknown } | null)?.fond) notFound();
  const demonstration = demonstrationCoachOuverte();
  const voulu = demonstration ? etatVoulu((await searchParams).etat) : 'aucun';
  const jour = jourParis();
  const course = { nom: String(ligne.course_nom ?? ''), date: String(ligne.course_date ?? '') };
  const donnees = (o.plan ?? null) as { coaching?: unknown; envoi?: unknown } | null;
  const ancien = etatDuBouton({ schema: ligne.schema, demarre_le: ligne.demarre_le, coaching: donnees?.coaching, envoi: donnees?.envoi }) === 'ancien';
  const prenom = o.athlete.nom.split(' ')[0];
  const debut = departPropose(jour, course.date);

  // Le formulaire : d'abord avec le départ proposé ; un brouillon revient avec ce que le coach avait réglé.
  let saisie: Saisie = { date_debut: debut };
  let formulaire: Formulaire | null = null;
  let alerte: string | null = null;
  if (!ancien) {
    const premier = await preparerLePlan(id, saisie);
    if (!premier.ok) alerte = premier.message;
    else {
      formulaire = premier;
      const gardee = demonstration && voulu === 'brouillon' ? SAISIE_DU_BROUILLON(debut) : premier.etat.etat === 'brouillon' ? premier.etat.saisie : null;
      if (gardee) {
        saisie = { ...gardee, date_debut: gardee.date_debut && gardee.date_debut >= jour ? gardee.date_debut : debut };
        const second = await preparerLePlan(id, saisie);
        if (second.ok) formulaire = second; else alerte = second.message;
      }
      if (demonstration && voulu !== 'aucun') formulaire = { ...formulaire, etat: etatDeDemonstration(voulu, debut, jour) };
    }
  }
  // Le jour où l'envoi a commencé : la plus ancienne pose de ce plan.
  const poses = o.envois.filter((e) => String(e.semaine).startsWith('vendu:')).map((e) => String(e.envoye_le)).sort();
  const envoyeLe = demonstration && formulaire?.etat.etat === 'envoye' ? jour : poses[0] ? jourParis(new Date(poses[0])) : null;
  const passee = course.date < jour;
  const surtitre = ancien ? 'Objectif' : formulaire?.etat.etat === 'envoye' ? 'Plan de coaching · envoyé' : formulaire?.etat.etat === 'brouillon' ? 'Plan de coaching · brouillon' : 'Plan de coaching · à générer';

  return (
    <CadreCoach actif="athletes" titre={course.nom} surtitre={surtitre} retour={{ href: `/app/coach/athlete/${o.athlete.id}`, libelle: o.athlete.nom }}
      phrase={<>{dateLongue(course.date, true)}{!passee ? ` · ${jMoins(jour, course.date)}` : ''}</>}>
      {demonstration && (
        <p className="text-t-note text-gris">
          Démonstration, coaché fictif. Voir l’écran :{' '}
          {([['aucun', 'à générer'], ['brouillon', 'brouillon'], ['reprise', 'envoi interrompu'], ['envoye', 'envoyé']] as const).map(([cle, nom], i) => (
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
          demonstration={demonstration} alerte={alerte} />
      )}
    </CadreCoach>
  );
}
