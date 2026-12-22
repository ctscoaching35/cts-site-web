/**
 * Les briques de la trame visuelle de l'app (docs/TRAME_VISUELLE.md). Toute page se compose avec elles, et avec le bandeau
 * (Bandeau.tsx) et les pièces (Pieces.tsx). Aucune valeur ici : les couleurs, rayons, ombres et tailles viennent des jetons
 * de habillage.module.css (.racine). Sans état : servent au serveur comme au navigateur.
 */
import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage.module.css';
import f from './fiche.module.css';
import { Ic, type PICTOS } from './Pieces';

type Picto = keyof typeof PICTOS;
// Les quatre tons d'une carte de couleur : indigo (n), vert (v), menthe (m), blanche (b).
export type Ton = 'n' | 'v' | 'm' | 'b';

// Le titre d'une section, avec son tiret menthe. droite : une étiquette ou un lien, au bout de la ligne.
export function TitreSection({ titre, droite = null, id }: { titre: string; droite?: React.ReactNode; id?: string }) {
  return <div id={id} className={s.titreS}><h2>{titre}</h2>{droite}</div>;
}

// La carte de couleur : une entrée vers un outil ou une page. Par deux ou par quatre, jamais seule.
export function CarteCouleur({ ton, picto, href, titre, texte, ou }: { ton: Ton; picto: Picto; href: string; titre: string; texte: string; ou: string }) {
  return (
    <Link href={href} className={clsx(s.pilier, s[ton], s.press)}>
      <span className={s.rond}><Ic p={picto} taille="m" /></span>
      <b>{titre}</b>
      <span className={s.t}>{texte}</span>
      <span className={s.ou}>{ou}</span>
    </Link>
  );
}
export function CartesCouleur({ children }: { children: React.ReactNode }) {
  return <div className={s.piliers}>{children}</div>;
}

// Le message clé : l'idée à retenir, en tête de page. Une seule par page. html : un texte de confiance, écrit par nous.
export function MessageCle({ etiquette = 'À retenir', ton = 'v', html, children }: { etiquette?: string; ton?: 'v' | 'n' | 'm'; html?: string; children?: React.ReactNode }) {
  return (
    <aside className={clsx(s.cle, ton !== 'v' && s[ton])}>
      <span className={s.eyebrow}>{etiquette}</span>
      {html ? <p dangerouslySetInnerHTML={{ __html: html }} /> : <p>{children}</p>}
    </aside>
  );
}

// La carte de lecture : un texte long (fiche, explication). html : le corps d'une page du site, de confiance.
// textuel : des tableaux de texte (la dernière colonne reste à gauche), non de chiffres.
export function CarteLecture({ html, children, textuel = false }: { html?: string; children?: React.ReactNode; textuel?: boolean }) {
  const classe = clsx(f.fiche, textuel && f.textuel);
  return html ? <article className={classe} dangerouslySetInnerHTML={{ __html: html }} /> : <article className={classe}>{children}</article>;
}

// La bande indigo à courbes de niveau : un seul message fort, en fin de page. Ses cartes translucides : <Verres>.
export function BandeIndigo({ surtitre, titre, idTitre, className, children }: {
  surtitre?: string; titre: string; idTitre?: string; className?: string; children?: React.ReactNode;
}) {
  return (
    <section className={clsx(s.bande, s.contours, className)} aria-labelledby={idTitre}>
      {surtitre && <span className={s.eyebrow}>{surtitre}</span>}
      <h2 id={idTitre}>{titre}</h2>
      {children}
    </section>
  );
}
export function Verres({ html, points }: { html?: string; points?: React.ReactNode[] }) {
  return html
    ? <div className={s.verres} dangerouslySetInnerHTML={{ __html: html }} />
    : <ul className={s.verres}>{(points ?? []).map((p, i) => <li key={i}>{p}</li>)}</ul>;
}

// La rangée : une icône ou une date, un titre, une ligne de détail, et au bout un état ou un chevron.
export function Rangee({ href, picto, ton = 'b', tete, surtitre, titre, detail, bas = null, fin = null }: {
  href?: string; picto?: Picto; ton?: Ton; tete?: React.ReactNode; surtitre?: string; titre: string; detail?: string;
  bas?: React.ReactNode; fin?: React.ReactNode;
}) {
  const contenu = (
    <>
      {tete ?? (picto && <span className={clsx(s.rond, ton !== 'b' && s[ton])}><Ic p={picto} taille="m" /></span>)}
      <span className={s.txt}>
        {surtitre && <span className={s.eyebrow}>{surtitre}</span>}
        <b>{titre}</b>
        {detail && <span>{detail}</span>}
        {bas}
      </span>
      {fin ?? (href && <Ic p="chevron" />)}
    </>
  );
  return href ? <Link href={href} className={clsx(s.rang, s.press)}>{contenu}</Link> : <div className={s.rang}>{contenu}</div>;
}
// Le bloc de date d'une rangée : le jour en grand, le mois dessous.
export function BlocDate({ jour, mois }: { jour: string; mois: string }) {
  return <span className={s.blocDate}><b>{jour}</b><span>{mois}</span></span>;
}

