'use client';

import { useActionState } from 'react';
import { enregistrerNotesCoach, type EtatCoach } from '@/lib/app/actionsCoaching';
import { Bouton, Champ } from '@/components/app/habillage/Briques';
import c from './carteIdentite.module.css';

// Les notes du coach sur son athlète : un texte libre, que lui seul lit. Enregistré dans le dossier (par toi).
export default function NotesCoach({ athleteId, texte }: { athleteId: string; texte: string }) {
  const [etat, action, enCours] = useActionState<EtatCoach, FormData>(enregistrerNotesCoach.bind(null, athleteId), null);
  return (
    <form action={action} className={c.notes}>
      <Champ libelle="Tes notes sur l’athlète, pour toi seul">
        <textarea name="notes" defaultValue={texte} maxLength={4000} />
      </Champ>
      <Bouton type="submit" ton="vert" court disabled={enCours}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</Bouton>
      {etat?.message && <p className={etat.ok ? c.etat : `${c.etat} ${c.etatErreur}`} role="status">{etat.message}</p>}
    </form>
  );
}
