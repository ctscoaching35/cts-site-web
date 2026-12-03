'use client';

import { useActionState } from 'react';
import { inviterDansLApp, type EtatCoach } from '@/lib/app/actionsCoaching';

// T6 : l'adresse de l'athlète et « Inviter dans l'app » (ou renvoyer le lien à la même adresse).
// gardee : son e-mail gardé à la création (retouche de la 241), repris tant qu'il n'a pas d'adresse de compte.
export default function InvitationApp({ athleteId, adresse, gardee = null }: { athleteId: string; adresse: string | null; gardee?: string | null }) {
  const [etat, action, enCours] = useActionState<EtatCoach, FormData>(inviterDansLApp.bind(null, athleteId), null);
  return (
    <form action={action} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input name="email" type="email" required defaultValue={adresse ?? gardee ?? ''} placeholder="son e-mail"
          className="flex-1 min-w-[12rem] min-h-11 rounded-champ border border-indigo/20 px-3 text-sm text-indigo bg-blanc" />
        <button type="submit" disabled={enCours} className="min-h-12 px-5 rounded-champ bg-indigo text-blanc text-sm font-bold disabled:opacity-50">
          {enCours ? 'Envoi…' : adresse ? 'Renvoyer le lien' : 'Inviter dans l’app'}
        </button>
      </div>
      {etat?.message && <p className={etat.ok ? 'text-sm text-vert font-semibold' : 'text-sm text-indigo'} role="status">{etat.message}</p>}
    </form>
  );
}
