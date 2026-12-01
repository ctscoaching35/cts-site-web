import type { Metadata } from 'next';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import s from '@/components/app/habillage/habillage.module.css';
import { redirect } from 'next/navigation';
import FormulaireConnexion from '@/components/app/FormulaireConnexion';
import { clientServeur, supabaseConfigure } from '@/lib/app/supabase';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';

export const metadata: Metadata = { title: 'Connexion' };

// La session se lit à chaque visite : jamais figée à la compilation.
export const dynamic = 'force-dynamic';

// La connexion (cadrage, 3.7 ; D6). Sans Supabase configuré, la démonstration n'en a pas besoin.
// ?achat=1 : le retour d'un paiement dont le compte s'ouvre par code (lib/app/rangement.ts). ?suite= : la page de l'app
// où revenir une fois connecté (le lien d'une note Nolio, « Garder ma séance d'origine ») ; seulement une page de l'app.
export default async function Connexion({ searchParams }: { searchParams: Promise<{ achat?: string; suite?: string; demo?: string }> }) {
  const { achat, suite: demandee, demo } = await searchParams;
  const suite = demandee && /^\/app(\/[A-Za-z0-9/_?=&%.-]*)?$/.test(demandee) ? demandee : '/app';
  // La démonstration (développement seulement) : ?demo=1 montre la page ; aucun code ne part.
  if (!supabaseConfigure()) {
    if (!(demo === '1' && demonstrationOuverte())) redirect('/app');
  } else {
    const { data } = await (await clientServeur()).auth.getClaims();
    if (data?.claims?.sub) redirect(suite);
  }
  return (
    <Page className={s.etroite}>
      <Bandeau sousCarte>
        <Titre titre="Ton espace CTS">
          {achat && (
            <p>Ton nouveau plan est rangé dans ton compte. Entre l’e-mail donné au questionnaire : tu reçois un code pour l’ouvrir.</p>
          )}
        </Titre>
      </Bandeau>
      <Corps monte>
        <section className={s.carte}><FormulaireConnexion suite={suite} /></section>
      </Corps>
    </Page>
  );
}
