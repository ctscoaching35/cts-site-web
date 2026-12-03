'use client';

import { useState } from 'react';
import { changerListeEmail } from '@/lib/app/actionsGratuit';
import { effacerMaDemande } from '@/lib/app/actionsDemandesCoaching';
import { QUESTIONS_COACHING } from '@/lib/app/coachingRegles';
import { BOUTON_DANGER } from './Ui';
import { BlocSauge, Bouton } from './habillage/Briques';

// Ce que règle un compte gratuit dans « Compte » (lot A2) : les e-mails de City to Summit (la case : s'inscrire ou se
// désinscrire, la date de l'accord est gardée) et sa demande de coaching (la lire, la mettre à jour, l'effacer). Textes en
// brouillon, à valider par le coach. Chacun est un bloc sauge : la page les range dans une même carte (trame, §5).
export function ListeEmail({ inscrit: depart }: { inscrit: boolean }) {
  const [inscrit, setInscrit] = useState(depart);
  const [message, setMessage] = useState('');
  const [enCours, setEnCours] = useState(false);
  async function changer(voulu: boolean) {
    setEnCours(true);
    setMessage('');
    const r = await changerListeEmail(voulu);
    setInscrit(r.inscrit);
    setMessage(r.message);
    setEnCours(false);
  }
  return (
    <BlocSauge titre="Les e-mails de CTS">
      <label className="flex gap-2.5 items-start min-h-11 text-t-texte text-gris cursor-pointer">
        <input type="checkbox" className="mt-1 w-4 h-4 accent-vert shrink-0" checked={inscrit} disabled={enCours} onChange={(e) => changer(e.target.checked)} />
        <span><strong className="text-indigo">Je veux les e-mails de CTS</strong> : la méthode, les nouvelles fiches, les ouvertures de places.</span>
      </label>
      <p className="text-t-note text-gris leading-relaxed">Facultatif. Tu te désinscris ici, ou en un clic au bas de chaque e-mail.</p>
      {message && <p role="status" className="text-t-texte font-semibold text-vert-fonce">{message}</p>}
    </BlocSauge>
  );
}

export function MaDemande({ envoyeeLe }: { envoyeeLe: string }) {
  const [etat, setEtat] = useState<'vue' | 'confirmer' | 'effacee'>('vue');
  const [message, setMessage] = useState('');
  const [enCours, setEnCours] = useState(false);
  async function effacer() {
    setEnCours(true);
    const r = await effacerMaDemande();
    setEnCours(false);
    setMessage(r.message);
    if (r.ok) setEtat('effacee');
  }
  if (etat === 'effacee') return <BlocSauge titre={QUESTIONS_COACHING.compte.titre}><p role="status" className="text-t-texte font-semibold text-vert-fonce">{message}</p></BlocSauge>;
  return (
    <BlocSauge titre={QUESTIONS_COACHING.compte.titre}>
      <p className="text-t-texte text-gris leading-relaxed">{QUESTIONS_COACHING.compte.envoyeeLe(envoyeeLe)} Le coach t’appelle dans la semaine.</p>
      <p className="text-t-note text-gris leading-relaxed">{QUESTIONS_COACHING.effacement}</p>
      {message && <p role="alert" className="text-t-texte text-danger">{message}</p>}
      <div className="flex flex-wrap gap-2.5">
        <Bouton ton="contour" court href="/app/coaching">Mettre à jour</Bouton>
        {etat === 'vue'
          ? <button type="button" onClick={() => setEtat('confirmer')} className={BOUTON_DANGER}>{QUESTIONS_COACHING.compte.effacer}</button>
          : <button type="button" onClick={effacer} disabled={enCours} className={BOUTON_DANGER}>Oui, effacer ma demande</button>}
      </div>
    </BlocSauge>
  );
}
