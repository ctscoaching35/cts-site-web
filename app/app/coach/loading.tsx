import clsx from 'clsx';
import s from '@/components/app/habillage/habillage.module.css';

// L'attente entre deux pages de l'espace coach (retour du coach du 20/10/2026) : la forme de la page dès le clic (le bandeau, puis deux cartes).
export default function ChargementCoach() {
  return (
    <div className={clsx(s.racine, s.page)} aria-busy="true" aria-label="Chargement">
      <div className={clsx(s.bandeau, s.court, s.contours, 'min-h-40')} />
      <div className={clsx(s.corps, s.outil)}>
        <div className={clsx(s.attente, 'h-40 animate-pulse')} />
        <div className={clsx(s.attente, 'h-64 animate-pulse')} />
      </div>
    </div>
  );
}
