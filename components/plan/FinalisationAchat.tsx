'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { Carte } from '@/components/app/habillage/Briques';
import habillage from '@/components/app/habillage/habillage.module.css';
import { finaliserAchat } from '@/lib/app/actionsAchat';
import { boutonMerci, lignesMerci, SOUS_MERCI, TITRE_MERCI } from '@/lib/app/merciAchat';

// Le retour du paiement, avec les comptes : le plan (écrit, ou à écrire à J−3) se range dans le compte, puis le
// merci, et l'acheteur ouvre son app. Un seul appel, même si React rejoue l'effet en développement.
export default function FinalisationAchat({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const lance = useRef(false);
  const [erreur, setErreur] = useState('');
  const [range, setRange] = useState<{ destination: string; nolio: boolean } | null>(null);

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
        setRange(r);
      })
      .catch(() => setErreur('Le service de génération ne répond pas. Vérifie ta connexion et recharge cette page.'));
  }, [sessionId]);

  if (range) {
    return (
      <CadreAchat titre={TITRE_MERCI} sous={SOUS_MERCI}>
        <Carte>
          {lignesMerci(range.nolio).map((ligne) => (
            <p key={ligne} className="text-t-texte text-indigo leading-relaxed">{ligne}</p>
          ))}
          <button type="button" className={clsx(habillage.btn, habillage.press)} onClick={() => router.replace(range.destination)}>
            {boutonMerci(range.destination)}
          </button>
        </Carte>
      </CadreAchat>
    );
  }

  // L'habillage du questionnaire (trame de l'app) : l'acheteur ne change pas de décor entre le paiement et son app.
  return (
    <CadreAchat titre={erreur ? 'Un souci est survenu' : 'Ton plan se prépare'} sous={erreur ? undefined : 'Quelques secondes.'}>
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
