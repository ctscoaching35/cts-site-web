import clsx from 'clsx';
import ProfilAthlete from './ProfilAthlete';
import { TitreSection } from './habillage/Briques';
import s from './habillage/habillage.module.css';

/**
 * « Ton profil de traileur » (décision du coach du 06/12/2026) : la seule chose qu'un coaché a en plus de l'app gratuite. Ce dont son
 * coach a besoin pour écrire ses semaines, qu'il complète et modifie lui-même ; tout est enregistré dans son dossier (sa fiche),
 * que le coach retrouve sans rien ressaisir. Le formulaire est celui de son profil d'entraînement (ProfilAthlete, dans la trame).
 * Pas de glucides par heure (ils viennent de la fiche de course), pas de niveau (retiré le 02/12/2026).
 * manquants : les clés « À compléter » (lib/app/aCompleter.ts).
 */
export default function ProfilTraileur({ profil, manquants, pointDuDimanche }: {
  profil: Record<string, string | string[]>; manquants: string[]; pointDuDimanche: boolean;
}) {
  return (
    <div id="profil-entrainement" className="scroll-mt-20">
      <TitreSection titre="Ton profil de traileur" droite={manquants.length > 0 ? <span className={clsx(s.jm)}>{manquants.length} à compléter</span> : undefined} />
      <section className={s.carte}>
        <p className={s.note}>Ce dont ton coach a besoin pour écrire tes semaines. Tu le modifies quand ta vie change : il le retrouve tout de suite.</p>
        <ProfilAthlete pourMoi profil={profil} manquants={manquants} pointDuDimanche={pointDuDimanche} semaineDuCoach rafraichir />
      </section>
    </div>
  );
}
