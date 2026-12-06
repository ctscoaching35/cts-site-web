'use client';

import { useActionState, useTransition } from 'react';
import { ajouterNoteCoach, effacerNoteCoach, type EtatCoach } from '@/lib/app/actionsCoaching';
import { dateLisible, type NoteDatee } from '@/lib/app/notesDatees';
import { Bouton, Champ } from '@/components/app/habillage/Briques';
import c from './carteIdentite.module.css';

// Les notes du coach sur son athlète : plusieurs notes datées, la plus récente en haut, que lui seul lit. « Ajouter une note » garde les
// anciennes ; « Effacer » retire une seule note. Enregistré dans le dossier (par toi).
export default function NotesCoach({ athleteId, notes }: { athleteId: string; notes: NoteDatee[] }) {
  const [etat, action, enCours] = useActionState<EtatCoach, FormData>(ajouterNoteCoach.bind(null, athleteId), null);
  const [, demarrer] = useTransition();
  return (
    <div className={c.notes}>
      <form action={action} key={notes.length}>
        <Champ libelle="Ajouter une note, pour toi seul">
          <textarea name="note" maxLength={2000} />
        </Champ>
        <Bouton type="submit" ton="vert" court disabled={enCours}>{enCours ? 'Ajout…' : 'Ajouter une note'}</Bouton>
        {etat?.message && <p className={etat.ok ? c.etat : `${c.etat} ${c.etatErreur}`} role="status">{etat.message}</p>}
      </form>
      {notes.length > 0 && (
        <ul className={c.lignes}>
          {notes.map((n, i) => (
            <li key={`${n.le}-${i}`} className={c.ligne}>
              <span className={c.libelle}>{n.le ? dateLisible(n.le) : 'Sans date'}</span>
              <span className={`${c.valeur} ${c.texteLibre}`}>{n.texte}</span>
              <button type="button" onClick={() => demarrer(async () => { await effacerNoteCoach(athleteId, i); })}>Effacer</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
