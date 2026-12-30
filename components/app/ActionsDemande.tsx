'use client';

import { useState } from 'react';
import { accepterDemande, demandeSansSuite } from '@/lib/app/actionsDemandesCoaching';
import { deQui } from '@/lib/app/elision';
import { BOUTON, BOUTON_DANGER, BOUTON_SECONDAIRE, CHAMP, Carte } from './Ui';

// « Accepter » et « Sans suite » d'une demande de coaching (app gratuite, lot A2), chacun derrière une confirmation qui dit ce
// qui va se passer. Textes en brouillon, à valider par le coach.
// ficheCree : la première ligne de « Accepter » ; sous la 9.x, « son allure de référence » (lib/app/motsDuCoach.ts, décision 220 du coach, 24/11/2026), donnée par la page ; absente, celle d'avant.
export default function ActionsDemande({ demandeId, nom, ficheCree = 'Une fiche de coaché est créée à ce nom, avec sa vitesse critique du profil gratuit ; ses FC n’y sont reprises que si son consentement FC est donné.', fiches = [], memeFiche = '' }: {
  demandeId: string; nom: string; ficheCree?: string;
  // Les fiches sans compte d'app, et celle qui porte son nom (choisie d'avance).
  fiches?: { id: string; nom: string }[]; memeFiche?: string;
}) {
  const [etape, setEtape] = useState<'vue' | 'accepter' | 'sans_suite'>('vue');
  const [message, setMessage] = useState('');
  const [ficheId, setFicheId] = useState(memeFiche);
  const [enCours, setEnCours] = useState(false);

  async function lancer(geste: () => Promise<{ ok: boolean; message: string } | void>) {
    setEnCours(true);
    setMessage('');
    // Un succès redirige (la page de l'athlète, ou la liste) ; seul un refus revient ici.
    const r = await geste();
    if (r && !r.ok) {
      setMessage(r.message);
      setEnCours(false);
    }
  }

  if (etape === 'accepter') {
    return (
      <Carte className="space-y-3 border-teal/40">
        <p className="text-sm font-bold text-indigo">Accepter la demande {deQui(nom)} ?</p>
        {fiches.length > 0 && (
          <label className="block">
            <span className="block text-xs font-semibold text-indigo mb-1.5">A-t-elle déjà une fiche ?</span>
            <select value={ficheId} onChange={(e) => setFicheId(e.target.value)} className={CHAMP}>
              <option value="">Non : créer sa fiche</option>
              {fiches.map((f) => <option key={f.id} value={f.id}>Oui : {f.nom}</option>)}
            </select>
          </label>
        )}
        <ul className="list-disc pl-5 space-y-1 text-t-detail text-gris leading-relaxed">
          <li>{ficheId ? 'Sa fiche est reprise : la demande la complète, et ses tests du compte y montent (la valeur la plus récente l’emporte, ses FC avec son consentement).' : ficheCree}</li>
          <li>Son espace s’ouvre : la personne reçoit l’e-mail d’invitation à l’app, et s’y connecte avec le même e-mail.</li>
          <li>La demande passe en « acceptée » et reste lisible sur la fiche.</li>
          <li>Rien n’est écrit dans Nolio. Tu arrives sur sa page, où « Son entrée » montre la suite (Nolio, objectif).</li>
        </ul>
        {message && <p role="alert" className="text-sm text-danger">{message}</p>}
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={enCours} onClick={() => lancer(() => accepterDemande(demandeId, ficheId))} className={BOUTON}>Oui, accepter</button>
          <button type="button" disabled={enCours} onClick={() => { setEtape('vue'); setMessage(''); }} className={BOUTON_SECONDAIRE}>Annuler</button>
        </div>
      </Carte>
    );
  }
  if (etape === 'sans_suite') {
    return (
      <Carte className="space-y-3 border-[#9A3B2C]/30">
        <p className="text-sm font-bold text-indigo">Classer la demande {deQui(nom)} sans suite ?</p>
        <p className="text-t-detail text-gris leading-relaxed">
          La demande est effacée tout de suite, sans retour possible. Aucun e-mail ne part : tu l’as dit à la personne à l’appel.
        </p>
        {message && <p role="alert" className="text-sm text-danger">{message}</p>}
        <div className="flex flex-wrap gap-2.5">
          <button type="button" disabled={enCours} onClick={() => lancer(() => demandeSansSuite(demandeId))} className={BOUTON_DANGER}>Oui, effacer la demande</button>
          <button type="button" disabled={enCours} onClick={() => { setEtape('vue'); setMessage(''); }} className={BOUTON_SECONDAIRE}>Annuler</button>
        </div>
      </Carte>
    );
  }
  return (
    <div className="flex flex-wrap gap-2.5">
      <button type="button" onClick={() => setEtape('accepter')} className={BOUTON}>Accepter</button>
      <button type="button" onClick={() => setEtape('sans_suite')} className={BOUTON_SECONDAIRE}>Sans suite</button>
    </div>
  );
}
