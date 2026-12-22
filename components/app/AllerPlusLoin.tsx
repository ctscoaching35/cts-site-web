import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import { Ic } from './habillage/Pieces';

// « Aller plus loin » : l'encart d'après un test, une fiche de course, les courses du visiteur. Plans en vente (planOuvert,
// lib/planAcces.ts) : il mène à « Aller plus loin », qui présente le plan puis le coaching. Sinon, le coaching seul, sans
// aucune mention d'un plan (retour du coach du 01/12/2026 ; maquette v5 : « avant la vente des plans, le coaching seul »).
export function AllerPlusLoin({ planOuvert, titre = 'Pour t’entraîner : un plan écrit pour toi, ou le coaching humain.',
  prixDes = null, texte = `Un plan de 3, 4 ou 6 mois${prixDes !== null ? `, dès ${prixDes} €` : ''}, écrit d’après ta course, ton profil et ta semaine type. Ou un coach qui te suit, à 89 € par mois.`,
  lienTexte = 'Voir les deux offres', sansPlan }: {
  planOuvert: boolean; prixDes?: number | null; titre?: string; texte?: string; lienTexte?: string; sansPlan?: { titre: string; texte?: string; lienTexte: string };
}) {
  const vue = planOuvert ? { titre, texte, lienTexte } : {
    titre: sansPlan?.titre ?? 'Pour t’entraîner : le coaching individualisé.',
    texte: sansPlan ? sansPlan.texte ?? '' : 'Un coach te suit et adapte ta semaine à ta forme et à ta vie, à 89 € par mois.',
    lienTexte: sansPlan?.lienTexte ?? 'Découvrir le coaching',
  };
  const contenu = (
    <>
      <span className={s.eyebrow}>Aller plus loin</span>
      <p className={s.h2}>{vue.titre}</p>
      {vue.texte && <p>{vue.texte}</p>}
      <span className={clsx(s.btn, s.clair)}>{vue.lienTexte}<Ic p="fleche" /></span>
    </>
  );
  const cadre = clsx(s.bande, s.offres, s.plusLoin, s.contours, s.press);
  return planOuvert
    ? <Link href="/app/aller-plus-loin" className={cadre}>{contenu}</Link>
    : <Link href="/app/le-coaching" className={cadre}>{contenu}</Link>;
}
