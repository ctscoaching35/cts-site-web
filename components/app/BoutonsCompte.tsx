'use client';

import { oublierCeQueLAppareilAGarde } from './HorsReseau';
import { seDeconnecter, supprimerCompte } from '@/lib/app/actionsCompte';
import clsx from 'clsx';
import { BOUTON_DANGER } from './Ui';
import s from './habillage/habillage.module.css';

// Les boutons du compte : avant de partir, l'appareil oublie ce qu'il a gardé hors réseau. menu : le lien discret du
// menu de l'espace coach, pour changer de compte (décision coach du 20/10/2026 : chaque version par son compte).
// contour : le bouton secondaire de la trame (le compte) ; sans lui, le bouton d'avant (l'écran « sans plan » de l'acheteur).
export function Deconnexion({ menu = false, contour = false }: { menu?: boolean; contour?: boolean }) {
  return (
    <form
      action={async () => {
        await oublierCeQueLAppareilAGarde();
        await seDeconnecter();
      }}
    >
      <button type="submit" className={contour ? clsx(s.btn, s.contour, s.press) : menu
        ? 'inline-flex items-center min-h-11 px-3 text-xs font-bold text-menthe'
        : 'w-full min-h-12 rounded-xl bg-white border border-indigo/20 text-sm font-bold text-indigo'}>
        {menu ? 'Me déconnecter ›' : 'Me déconnecter'}
      </button>
    </form>
  );
}

// J7 (audits du 05/11/2026, S3) : pour un acheteur, l'écran dit ce que la suppression fait dans Nolio et pour son achat.
export function Suppression({ acheteur = false }: { acheteur?: boolean }) {
  return (
    <form
      action={async (formulaire: FormData) => {
        await oublierCeQueLAppareilAGarde();
        await supprimerCompte(formulaire);
      }}
      className={s.carte}
    >
      <h3 className={s.cH}>Supprimer mon compte</h3>
      <p className={s.cP}>Ton compte et tout ce qu’il contient sont effacés, sans retour possible.</p>
      {acheteur && (
        <p className={s.cP}>
          Ta préparation dans Nolio s’arrête : ce qui est encore à venir en part, et tu quittes l’équipe CTS ; ton compte Nolio
          et tes séances passées restent à toi. Ton achat n’est pas remboursé, sauf pendant ton délai de rétractation.
        </p>
      )}
      <label className="flex items-center gap-2.5 min-h-11 text-t-texte text-indigo">
        <input type="checkbox" name="confirmation" value="oui" required className="w-4 h-4 accent-danger" />
        Je veux supprimer mon compte
      </label>
      {/* C1 (audits du 05/11/2026) : un vrai bouton bordé de rouge, 44 px. */}
      <button type="submit" className={`${BOUTON_DANGER} self-start`}>Supprimer définitivement</button>
    </form>
  );
}
