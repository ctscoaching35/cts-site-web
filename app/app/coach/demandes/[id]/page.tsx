import Link from 'next/link';
import { notFound } from 'next/navigation';
import ActionsDemande from '@/components/app/ActionsDemande';
import CadreCoach from '@/components/app/CadreCoach';
import DemandeLue from '@/components/app/DemandeLue';
import { Carte } from '@/components/app/Ui';
import { memeNom, retiree } from '@/lib/app/anciens';
import { athletesCoaches } from '@/lib/app/coaching';
import { coachDesDemandes, demandeParId, jointesDuCompte } from '@/lib/app/demandesCoaching';
import { modeAppGratuite } from '@/lib/app/gratuitRegles';
import { exigerCoach } from '@/lib/app/nolio';
import { dateLongue } from '@/lib/app/plan';
import { espaceCoachOuvert } from '@/lib/app/supabase';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { motsDuCoach } from '@/lib/app/motsDuCoach';

export const dynamic = 'force-dynamic';

// UNE DEMANDE DE COACHING, ENTIÈRE (app gratuite, lot A2) : ses réponses, son profil gratuit et ses courses, sa santé si le
// consentement est donné, le téléphone en lien. « Accepter » (une fiche de coaché, son espace ouvert, rien dans Nolio) ou
// « Sans suite » (la demande s'efface), chacun après confirmation. Une demande acceptée reste lisible, sans les gestes.
export default async function Demande({ params }: { params: Promise<{ id: string }> }) {
  if (!espaceCoachOuvert() || modeAppGratuite() === 'coupe') notFound();
  const coach = await exigerCoach();
  if (!coachDesDemandes(coach)) notFound();
  const { id } = await params;
  const d = await demandeParId(id);
  if (!d) notFound();
  const jointes = await jointesDuCompte(d.compte_id);
  // Les mots du coach sous la 9.x (lib/app/motsDuCoach.ts, décision 220 du coach, 24/11/2026) : « dénivelé », « allure de référence », « seuil aérobie ». Sous la 8.x, ceux d'avant.
  const v9 = await moteurEstV9().catch(() => false);
  const mots = motsDuCoach(v9);
  const nom = String(d.reponses.nom ?? '').trim() || 'cette personne';
  // Les fiches qu'elle pourrait déjà avoir : sans compte d'app, ni retirées ni passées en plan.
  const libres = (await athletesCoaches(coach.compteId)).filter((f) => !f.compte_id && f.mode !== 'plan' && !retiree(f));
  const memeFiche = libres.find((f) => memeNom(f.nom, d.reponses.nom))?.id ?? '';
  return (
    <CadreCoach actif="demandes" titre={nom} surtitre="Demande de coaching" retour={{ href: '/app/coach/demandes', libelle: 'Les demandes' }}
      phrase={<>
          {d.reponses.ville ? `${d.reponses.ville} · ` : ''}demande envoyée le {dateLongue(d.envoyee_le.slice(0, 10), true)}
          {d.statut === 'acceptee' && d.traitee_le ? ` · acceptée le ${dateLongue(d.traitee_le.slice(0, 10), true)}` : ''}
      </>}>

      {d.statut === 'acceptee' ? (
        <Carte className="!p-5 space-y-1.5">
          <p className="text-sm font-bold text-vert">Demande acceptée.</p>
          {d.athlete_id && <Link href={`/app/coach/athlete/${d.athlete_id}`} className="inline-flex items-center min-h-11 text-sm font-bold text-vert">Ouvrir sa fiche ›</Link>}
        </Carte>
      ) : (
        <ActionsDemande demandeId={d.id} nom={nom} ficheCree={mots.demandes.ficheCree}
          fiches={libres.map((f) => ({ id: f.id, nom: f.nom }))} memeFiche={memeFiche} />
      )}

      <DemandeLue d={d} jointes={jointes} v9={v9} />
    </CadreCoach>
  );
}
