'use client';
import { useActionState, useState } from 'react';
import clsx from 'clsx';
import { creerCoache, type EtatCoach } from '@/lib/app/actionsCoaching';
import { BlocSauge, DeuxColonnes } from './habillage/Briques';
import s from './habillage/habillage.module.css';

// « NOUVEAU COACHÉ », UN SEUL ÉCRAN (décision 241 du coach, 25/11/2026, moment 1 ; sous la 9.x) : prénom, nom, e-mail (facultatif), son compte Nolio ; en bas, le message d'accord prêt à copier dans Nolio. Rien d'autre :
// sa côte, son objectif, sa trace se remplissent ensuite sur sa page ; « Accord reçu » viendra de « À faire ».
// Trame visuelle, famille 3 (03/12/2026) : ce qui se fait à gauche (sa fiche, deux blocs sauge, le bouton vert au bout), ce qui accompagne à droite (le message à copier).
export default function NouveauCoache({ nolio, message }: { nolio: { id: string; nom: string }[]; message: string }) {
  const [etat, action, enCours] = useActionState<EtatCoach, FormData>(creerCoache, null);
  const [copie, setCopie] = useState(false);
  return (
    <DeuxColonnes colonne={
      <section className={s.carte}>
        <h2 className={s.cH}>Le message d’accord, à envoyer dans Nolio</h2>
        <BlocSauge><p className="select-all">{message}</p></BlocSauge>
        <button type="button" onClick={() => navigator.clipboard.writeText(message).then(() => setCopie(true), () => setCopie(false))}
          className={clsx(s.btn, s.contour, s.court, s.press)}>
          {copie ? 'Copié' : 'Copier le message'}
        </button>
      </section>
    }>
      <form action={action} className={s.carte}>
        <BlocSauge titre="Qui">
          <div className={s.deux}>
            <label className={s.champ}>Prénom
              <input name="prenom" required autoComplete="off" maxLength={40} />
            </label>
            <label className={s.champ}>Nom
              <input name="nom" required autoComplete="off" maxLength={60} />
            </label>
          </div>
        </BlocSauge>
        <BlocSauge titre="Nolio et l’app">
          <label className={s.champ}>Son compte Nolio
            <select name="nolio_id" defaultValue="">
              <option value="">{nolio.length ? 'Choisis son nom (ou plus tard)' : 'Personne à associer pour l’instant'}</option>
              {nolio.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}
            </select>
          </label>
          <label className={s.champ}>Son e-mail
            <input name="email" type="email" autoComplete="off" />
            <span className={s.aide}>Facultatif. Il est gardé, rien ne lui est envoyé : tu l’inviteras dans l’app quand tu voudras.</span>
          </label>
        </BlocSauge>
        <button type="submit" disabled={enCours} className={clsx(s.btn, s.press)}>
          {enCours ? 'Création…' : 'Créer sa fiche'}
        </button>
        {etat && <p role="status" className={clsx('text-sm', etat.ok ? 'text-vert' : 'text-danger')}>{etat.message}</p>}
      </form>
    </DeuxColonnes>
  );
}
