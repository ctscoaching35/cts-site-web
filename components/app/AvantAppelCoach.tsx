'use client';

import { useActionState } from 'react';
import { modifierAvantAppel, type EtatCoach } from '@/lib/app/actionsCoaching';
import { lireAvantAppel } from '@/lib/app/avantAppel';
import { QUESTIONS_COACHING as Q } from '@/lib/app/coachingRegles';
import { EXPERIENCES } from '@/lib/app/profilGratuit';
import { Bouton, Champ } from '@/components/app/habillage/Briques';
import c from './carteIdentite.module.css';

// « Avant l'appel » sur la carte d'identité : les huit réponses que la personne a données pour préparer l'appel, que le coach corrige ou complète.
// Enregistré dans le profil du dossier (`avant_appel`, « par toi ») ; jamais envoyé au moteur.
export default function AvantAppelCoach({ athleteId, profil }: { athleteId: string; profil: Record<string, unknown> }) {
  const [etat, action, enCours] = useActionState<EtatCoach, FormData>(modifierAvantAppel.bind(null, athleteId), null);
  const a = lireAvantAppel(profil.avant_appel);
  const T = Q.avantAppel;
  return (
    <form action={action} className={c.notes}>
      <Champ libelle={T.carte.depuis}>
        <select name="depuis" defaultValue={a.depuis ?? ''}>
          <option value="">—</option>
          {T.depuisChoix.map((x) => <option key={x.cle} value={x.cle}>{x.titre}</option>)}
        </select>
      </Champ>
      <Champ libelle={T.carte.experience}>
        <select name="experience_trail" defaultValue={a.experience_trail ?? ''}>
          <option value="">—</option>
          {EXPERIENCES.map((x) => <option key={x.cle} value={x.cle}>{x.titre}</option>)}
        </select>
      </Champ>
      <Champ libelle={T.carte.marquantes}><textarea name="courses_marquantes" defaultValue={a.courses_marquantes ?? ''} maxLength={400} /></Champ>
      <Champ libelle={T.carte.court}><textarea name="objectif_court" defaultValue={a.objectif_court ?? ''} maxLength={300} /></Champ>
      <Champ libelle={T.carte.moyen}><textarea name="objectif_moyen" defaultValue={a.objectif_moyen ?? ''} maxLength={300} /></Champ>
      <Champ libelle={T.carte.long}><textarea name="objectif_long" defaultValue={a.objectif_long ?? ''} maxLength={300} /></Champ>
      <p className={c.apercu}>{T.termeAide}</p>
      <Champ libelle={T.carte.attentes}><textarea name="attentes" defaultValue={a.attentes ?? ''} maxLength={800} /></Champ>
      <Champ libelle={T.carte.naissance}><input name="naissance" inputMode="numeric" maxLength={4} defaultValue={a.naissance ?? ''} /></Champ>
      <Champ libelle={T.carte.ville}><input name="ville" maxLength={80} defaultValue={a.ville ?? ''} /></Champ>
      <Bouton type="submit" ton="vert" court disabled={enCours}>{enCours ? 'Enregistrement…' : T.carte.modifier}</Bouton>
      {etat?.message && <p className={etat.ok ? c.etat : `${c.etat} ${c.etatErreur}`} role="status">{etat.message}</p>}
    </form>
  );
}
