'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { Carte } from '@/components/app/habillage/Briques';
import habillage from '@/components/app/habillage/habillage.module.css';
import { finaliserAchat } from '@/lib/app/actionsAchat';

// Le retour du paiement, avec les comptes : le plan (écrit, ou à écrire à J−3) se range dans le compte, et
// l'app s'ouvre. Un seul appel, même si React rejoue l'effet en développement.
export default function FinalisationAchat({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const lance = useRef(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    if (lance.current) return;
    lance.current = true;
    if (!sessionId) {
      setErreur('Ce lien de paiement n’est pas reconnu.');
      return;
    }
    finaliserAchat(sessionId)
      .then((r) => {
        if ('erreur' in r) {
          setErreur(r.erreur);
          return;
        }
        try {
          localStorage.removeItem('cts-plan-brouillon');
          localStorage.removeItem('cts-plan-brouillon-2');
        } catch {
          /* sans conséquence */
        }
        router.replace(r.destination);
      })
      .catch(() => setErreur('Le service de génération ne répond pas. Vérifie ta connexion et recharge cette page.'));
  }, [router, sessionId]);

  // L'habillage du questionnaire (trame de l'app) : l'acheteur ne change pas de décor entre le paiement et son app.
  return (
    <CadreAchat titre={erreur ? 'Un souci est survenu' : 'Ton plan se prépare'} sous={erreur ? undefined : 'Quelques secondes, et ton app s’ouvre dessus.'}>
      {erreur ? (
        <Carte attention><p className="text-t-texte text-ambre-texte leading-relaxed">{erreur}</p></Carte>
      ) : (
        <Carte>
          <div className="mx-auto my-4 w-10 h-10 border-4 border-sauge border-t-vert rounded-full animate-spin" aria-hidden="true" />
        </Carte>
      )}
    </CadreAchat>
  );
}

// Le cadre des pages qui suivent le paiement : le bandeau de la trame, « Retour au site » à droite.
export function CadreAchat({ titre, sous, children }: { titre?: string; sous?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-sand">
      <Page className={habillage.etroite}>
        <Bandeau accueil="/" droite={<a href="/" className={habillage.lienClair}>Retour au site</a>}>
          {titre && <Titre titre={titre}>{sous && <p>{sous}</p>}</Titre>}
        </Bandeau>
        <Corps>{children}</Corps>
      </Page>
    </div>
  );
}
