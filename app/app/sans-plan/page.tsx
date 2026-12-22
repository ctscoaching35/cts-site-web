import type { Metadata } from 'next';
import Link from 'next/link';
import { BOUTON, Carte } from '@/components/app/Ui';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { planOuvert } from '@/lib/planAcces';
import s from '@/components/app/habillage/habillage.module.css';
import { Deconnexion } from '@/components/app/BoutonsCompte';
import { redirect } from 'next/navigation';
import { ficheDuCompte } from '@/lib/app/demandes';
import { coachConnecte } from '@/lib/app/nolio';
import { lireAcces } from '@/lib/app/acces';
import { clientServeur, supabaseConfigure } from '@/lib/app/supabase';

export const metadata: Metadata = { title: 'Sans plan' };

// La session se lit à chaque visite : jamais figée à la compilation.
export const dynamic = 'force-dynamic';

// Un compte sans plan : il en construit un par le questionnaire (D2 : depuis le site ou l'app) ; un coaché invité par
// son coach (T6) va à son tableau de bord, même sans objectif ; le compte coach va dans son espace (décision coach du 20/10/2026 : chaque
// version par son compte, la sienne est l'espace coach).
export default async function SansPlan() {
  if (!supabaseConfigure()) redirect('/app');
  const supabase = await clientServeur();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect('/app/connexion');
  if (await coachConnecte()) redirect('/app/coach');
  // App gratuite ouverte pour lui : un compte sans plan a son accueil (lib/app/acces.ts) ; sinon, cette page, comme avant.
  if ((await lireAcces()).cas === 'gratuit') redirect('/app');
  const email = String(data.claims.email ?? '');
  const ouvert = await planOuvert();
  // Un coaché sans objectif : son tableau de bord (décision coach du 20/10/2026, « tableau de bord complet ») ; en mode
  // plan, il est ici comme un acheteur (décision coach du 23/10/2026).
  if (await ficheDuCompte(String(data.claims.sub))) redirect('/app');
  return (
    <Page className={s.etroite}>
      {/* Q4 (audits du 05/11/2026) : au style de l'app. Sans plans en vente, aucune mention d'un plan (01/12/2026). */}
      <Bandeau>
        <Titre titre={ouvert ? 'Tu n’as pas encore de plan' : 'Rien à afficher pour l’instant'} />
      </Bandeau>
      <Corps>
        {ouvert && <Link href="/plan?depuis=app" className={`${BOUTON} w-full`}>Construire ma préparation</Link>}
        <Compte email={email} />
      </Corps>
    </Page>
  );
}

// Le compte connecté, et de quoi en changer : un lien d'invitation ouvert dans un navigateur déjà connecté à un autre
// compte y mène (décision coach du 20/10/2026).
function Compte({ email }: { email: string }) {
  return (
    <Carte className="space-y-2">
      <p className="text-t-note text-gris">Connecté avec {email || 'un compte sans adresse'}. Pas le bon compte ?</p>
      <Deconnexion />
    </Carte>
  );
}
