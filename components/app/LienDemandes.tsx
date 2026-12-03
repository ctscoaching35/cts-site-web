import Link from 'next/link';
import clsx from 'clsx';
import { coachDesDemandes, nombreDeDemandesOuvertes } from '@/lib/app/demandesCoaching';
import { demonstrationCoachOuverte } from '@/lib/app/demonstrationCoach';
import { modeAppGratuite } from '@/lib/app/gratuitRegles';
import { coachConnecte } from '@/lib/app/nolio';
import { Ic } from './habillage/Pieces';
import s from './habillage/habillage.module.css';

// Les demandes de coaching dans l'espace du coach (app gratuite, lot A2) : l'entrée du menu et sa pastille, et la carte de
// l'accueil. Rien du tout tant que l'app gratuite est coupée, en démonstration, et pour un coach qui n'est pas le premier de
// CTS_COACHS (Juliette ne les voit pas).
async function nombrePourCeCoach(): Promise<number | null> {
  if (modeAppGratuite() === 'coupe' || demonstrationCoachOuverte()) return null;
  const coach = await coachConnecte();
  if (!coach || !coachDesDemandes(coach)) return null;
  return nombreDeDemandesOuvertes();
}

export default async function LienDemandes({ actif }: { actif: boolean }) {
  const n = await nombrePourCeCoach();
  if (n === null) return null;
  return (
    <Link href="/app/coach/demandes" aria-current={actif ? 'page' : undefined}>
      <span>Demandes</span>
      {n > 0 && <span className={s.compte}>{n}</span>}
    </Link>
  );
}

// Sur l'accueil du coach : une carte quand au moins une demande attend.
export async function CarteDemandes() {
  const n = await nombrePourCeCoach();
  if (!n) return null;
  return (
    <Link href="/app/coach/demandes" className={clsx(s.rang, s.fine, s.press)}>
      <span>
        <span className={s.compte}>{n}</span>
        {n > 1 ? 'demandes de coaching à lire' : 'demande de coaching à lire'}
      </span>
      <Ic p="chevron" />
    </Link>
  );
}
