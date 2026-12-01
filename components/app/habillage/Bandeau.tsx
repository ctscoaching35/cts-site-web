/**
 * Le bandeau et le corps d'une page de l'app (maquettes v4 et v5) : le même que celui des accueils et de « Ta saison »,
 * pour toutes les autres pages. En haut à gauche, le logo (ou le retour, puis le logo à droite) ; à droite, ce que la
 * page y met (le compte, « Me connecter », « Fermer »). Sans état : sert au serveur comme au navigateur.
 */
import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage.module.css';
import { Ic, LogoPuce, Pastille } from './Pieces';

export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <main className={clsx(s.racine, s.page, className)}>{children}</main>;
}

export function Bandeau({ accueil = '/app', retour = null, droite = null, sousCarte = false, children = null }: {
  accueil?: string; retour?: { href: string; libelle: string } | null; droite?: React.ReactNode;
  // Vrai quand la première carte du corps remonte sur le bandeau.
  sousCarte?: boolean; children?: React.ReactNode;
}) {
  return (
    <header className={clsx(s.bandeau, sousCarte ? s.sousCarte : s.court, s.contours)}>
      <div className={s.heroTop}>
        {retour ? (
          <>
            <Link href={retour.href} className={clsx(s.lienClair, s.retour, s.press)}><Ic p="chevron" />{retour.libelle}</Link>
            <LogoPuce href={accueil} />
          </>
        ) : (
          <>
            <LogoPuce href={accueil} />
            {droite}
          </>
        )}
      </div>
      {children}
    </header>
  );
}

// Le titre d'une page dans son bandeau.
export function Titre({ surtitre, titre, children }: { surtitre?: string; titre: string; children?: React.ReactNode }) {
  return (
    <div className={clsx(s.heroTxt, s.court)}>
      {surtitre && <span className={s.eyebrow}>{surtitre}</span>}
      <h1>{titre}</h1>
      {children}
    </div>
  );
}

// className : la composition sur ordinateur (habillage.module.css, « Ordinateur »).
export function Corps({ children, monte = false, className }: { children: React.ReactNode; monte?: boolean; className?: string }) {
  return <div className={clsx(s.corps, monte && s.monteFort, className)}>{children}</div>;
}

// Le coin droit du bandeau dans l'app gratuite : « Me connecter » pour un visiteur, son initiale pour un compte.
export function CoinGratuit({ cas, email }: { cas: string; email?: string }) {
  return cas === 'gratuit'
    ? <Pastille href="/app/compte" initiales={(email ?? '').trim().charAt(0).toUpperCase() || 'CTS'} />
    : <Link href="/app/me-connecter" data-compte className={clsx(s.lienClair, s.press)}>Me connecter</Link>;
}