// Les cartes de repères : trois chiffres à retenir, côte à côte. nuit : sur un bandeau ou une bande indigo.
export function Reperes({ items, nuit = false }: { items: { nom: string; valeur: string; unite?: string }[]; nuit?: boolean }) {
  return nuit ? (
    <dl className={s.faitsN}>{items.map((r) => <div key={r.nom}><dt>{r.nom}</dt><dd>{r.valeur}{r.unite && <small> {r.unite}</small>}</dd></div>)}</dl>
  ) : (
    <div className={s.faits}>{items.map((r) => <div key={r.nom} className={s.fait}><span>{r.nom}</span><b>{r.valeur}{r.unite && <small> {r.unite}</small>}</b></div>)}</div>
  );
}

// La carte blanche d'une page : un surtitre vert, un titre, du contenu. attention : l'encadré ambré (santé, à vérifier).
export function Carte({ surtitre, titre, attention = false, id, children }: { surtitre?: string; titre?: string; attention?: boolean; id?: string; children?: React.ReactNode }) {
  return (
    <section id={id} className={clsx(s.carte, attention && s.sante)}>
      {surtitre && <span className={s.cT}>{surtitre}</span>}
      {titre && <h3 className={s.cH}>{titre}</h3>}
      {children}
    </section>
  );
}

// Le bloc sauge : un groupe de lignes ou de questions dans une carte blanche, avec son petit titre vert (« Le corps des pages », §5).
// aFaire : le point ambre d'un groupe qu'il reste à remplir. droite : une étiquette après le titre (« facultative »).
export function BlocSauge({ titre, aFaire = false, droite = null, className, children }: {
  titre?: React.ReactNode; aFaire?: boolean; droite?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={clsx(s.blocSauge, className)}>
      {titre && <h4 className={s.blocTitre}>{titre}{droite}{aFaire && <i className={s.aFaire} aria-label="à compléter" role="img" />}</h4>}
      <div className={s.blocCorps}>{children}</div>
    </div>
  );
}

// Deux colonnes sur ordinateur (« Le corps des pages », §5) : ce qui se fait à gauche, ce qui accompagne (colonne) à droite, qui reste à
// l'écran. Sur téléphone, l'un sous l'autre. Les mêmes classes que <Corps className={s.avecCote}>, pour un composant du navigateur.
export function DeuxColonnes({ colonne, children }: { colonne: React.ReactNode; children: React.ReactNode }) {
  return <div className={s.avecCote}><div className={s.principal}>{children}</div><aside className={s.cote}>{colonne}</aside></div>;
}

// Un champ de formulaire : son libellé au-dessus, l'erreur dessous. L'enfant est un input, un select ou le SelecteurDate.
export function Champ({ libelle, erreur, children }: { libelle: string; erreur?: string | null; children: React.ReactNode }) {
  return <label className={s.champ}>{libelle}{children}{erreur && <span className={s.err}>{erreur}</span>}</label>;
}

// Le bouton. Vert : l'action principale, une par écran. clair : sur l'indigo. contour : l'action secondaire.
export function Bouton({ ton = 'vert', href, picto, court = false, children, ...reste }: {
  ton?: 'vert' | 'clair' | 'contour' | 'indigo'; href?: string; picto?: Picto; court?: boolean; children: React.ReactNode;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'className'>) {
  const classe = clsx(s.btn, ton !== 'vert' && s[ton], court && s.court, s.press);
  const contenu = <>{children}{picto && <Ic p={picto} />}</>;
  return href ? <Link href={href} className={classe}>{contenu}</Link> : <button type="button" {...reste} className={classe}>{contenu}</button>;
}

// Une photo entière et son texte : l'un sous l'autre sur téléphone, côte à côte sur ordinateur.
export function PhotoTexte({ photo, titre, inverse = false, children }: { photo: React.ReactNode; titre: string; inverse?: boolean; children: React.ReactNode }) {
  return (
    <div className={clsx(s.photoTexte, inverse && s.inverse)}>
      {photo}
      <div><TitreSection titre={titre} />{children}</div>
    </div>
  );
}
export function Texte({ children }: { children: React.ReactNode }) {
  return <p className={s.texteL}>{children}</p>;
}
