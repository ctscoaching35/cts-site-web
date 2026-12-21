'use client';
/**
 * « Ta saison », la ligne de saison (lot 1 de l'app, maquette validée par le coach le 30/11/2026, écran C) : la saison sur
 * un fil, du passé vers les objectifs ; ajout et aperçu d'une course. Principale ou secondaire, l'athlète choisit. Les
 * courses connues du coaching se lisent seulement. Ce qu'il ajoute reste dans l'app : rien vers Nolio ni vers l'espace
 * coach. Ni e-mail ni agenda dans ce lot (le mail avant l'ouverture est venu le 10/12/2026, lignes ci-dessous).
 * Toucher une course ouvre SA page (maquette du 21/12/2026) : les trois modules de sa fiche, dépliés sur place et remplis au
 * fur et à mesure ; puis son inscription, sa place, son résultat, son retrait. L'adresse porte ?c=.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import s from '../habillage/habillage.module.css';
import { Ic, LogoPuce, Pastille, PastilleEtat, RepereFiche, Silhouette } from '../habillage/Pieces';
import { modeleCarte, NOM_CLASSE, type Dossier } from '@/lib/app/courseLibre';
import SelecteurDate from '../habillage/SelecteurDate';
import { Bandeau, Corps, Page } from '../habillage/Bandeau';
import { BlocSauge, TitreSection } from '../habillage/Briques';
import type { ProfilDeLaCourse } from '../courses/FormulaireCourse';
import { BoutonPartager, EffacerStrategie } from '../courses/ActionsDossier';
import { TypeDeLaCourse } from '../courses/BlocsCourse';
import { FormParcours, FormTemps, type FicheMaj } from '../courses/CompleterFiche';
import { ALireAvant, EffortDeLaFiche, NutritionDeLaFiche, ParcoursDeLaFiche, type FicheDeCourse } from '../courses/DossierCourse';
import Modules, { type ModuleVu } from '../courses/Modules';
import { effacerStrategieDossier, lireDossier } from '@/lib/app/actionsCourses';
import { aUneTrace } from '@/lib/app/ficheRecalcul';
import { ANCRES, classeDeLaDensite, compteDesModules, densiteDe, idDeLaFiche, modulesDeLaCourse, resumeDeLaFiche, type CleModule } from '@/lib/app/modulesFiche';
import { ajouterCourse, modifierCourse, retirerCourse, type EtatSaison } from '@/lib/app/actionsSaison';
import {
  aVenir, couleurEtat, courues, COURSE_VIDE, estPassee, ETATS_CHOISIS, formate, joursAvant, libelleEtat, lireModification, lireNouvelle, mesure,
  passees, prochainePrincipale, resumeAVenir, silhouette, texteOuverture, texteRang, texteTemps, trier, type Colonnes, type Course, type Etat,
} from '@/lib/app/saison';
import { COURSE_EXEMPLE, moisExemple, PREPARATION_EXEMPLE, profilDeCourseExemple } from '@/lib/app/coureurExemple';

const TYPES: Record<string, string> = NOM_CLASSE;

// De quoi créer la fiche sur la page de la course (compte gratuit seulement). demonstration : l'adresse de la fiche d'exemple.
export type CreationDeFiche = { profil: ProfilDeLaCourse | null; demonstration: string | null };

type Props = {
  courses: Course[]; jour: string;
  // Faux quand la table manque : l'ajout et les changements sont masqués.
  disponible: boolean;
  coache: boolean; demonstration: boolean;
  accueil: string; compte: { href: string; initiales: string };
  // Les dossiers de course (trace GPX) : un compte gratuit les crée ; null pour les autres.
  creerDossier: string | null;
  // Un coaché : le chemin pour proposer un objectif à son coach.
  proposerObjectif: string | null;
  sansDate?: { id: string; nom: string }[];
  // Venu de « Ajouter une course » sur l'accueil : le panneau d'ajout est déjà ouvert.
  ajoutOuvert?: boolean;
  // La course dont la page est ouverte (?c=), et de quoi créer sa fiche sur place.
  courseOuverte?: string | null;
  creationDeFiche?: CreationDeFiche | null;
  // Sous la fiche dépliée : les fiches de la bibliothèque à lire avant la course, et ce que la page propose ensuite.
  fiches?: FicheDeCourse[];
  apresFiche?: React.ReactNode;
};

const AIDE_PRINCIPALE = 'Un objectif majeur de ta saison.';
const AIDE_SECONDAIRE = 'Une course de préparation, sur le chemin de ton objectif.';
// Depuis le 07/12/2026, son coach la lit sur sa page (lib/app/coursesDeSonApp.ts).
// Le mail avant l’ouverture (lib/app/alerteOuverture.ts, 10/12/2026) : la veille et environ deux heures avant, par e-mail.
const AIDE_PREVENIR = 'On te prévient par e-mail la veille et deux heures avant l’ouverture.';
const RESTE_ICI = 'Ton coach la voit aussi.';

// Les colonnes de la base, vues comme les champs d'une course (la démonstration change la liste sans rien enregistrer).
const appliquer = (c: Course, k: Colonnes): Course => ({
  ...c,
  ...(k.nom !== undefined && { nom: k.nom }),
  ...(k.course_date !== undefined && { date: k.course_date }),
  ...(k.distance_km !== undefined && { km: k.distance_km }),
  ...(k.dplus_m !== undefined && { dplus: k.dplus_m }),
  ...(k.principale !== undefined && { principale: k.principale }),
  ...(k.inscription !== undefined && { etat: k.inscription }),
  ...(k.ouverture_le !== undefined && { ouverture: k.ouverture_le }),
  ...(k.lien !== undefined && { lien: k.lien }),
  ...(k.temps_s !== undefined && { tempsS: k.temps_s }),
  ...(k.rang !== undefined && { rang: k.rang }),
  ...(k.partants !== undefined && { partants: k.partants }),
});

export default function CalendrierSaison(p: Props) {
  const { jour, coache, demonstration, disponible } = p;
  const router = useRouter();
  const [courses, setCourses] = useState(p.courses);
  useEffect(() => { setCourses(p.courses); }, [p.courses]);
  const [passeesOuvertes, setPasseesOuvertes] = useState(false);
  const [ajoutVisible, setAjoutVisible] = useState(Boolean(p.ajoutOuvert && disponible));
  // La course dont la page est ouverte (null : la ligne de saison). Le bouton retour du téléphone la referme.
  const [page, setPage] = useState<string | null>(p.courseOuverte ?? null);
  const empilee = useRef(false);
  useEffect(() => {
    const suivre = () => { empilee.current = false; setPage(new URLSearchParams(window.location.search).get('c')); };
    window.addEventListener('popstate', suivre);
    return () => window.removeEventListener('popstate', suivre);
  }, []);
  const adresse = (cle: string | null) => {
    const u = new URL(window.location.href);
    if (cle) u.searchParams.set('c', cle); else u.searchParams.delete('c');
    u.searchParams.delete('ajout');
    return `${u.pathname}${u.search}`;
  };
  const ouvrir = (cle: string) => {
    window.history.pushState(null, '', adresse(cle));
    empilee.current = true;
    setPage(cle);
    window.scrollTo(0, 0);
  };
  const refermer = () => {
    if (empilee.current) { window.history.back(); return; }
    window.history.replaceState(null, '', adresse(null));
    setPage(null);
  };
  const [toast, setToast] = useState('');
  const minuterie = useRef<ReturnType<typeof setTimeout>>();
  const dire = (message: string) => {
    setToast(message);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => setToast(''), 4000);
  };
  useEffect(() => () => clearTimeout(minuterie.current), []);

  const av = aVenir(courses, jour);
  const pa = passees(courses, jour);
  const nbCourues = courues(courses, jour).length;
  const princ = prochainePrincipale(courses, jour);
  const ouverte = page ? courses.find((c) => c.cle === page) ?? null : null;
  // Le calendrier d'un compte gratuit sans aucune course : prêt à remplir, avec l'exemple de ce qu'il donne.
  const vide = !coache && courses.length === 0;

  async function envoyer(geste: () => Promise<EtatSaison>): Promise<boolean> {
    if (demonstration) return true;
    const r = await geste().catch(() => ({ ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie dans un moment.' }));
    if (!r.ok) dire(r.message);
    router.refresh();
    return r.ok;
  }

  // Un changement : relu ici avec la même règle que le serveur, montré tout de suite, puis enregistré.
  async function changer(c: Course, champs: Record<string, unknown>, message?: string): Promise<string | null> {
    const lu = lireModification(champs);
    if (!lu.ok) return lu.message;
    setCourses((liste) => liste.map((x) => (x.cle === c.cle ? appliquer(x, lu.colonnes) : x)));
    // Un dossier qui entre au calendrier change de clé : sa page se referme.
    if (c.source === 'dossier' && !demonstration) refermer();
    const connue = c.source === 'coach' ? { nom: c.nom, date: c.date, km: c.km, dplus: c.dplus, principale: c.principale } : undefined;
    if (await envoyer(() => modifierCourse(c.cle, champs, connue)) && message) dire(message);
    return null;
  }

  async function retirer(c: Course) {
    refermer();
    setCourses((liste) => liste.filter((x) => x.cle !== c.cle));
    const dossier = /^\/app\/courses\/([0-9a-f-]{36})$/i.exec(c.fiche ?? '')?.[1];
    if (await envoyer(() => retirerCourse({ cle: c.cle, date: c.date, nom: c.nom, plan: c.plan, dossier }))) dire('Course retirée.');
  }

  async function ajouter(saisie: Record<string, unknown>): Promise<{ champ: string; message: string } | null> {
    const lu = lireNouvelle(saisie, jour);
    if (!lu.ok) return { champ: lu.champ, message: lu.message };
    if (demonstration) {
      const k = lu.colonnes;
      setCourses((liste) => trier([...liste, appliquer({ ...COURSE_VIDE, cle: `s:demo-${liste.length}`, source: 'saisie', nom: k.nom!, date: k.course_date!,
        km: k.distance_km ?? null, dplus: k.dplus_m ?? null }, k)]));
    }
    setAjoutVisible(false);
    if (await envoyer(() => ajouterCourse(saisie))) dire(coache ? `Course ajoutée. ${RESTE_ICI}` : 'Course ajoutée.');
    return null;
  }

  const ligne = (c: Course) => <Ligne key={c.cle} c={c} jour={jour} reperes={Boolean(p.creerDossier)} ouvrir={() => ouvrir(c.cle)} />;
  let dernierMois = '';
  const message = <div className={s.toast} role="status" aria-live="polite">{toast}</div>;

  // La prochaine course principale : dans le bandeau sur téléphone, dans la colonne de droite sur ordinateur.
  const carteDeLaPrincipale = princ ? (
    <button type="button" className={clsx(s.princS, s.press)} onClick={() => ouvrir(princ.cle)}>
      <span className={s.txt}>
        <span className={s.eyebrow}>Ta prochaine course principale</span>
        <b>{princ.nom}</b>
        <span>{formate(princ.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
      </span>
      <span className={s.jm}>{joursAvant(princ.date, jour) ? `J-${joursAvant(princ.date, jour)}` : 'Jour J'}</span>
    </button>
  ) : null; // Sans course principale, pas d'encadré vide collé au bouton « Ajouter » (coach, 14/12/2026).

  if (ouverte) {
    return (
      <>
        <PageCourse key={ouverte.cle} c={ouverte} jour={jour} fermer={refermer} accueil={p.accueil} disponible={disponible} modifiable={disponible}
          creerDossier={p.creerDossier} creation={p.creationDeFiche ?? null} fiches={p.fiches ?? []} apresFiche={p.apresFiche ?? null} demonstration={demonstration}
          changer={(champs, m) => changer(ouverte, champs, m)} retirer={() => retirer(ouverte)} />
        {/* Le message vit hors de la page : il lui faut les couleurs de l'habillage. */}
        <div className={s.racine}>{message}</div>
      </>
    );
  }

  return (
    <div className={s.racine}>
      <div className={clsx(s.saison, s.contours)}>
        <div className={s.calTop}>
          <LogoPuce href={p.accueil} />
          <Pastille href={p.compte.href} initiales={p.compte.initiales} />
        </div>
        <div className={s.calTitre}>
          <div><h1>Ta saison</h1><p>{resumeAVenir(courses, jour)}</p></div>
          {disponible && (
            <button type="button" className={clsx(s.plus, s.press)} onClick={() => setAjoutVisible(true)}><Ic p="plus" />Ajouter</button>
          )}
        </div>
        <div className={s.princTete}>{carteDeLaPrincipale}</div>
      </div>

      <div className={s.calCols}>
      <div className={s.fil}>
        {pa.length > 0 && (
          <>
            <button type="button" className={clsx(s.passeesBtn, s.press)} aria-expanded={passeesOuvertes} onClick={() => setPasseesOuvertes((v) => !v)}>
              {nbCourues} {nbCourues > 1 ? 'courses courues' : 'course courue'} · résultats<Ic p="bas" />
            </button>
            {passeesOuvertes && pa.map((c) => (
              <div key={c.cle}>
                <p className={s.moisT}>{formate(c.date, { month: 'long', year: 'numeric' })}</p>
                {ligne(c)}
              </div>
            ))}
          </>
        )}
        <p className={s.auj}><i /><span>Aujourd’hui · {formate(jour, { day: 'numeric', month: 'long' })}</span></p>
        {av.map((c) => {
          const mois = formate(c.date, { month: 'long', year: 'numeric' });
          const titre = mois !== dernierMois;
          dernierMois = mois;
          return <div key={c.cle}>{titre && <p className={s.moisT}>{mois}</p>}{ligne(c)}</div>;
        })}
        {/* Retouche 3 du coach (05/12/2026) : un calendrier vide est prêt à remplir, les mois qui viennent chacun avec sa case ; dessous, un exemple. */}
        {disponible && (vide ? moisQuiViennent(jour).map((mois) => (
          <div key={mois}>
            <p className={s.moisT}>{mois}</p>
            <button type="button" className={clsx(s.ajoutCarte, s.press)} onClick={() => setAjoutVisible(true)}><Ic p="plus" />Ajouter une course</button>
          </div>
        )) : (
          <button type="button" className={clsx(s.ajoutCarte, s.press)} onClick={() => setAjoutVisible(true)}><Ic p="plus" />Ajouter une course</button>
        ))}
      </div>

      <div className={s.calCote}>
      <div className={s.seulOrdi}>
        {carteDeLaPrincipale}
        {disponible && (
          <button type="button" className={clsx(s.btn, s.press)} onClick={() => setAjoutVisible(true)}><Ic p="plus" />Ajouter une course</button>
        )}
      </div>
      <div className={s.sousFil}>
        {vide && <SaisonExemple jour={jour} />}
        {p.sansDate?.map((d) => (
          <Link key={d.id} href={`/app/courses/${d.id}`} className={s.rang}>
            <span className={s.txt}><b>{d.nom}</b><span>Fiche de course, sans date</span></span><Ic p="chevron" />
          </Link>
        ))}
        {p.creerDossier && (
          <Link href={p.creerDossier} className={clsx(s.rang, s.press)}>
            <span className={s.rond}><Ic p="fiche" taille="m" /></span>
            <span className={s.txt}><b>Créer une fiche de course</b><span>Importe sa trace GPX : pentes, effort, nutrition.</span></span>
            <Ic p="chevron" />
          </Link>
        )}
        {p.proposerObjectif && <Link href={p.proposerObjectif} className={s.lienDiscret}>Proposer un objectif à ton coach ›</Link>}
      </div>
      </div>
      </div>

      {ajoutVisible && <Panneau titre="Ajouter une course" fermer={() => setAjoutVisible(false)} sombre><Ajout coache={coache} jour={jour} ajouter={ajouter} /></Panneau>}
      {message}
    </div>
  );
}

// ─── L'exemple (retouche 3 du coach, 05/12/2026) ─────────────────────────
// Le mois en cours et les deux suivants, en toutes lettres.
const moisQuiViennent = (jour: string) => [0, 1, 2].map((n) => {
  const d = new Date(Date.UTC(Number(jour.slice(0, 4)), Number(jour.slice(5, 7)) - 1 + n, 1, 12));
  return formate(d.toISOString().slice(0, 10), { month: 'long', year: 'numeric' });
});

// Ce que donne un calendrier rempli : la saison du coureur inventé (lib/app/coureurExemple.ts), dessinée avec les vraies lignes du fil,
// marquée « Exemple », sans rien de cliquable, sans aucun style à elle. Elle ne se montre qu'à qui n'a encore aucune course.
export function SaisonExemple({ jour, titre = 'Ce que ça donne' }: { jour: string; titre?: string }) {
  const m = moisExemple(jour);
  const course = (c: { jour: number; nom: string; km: number; dplus: number }): Course => (
    { ...COURSE_VIDE, cle: `exemple-${c.jour}`, source: 'saisie', nom: c.nom, date: `${m.mois}-${String(c.jour).padStart(2, '0')}`, km: c.km, dplus: c.dplus });
  const courses: Course[] = [
    { ...course(m.preparation), etat: 'ouvertes' },
    { ...course(m.objectif), principale: true, etat: 'dossard', profil: silhouette(profilDeCourseExemple()) },
  ];
  return (
    <>
      <TitreSection titre={titre} droite={<span className={s.jm}>Exemple</span>} />
      <p className={s.note}>La saison d’un coureur inventé : une course de préparation, puis son objectif, avec son compte à rebours et où en est son inscription.</p>
      <div className={s.fil} aria-hidden="true" inert>
        <p className={s.moisT}>{m.titre}</p>
        {courses.map((c) => <Ligne key={c.cle} c={c} jour={jour} reperes={false} ouvrir={() => {}} />)}
      </div>
    </>
  );
}

// Un calendrier d'exemple sur trois mois (page Courses du visiteur, coach, 05/12/2026) : une préparation aux inscriptions ouvertes, une
// course secondaire en liste d'attente, puis l'objectif, dossard obtenu, avec son profil et son compte à rebours. Quatre semaines entre
// chaque, toutes un dimanche à venir ; un titre à chaque nouveau mois, comme le vrai fil.
export function SaisonApercu({ jour }: { jour: string }) {
  const m = moisExemple(jour);
  const dep = new Date(`${m.mois}-${String(m.preparation.jour).padStart(2, '0')}T12:00:00Z`);
  const date = (semaines: number) => new Date(dep.getTime() + semaines * 7 * 86400000).toISOString().slice(0, 10);
  const courses: Course[] = [
    { ...COURSE_VIDE, cle: 'exemple-1', source: 'saisie', nom: PREPARATION_EXEMPLE.nom, date: date(0), km: PREPARATION_EXEMPLE.km, dplus: PREPARATION_EXEMPLE.dplus, etat: 'ouvertes' },
    { ...COURSE_VIDE, cle: 'exemple-2', source: 'saisie', nom: 'Ronde des Crêtes', date: date(4), km: 15, dplus: 400, etat: 'attente' },
    { ...COURSE_VIDE, cle: 'exemple-3', source: 'saisie', nom: COURSE_EXEMPLE.nom, date: date(8), km: COURSE_EXEMPLE.km, dplus: COURSE_EXEMPLE.dplus,
      principale: true, etat: 'dossard', profil: silhouette(profilDeCourseExemple()) },
  ];
  return (
    <div className={s.fil} aria-hidden="true" inert>
      {courses.map((c, i) => {
        const mois = c.date.slice(0, 7);
        const titre = i === 0 || courses[i - 1]!.date.slice(0, 7) !== mois;
        return <div key={c.cle}>{titre && <p className={s.moisT}>{formate(c.date, { month: 'long', year: 'numeric' })}</p>}<Ligne c={c} jour={jour} reperes={false} ouvrir={() => {}} /></div>;
      })}
    </div>
  );
}

// ─── Une course sur le fil ───────────────────────────────────────────────
// reperes : « Créer la fiche » se dit à qui peut la créer (le compte gratuit) ; « Fiche prête », à qui en a une.
function Ligne({ c, jour, reperes, ouvrir }: { c: Course; jour: string; reperes: boolean; ouvrir: () => void }) {
  const passee = estPassee(c, jour);
  const ouverture = texteOuverture(c);
  const jm = joursAvant(c.date, jour);
  const compte = jm ? `J-${jm}` : 'Jour J';
  const resultat = passee ? (
    c.tempsS || c.rang ? (
      <span className={s.etat}>
        {c.tempsS ? <span className={s.temps}>{texteTemps(c.tempsS)}</span> : null}
        {c.rang ? <small>{c.tempsS ? '· ' : ''}{texteRang(c.rang, c.partants)}</small> : null}
      </span>
    ) : c.etat === 'paspris' ? <span className={s.etat}><small>Pas pris</small></span> : null
  ) : c.etat ? (
    <span className={s.etat}>
      {c.etat === 'dossard' ? <span style={{ display: 'flex', color: c.principale ? 'var(--menthe)' : couleurEtat(c.etat) }}><Ic p="coche" taille="xs" /></span>
        : <i className={s.dot} style={{ background: couleurEtat(c.etat) }} />}
      {libelleEtat(c.etat)}
      {ouverture && <small className={s.ligne}>{ouverture}</small>}
    </span>
  ) : null;
  return (
    <button type="button" onClick={ouvrir}
      className={clsx(s.etape, s.press, c.principale && s.princ, passee && s.passe, c.etat === 'paspris' && s.terne)}>
      <span className={s.jour}><b>{formate(c.date, { day: '2-digit' })}</b><span>{formate(c.date, { weekday: 'short' }).replace('.', '')}</span></span>
      <span className={s.noeud}>{c.principale && <Ic p="drapeau" taille="xs" />}</span>
      {c.principale && !passee ? (
        <span className={clsx(s.bloc, s.contours)}>
          <span className={s.sur}>Objectif principal</span>
          <span className={s.nom}>{c.nom}</span>
          <span className={s.meta}>{mesure(c)}</span>
          {resultat}
          {(c.fiche || reperes) && <span className={s.repLigne}><RepereFiche prete={Boolean(c.fiche)} mise /></span>}
          <span className={clsx(s.mini, !c.profil && s.sansProfil)}>{c.profil && <Silhouette hauteurs={c.profil} w={54} h={34} />}<span className={s.jm}>{compte}</span></span>
        </span>
      ) : (
        <span className={s.bloc}>
          <span className={s.nom}>{c.nom}</span>
          <span className={s.meta}>{mesure(c)}{passee && c.principale ? ' · principale' : ''}</span>
          {resultat}
          {!passee && (c.fiche || reperes) && <span className={s.repLigne}><RepereFiche prete={Boolean(c.fiche)} /></span>}
          {!passee && <span className={s.j}>{compte}</span>}
        </span>
      )}
    </button>
  );
}

// ─── Le panneau du bas ───────────────────────────────────────────────────
function Panneau({ titre, fermer, sombre = false, children }: { titre: string; fermer: () => void; sombre?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const fermeture = useRef(fermer);
  fermeture.current = fermer;
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fermeture.current();
      if (e.key !== 'Tab' || !ref.current) return;
      const cibles = ref.current.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, a[href]');
      const premier = cibles[0];
      const dernier = cibles[cibles.length - 1];
      if (e.shiftKey && (document.activeElement === premier || document.activeElement === ref.current)) { e.preventDefault(); dernier?.focus(); }
      else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier?.focus(); }
    };
    document.addEventListener('keydown', touche);
    return () => { document.removeEventListener('keydown', touche); avant?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <>
      <div className={s.voile} onClick={fermer} aria-hidden="true" />
      <div ref={ref} className={s.panneau} role="dialog" aria-modal="true" aria-label={titre} tabIndex={-1}>
        <button type="button" className={clsx(s.fermer, sombre && s.sombre)} onClick={fermer} aria-label="Fermer"><Ic p="croix" /></button>
        <div className={s.panneauIn}>{children}</div>
      </div>
    </>
  );
}

function Segment({ principale, choisir }: { principale: boolean; choisir: (v: boolean) => void }) {
  return (
    <div className={s.seg}>
      <button type="button" aria-pressed={principale} onClick={() => choisir(true)}>Principale</button>
      <button type="button" aria-pressed={!principale} onClick={() => choisir(false)}>Secondaire</button>
    </div>
  );
}

// ─── La page d'une course (maquette validée par le coach le 21/12/2026) ───
// Les trois modules de sa fiche (Parcours, Effort, Nutrition) sont sur la page : un clic les déplie sur place, un module vide
// dit ce qu'il attend et ouvre son formulaire, chaque information ajoutée recalcule la fiche. À droite (en haut, repliés en
// une ligne, sur téléphone) : son inscription, sa place dans la saison, la course. La distance et le D+ se donnent à un seul
// endroit, le module « Parcours » : sans fiche ils se rangent dans le calendrier, ensuite la fiche et le calendrier se suivent.
function PageCourse({ c, jour, fermer, accueil, disponible, modifiable, creerDossier, creation, fiches, apresFiche, demonstration, changer, retirer }: {
  c: Course; jour: string; fermer: () => void; accueil: string; disponible: boolean; modifiable: boolean; creerDossier: string | null;
  creation: CreationDeFiche | null; fiches: FicheDeCourse[]; apresFiche: React.ReactNode; demonstration: boolean;
  changer: (champs: Record<string, unknown>, message?: string) => Promise<string | null>; retirer: () => void;
}) {
  const router = useRouter();
  const passee = estPassee(c, jour);
  const jm = joursAvant(c.date, jour);
  const [confirmer, setConfirmer] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); }, []);
  // Sa fiche : celle de l'app se déplie ici ; celle d'un plan garde sa page. Sans fiche, un compte qui peut en créer la remplit ici.
  const idFiche = idDeLaFiche(c.fiche);
  const aCreer = !c.fiche && !passee && Boolean(creerDossier);
  const remplir = Boolean(creation) && !passee;
  // undefined : en cours de lecture ; null : illisible.
  const [dossier, setDossier] = useState<Dossier | null | undefined>(undefined);
  useEffect(() => {
    if (!idFiche) { setDossier(undefined); return; }
    let vivant = true;
    lireDossier(idFiche).then((d) => { if (vivant) setDossier(d); }).catch(() => { if (vivant) setDossier(null); });
    return () => { vivant = false; };
  }, [idFiche, c.resume]);
  // La trace choisie avant le temps visé, et la mesure d'une course du coaching (elle ne vit pas dans le calendrier).
  const [fichier, setFichier] = useState<File | null>(null);
  const [tenue, setTenue] = useState<{ km: number; dplus: number } | null>(null);
  // Toute course se retire, coaching compris (13/12/2026).
  const retirable = disponible;
  // Le nom, la date et le parcours d'une course que la personne a ajoutée ; ceux d'un coaching restent ceux du coaching.
  const aElle = modifiable && c.source !== 'coach';
  const km = c.km ?? tenue?.km ?? null;
  const dplus = c.dplus ?? tenue?.dplus ?? null;
  const garderMesure = async (distance: string, d: string): Promise<string | null> => {
    if (aElle) return changer({ km: distance, dplus: d });
    const lu = lireModification({ km: distance, dplus: d });
    if (!lu.ok) return lu.message;
    setTenue({ km: lu.colonnes.distance_km ?? 0, dplus: lu.colonnes.dplus_m ?? 0 });
    return null;
  };
  const apres = (maj: FicheMaj | null) => {
    if (maj && dossier) setDossier({ ...dossier, ...maj });
    router.refresh();
  };

  const avecModules = Boolean(idFiche) || (aCreer && Boolean(creation));
  const resume = dossier ? resumeDeLaFiche(dossier) : c.resume ?? null;
  const resumes = modulesDeLaCourse({ km, dplus, resume }).map((m) => (remplir ? m : { ...m, manque: undefined }));
  const compte = compteDesModules(resumes);
  const commun = {
    course: { nom: c.nom, date: c.date, distance: km ? String(km) : '', dplus: dplus != null ? String(dplus) : '' },
    dossier: dossier ?? null, profil: creation?.profil ?? null, demonstration, fichier, setFichier, apres,
  };
  const attente = <p className={s.cP}>{dossier === null ? 'Sa fiche n’a pas pu être lue. Recharge la page dans un moment.' : 'Sa fiche se charge…'}</p>;
  const densite = densiteDe(km, dplus);
  const formParcours = <FormParcours key={`${km}-${dplus}-${dossier?.reponse.course.distance_km ?? ''}`} {...commun} garderMesure={garderMesure} />;
  const contenus: Record<CleModule, React.ReactNode> = {
    parcours: idFiche ? (dossier ? (
      <>
        <ParcoursDeLaFiche dossier={dossier} />
        {remplir && <Repli ouvertAuDepart={!aUneTrace(dossier)} libelle={aUneTrace(dossier) ? 'Remplacer la trace GPX, modifier la distance ou le D+' : 'Ajouter la trace GPX, modifier la distance ou le D+'}>{formParcours}</Repli>}
      </>
    ) : attente) : (
      <>
        {densite != null && (
          <>
            <BlocSauge titre="Le type de ta course" droite={<span className={s.mq}>{Math.round(densite)} m D+/km</span>}>
              <TypeDeLaCourse classe={classeDeLaDensite(densite)} />
            </BlocSauge>
            <BlocSauge titre="Profil et pentes">
              <p>Ils se dessinent avec la trace GPX de la course. Sans elle, la fiche part de la distance et du dénivelé que tu as donnés.</p>
            </BlocSauge>
          </>
        )}
        {formParcours}
      </>
    ),
    effort: idFiche ? (dossier ? (
      <>
        <EffortDeLaFiche dossier={dossier} profilHref={remplir ? (demonstration ? '/app/profil?compte=1' : '/app/profil?test=1') : null} />
        {remplir && <Repli libelle="Modifier ton temps visé"><FormTemps key={dossier.entrees.temps_cible} {...commun} /></Repli>}
      </>
    ) : attente) : <FormTemps {...commun} />,
    nutrition: dossier ? (
      <NutritionDeLaFiche dossier={dossier} nutritionHref={c.nutrition}
        effacerStrategie={remplir && idFiche && !demonstration ? <EffacerStrategie action={() => effacerStrategieDossier(idFiche)} /> : null} />
    ) : attente,
  };
  const PICTO = { parcours: 'fiche', effort: 'pouls', nutrition: 'nutrition' } as const;
  const TITRE = { parcours: 'Parcours', effort: 'Effort', nutrition: 'Nutrition' };
  const ultra = (dossier?.reponse.effort_jour_j.duree_h ?? 0) > 8;

  // Ce qui se règle : son inscription, sa place, la course elle-même.
  const reglages: ModuleVu[] = [];
  if (!passee && modifiable) {
    reglages.push({
      cle: 'inscription', ancre: 'inscription', picto: 'agenda', titre: 'Ton inscription', etat: 'neutre',
      fort: c.etat ? libelleEtat(c.etat) : 'À préciser', sous: texteOuverture(c),
      contenu: (
        <>
          <div className={s.chips} role="radiogroup" aria-label="État de ton inscription">
            {ETATS_CHOISIS.map(([cle, libelle, couleur]) => (
              <button key={cle} type="button" className={s.chip} role="radio" aria-checked={c.etat === cle} onClick={() => changer({ etat: cle })}>
                <i className={s.dot} style={{ background: couleur }} />{libelle}
              </button>
            ))}
          </div>
          {c.etat && <CorpsEtat c={c} etat={c.etat} changer={changer} />}
        </>
      ),
    }, {
      cle: 'place', ancre: 'place', picto: 'drapeau', titre: 'Sa place dans ta saison', etat: 'neutre',
      fort: c.principale ? 'Course principale' : 'Course secondaire', sous: c.principale ? AIDE_PRINCIPALE : AIDE_SECONDAIRE,
      contenu: <Segment principale={c.principale} choisir={(v) => { if (v !== c.principale) changer({ principale: v }, v ? 'Course passée en principale.' : 'Course passée en secondaire.'); }} />,
    });
  }
  const retrait = retirable && (
    <button type="button" className={clsx(s.lienDiscret, s.danger)} onClick={() => (confirmer ? retirer() : setConfirmer(true))}>
      {confirmer ? 'Confirmer le retrait' : 'Retirer de mon calendrier'}
    </button>
  );
  if (aElle) {
    reglages.push({
      cle: 'course', ancre: 'la-course', picto: 'objectif', titre: 'La course', etat: 'neutre',
      fort: c.nom, sous: [formate(c.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), km ? mesure({ km, dplus }) : null].filter(Boolean).join(' · '),
      contenu: (
        <>
          <Champ libelle="Nom" type="text" valeur={c.nom} enregistrer={(v) => changer({ nom: v })} />
          <Champ libelle="Date" type="date" valeur={c.date} enregistrer={(v) => changer({ date: v })} />
          {avecModules
            ? <p className={s.aide}>Sa distance et son D+ se donnent dans « Parcours ».</p>
            : (
              <div className={s.deux}>
                <Champ libelle="Distance · km" type="text" inputMode="decimal" valeur={c.km ? String(c.km).replace('.', ',') : ''} enregistrer={(v) => changer({ km: v })} />
                <Champ libelle="D+ · m" type="text" inputMode="numeric" valeur={c.dplus != null ? String(c.dplus) : ''} enregistrer={(v) => changer({ dplus: v })} />
              </div>
            )}
          {retrait}
        </>
      ),
    });
  }
  const dansLaSaison = (
    <>
      {reglages.length > 0 && <Modules modules={reglages} surOrdinateur />}
      {!aElle && retrait}
    </>
  );
  // Ce qui se lit ou se remplit (sa fiche, son résultat) ; ce qui se règle (son inscription, sa place, son retrait).
  const aGauche = c.source === 'coach' || Boolean(c.fiche) || aCreer || passee;
  const aDroite = modifiable || retirable;
  const aDonner = (texte: string) => (aCreer && creation ? <dd className={s.vide}>{texte}</dd> : <dd>—</dd>);
  return (
    <Page>
      <header className={clsx(s.bandeau, s.court, s.contours)}>
        <div className={s.heroTop}>
          <button type="button" className={clsx(s.lienClair, s.retour, s.press)} onClick={fermer}><Ic p="chevron" />Ma saison</button>
          <LogoPuce href={accueil} />
        </div>
        <div className={s.ficheTitre}>
          <div>
            <span className={s.eyebrow}>{c.principale ? 'Course principale' : 'Course secondaire'}</span>
            <h1>{c.nom}</h1>
            <p>{formate(c.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          {!passee && <span className={s.compteJ}><b>{jm || 'J'}</b><span>{jm ? `jour${jm > 1 ? 's' : ''}` : 'jour J'}</span></span>}
        </div>
        <dl className={s.faitsN}>
          <div><dt>Distance</dt>{km ? <dd>{km.toLocaleString('fr-FR')} km</dd> : aDonner('à donner')}</div>
          <div><dt>Dénivelé +</dt>{dplus != null ? <dd>{dplus.toLocaleString('fr-FR')} m</dd> : aDonner('à donner')}</div>
          {passee ? <div><dt>Temps</dt><dd>{c.tempsS ? texteTemps(c.tempsS) : '—'}</dd></div>
            : resume?.temps ? <div><dt>Temps visé</dt><dd>{resume.temps}</dd></div>
              : aCreer ? <div><dt>Temps visé</dt>{aDonner('à choisir')}</div>
                : <div><dt>Départ dans</dt><dd>{jm} {jm > 1 ? 'jours' : 'jour'}</dd></div>}
        </dl>
        {c.profil && <div className={s.sil}><Silhouette hauteurs={c.profil} w={390} h={60} /></div>}
      </header>

      {/* Le corps des pages (§5) : sa fiche à gauche, large ; à droite, ce qui se règle. Sur téléphone, les réglages d'abord, repliés. */}
      <Corps className={aGauche && aDroite ? clsx(s.avecCote, s.coteDevant) : aGauche ? undefined : s.colonnes}>
        {aGauche ? aDroite && <div className={s.cote}>{dansLaSaison}</div> : dansLaSaison}
        {aGauche && (
          <div className={s.principal}>
            {c.source === 'coach' && <p className={s.note}>{c.cle.startsWith('c:nolio:')
              ? 'Cette course vient de ton calendrier Nolio. Si tu la retires ici, elle reste dans Nolio.'
              : 'Cette course vient de ton coaching. Si tu la retires, ton coach est prévenu.'}</p>}

            {avecModules && (
              <>
                <TitreSection titre="Sa fiche" droite={<span className={s.mq}>{compte.complete && <Ic p="coche" taille="xs" />}{compte.texte}</span>} />
                {remplir && (
                  <p className={s.sousTitreS}>{compte.complete ? 'Elle se recalcule dès que tu changes une info.'
                    : 'Elle se construit au fil de ce que tu lui donnes. Chaque info la recalcule.'}</p>
                )}
                <Modules modules={resumes.map((m) => ({ ...m, ancre: ANCRES[m.cle], picto: PICTO[m.cle], titre: TITRE[m.cle], contenu: contenus[m.cle] }))} />
                {dossier && <BoutonPartager modele={modeleCarte(dossier.reponse)} />}
                {dossier && <ALireAvant fiches={fiches.filter((f) => ultra || f.slug !== 'ultra')} fiche={(slug) => `/app/bibliotheque/${slug}`} />}
                {dossier && apresFiche}
              </>
            )}
            {c.fiche && !idFiche && <SaFiche c={c} />}
            {aCreer && !creation && <Link className={clsx(s.btn, s.indigo, s.press)} href={creerDossier!}><Ic p="fiche" />Créer sa fiche (trace GPX)</Link>}

            {passee && c.rang ? (
              <div className={s.etatCorps}><p><b>{texteRang(c.rang, c.partants)}</b> à l’arrivée{c.tempsS ? `, en ${texteTemps(c.tempsS)}` : ''}.</p></div>
            ) : null}
            {passee && modifiable && <div className={s.carte}><Resultat c={c} changer={changer} /></div>}
          </div>
        )}
      </Corps>
    </Page>
  );
}

// Un lien discret qui déplie de quoi modifier, sous ce qui se lit.
function Repli({ libelle, ouvertAuDepart = false, children }: { libelle: string; ouvertAuDepart?: boolean; children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(ouvertAuDepart);
  return (
    <>
      <div className={s.modLiens}><button type="button" className={s.lienT} aria-expanded={ouvert} onClick={() => setOuvert((v) => !v)}>{libelle}</button></div>
      {ouvert && children}
    </>
  );
}

// La fiche d'un plan (elle garde sa page) : ses trois lignes (parcours, effort, nutrition), puis les chemins vers elle.
function SaFiche({ c }: { c: Course }) {
  const r = c.resume;
  const glucides = r?.nutrition?.find((x) => x.nom === 'Glucides');
  const boisson = r?.nutrition?.find((x) => x.nom === 'Boisson');
  return (
    <>
      <TitreSection titre="Sa fiche" droite={<span className={s.mq}><Ic p="coche" taille="xs" />prête</span>} />
      <section className={s.carte}>
        {r && (
          <ul className={s.resumeBlocs}>
            <li className={s.blocSauge}>
              <span className={s.blocTitre}><Ic p="fiche" />Parcours</span>
              <b>{[r.classe ? TYPES[r.classe] : null, r.densite != null ? `${Math.round(r.densite)} m D+/km` : null].filter(Boolean).join(' · ') || 'Sa fiche'}</b>
              <small>{r.trace ? 'Profil et pentes établis à partir de sa trace GPX.' : 'Sans trace : la fiche part du dénivelé total.'}</small>
            </li>
            {r.plat && (
              <li className={s.blocSauge}>
                <span className={s.blocTitre}><Ic p="pouls" />Effort{r.duree ? ` · pour ${r.duree}` : ''}</span>
                <b>Sur le plat : {r.plat}</b>
                {r.cote && <small>Dans les côtes : {r.cote}.</small>}
              </li>
            )}
            <li className={s.blocSauge}>
              <span className={s.blocTitre}><Ic p="nutrition" />Nutrition</span>
              {glucides ? <b>{glucides.valeur} de glucides {glucides.sous}</b> : <b>Ta stratégie reste à calculer</b>}
              <small>{boisson ? `Boisson : ${boisson.valeur} ${boisson.sous}` : 'Le calculateur part de la durée de ta fiche.'}</small>
            </li>
          </ul>
        )}
        <div className={s.actions}>
          <Link className={clsx(s.btn, s.press)} href={c.fiche!}><Ic p="fiche" />Ouvrir sa fiche</Link>
          {c.nutrition && <Link className={clsx(s.btn, s.contour, s.press)} href={c.nutrition}><Ic p="nutrition" />Sa nutrition</Link>}
        </div>
      </section>
    </>
  );
}

// Un champ qui s'enregistre quand on le quitte.
function Champ({ libelle, valeur, type, inputMode, placeholder, enregistrer }: {
  libelle: string; valeur: string; type: string; inputMode?: 'url' | 'numeric' | 'decimal'; placeholder?: string; enregistrer: (v: string) => Promise<string | null>;
}) {
  const [v, setV] = useState(valeur);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => { setV(valeur); }, [valeur]);
  return (
    <label className={s.champ}>
      {libelle}
      {type === 'date' || type === 'datetime-local'
        ? <SelecteurDate type={type} valeur={v} onValeur={async (d) => { setV(d); if (d !== valeur) setErreur(await enregistrer(d)); }} />
        : <input type={type} inputMode={inputMode} placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)}
            onBlur={async () => { if (v !== valeur) setErreur(await enregistrer(v)); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />}
      {erreur && <span className={s.err} role="alert">{erreur}</span>}
    </label>
  );
}

function CorpsEtat({ c, etat, changer }: { c: Course; etat: Etat; changer: (champs: Record<string, unknown>) => Promise<string | null> }) {
  const lien = (libelle: string) => (
    <Champ libelle={libelle} type="url" inputMode="url" placeholder="https://" valeur={c.lien ?? ''} enregistrer={(v) => changer({ lien: v })} />
  );
  if (etat === 'avenir' || etat === 'tirage') {
    const tirage = etat === 'tirage';
    return (
      <div className={clsx(s.etatCorps, s.blocSauge)}>
        <Champ libelle={tirage ? 'Date du résultat du tirage' : 'Ouverture des inscriptions'} type="datetime-local" valeur={c.ouverture ?? ''}
          enregistrer={(v) => changer({ ouverture: v })} />
        {!tirage && <p className={s.aide}>{AIDE_PREVENIR}</p>}
        {lien(tirage ? 'Lien du tirage au sort' : 'Lien d’inscription')}
      </div>
    );
  }
  if (etat === 'ouvertes') {
    return (
      <div className={clsx(s.etatCorps, s.blocSauge)}>
        <p>Les inscriptions sont ouvertes. Une fois ton dossard pris, passe la course en « Dossard obtenu ».</p>
        {lien('Lien d’inscription')}
        {c.lien && <a className={clsx(s.btn, s.contour, s.press)} href={c.lien} target="_blank" rel="noopener noreferrer"><Ic p="lien" />Aller m’inscrire</a>}
      </div>
    );
  }
  return (
    <div className={clsx(s.etatCorps, s.blocSauge)}>
      <p>
        {etat === 'attente' ? 'Tu es sur liste d’attente. Dès que ta place se libère, passe la course en « Dossard obtenu ».'
          : etat === 'dossard' ? `Ton dossard est pris. Rendez-vous le ${formate(c.date, { day: 'numeric', month: 'long' })}.`
            : 'Pas de dossard cette fois. La course reste dans ton calendrier, tu peux changer son état à tout moment.'}
      </p>
    </div>
  );
}

// Le résultat d'une course passée : la maquette le montre, il faut bien pouvoir le saisir.
function Resultat({ c, changer }: { c: Course; changer: (champs: Record<string, unknown>, message?: string) => Promise<string | null> }) {
  const [temps, setTemps] = useState(c.tempsS ? texteTemps(c.tempsS) : '');
  const [rang, setRang] = useState(c.rang ? String(c.rang) : '');
  const [partants, setPartants] = useState(c.partants ? String(c.partants) : '');
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <form className={s.blocT} noValidate onSubmit={async (e) => { e.preventDefault(); setErreur(await changer({ temps, rang, partants }, 'Résultat enregistré.')); }}>
      <h4>Ton résultat</h4>
      <label className={s.champ}>Ton temps<input type="text" placeholder="4 h 02" value={temps} onChange={(e) => setTemps(e.target.value)} /></label>
      <div className={s.deux}>
        <label className={s.champ}>Ton classement<input type="number" inputMode="numeric" min={1} value={rang} onChange={(e) => setRang(e.target.value)} /></label>
        <label className={s.champ}>Sur combien<input type="number" inputMode="numeric" min={1} value={partants} onChange={(e) => setPartants(e.target.value)} /></label>
      </div>
      {erreur && <p className={s.err} role="alert">{erreur}</p>}
      <button type="submit" className={clsx(s.btn, s.contour, s.press)}>Enregistrer mon résultat</button>
    </form>
  );
}

// ─── L'ajout d'une course ────────────────────────────────────────────────
function Ajout({ coache, jour, ajouter }: {
  coache: boolean; jour: string; ajouter: (saisie: Record<string, unknown>) => Promise<{ champ: string; message: string } | null>;
}) {
  const [v, setV] = useState({ nom: '', date: '', km: '', dplus: '', etat: 'avenir', ouverture: '', lien: '' });
  const [principale, setPrincipale] = useState(false);
  const [erreur, setErreur] = useState<{ champ: string; message: string } | null>(null);
  const [enCours, setEnCours] = useState(false);
  const saisir = (cle: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((x) => ({ ...x, [cle]: e.target.value }));
  const err = (champ: string) => erreur?.champ === champ && <span className={s.err} role="alert">{erreur.message}</span>;
  const demain = new Date(Date.parse(`${jour}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
  return (
    <>
      <div className={s.titrePanneau}><span className={s.eyebrow}>Nouvelle course</span><h3>Ajoute une course à ta saison</h3></div>
      <form className={s.shCorps} noValidate onSubmit={async (e) => {
        e.preventDefault();
        setEnCours(true);
        setErreur(await ajouter({ ...v, principale }));
        setEnCours(false);
      }}>
        <label className={s.champ}>Nom de la course<input type="text" autoComplete="off" maxLength={80} placeholder="Trail des…" value={v.nom} onChange={saisir('nom')} />{err('nom')}</label>
        <label className={s.champ}>Date<SelecteurDate min={demain} valeur={v.date} onValeur={(d) => setV((x) => ({ ...x, date: d }))} />{err('date')}</label>
        <div className={s.deux}>
          <label className={s.champ}>Distance (km)<input type="number" inputMode="decimal" min={1} placeholder="25" value={v.km} onChange={saisir('km')} />{err('distance')}</label>
          <label className={s.champ}>Dénivelé (m D+)<input type="number" inputMode="numeric" min={0} placeholder="800" value={v.dplus} onChange={saisir('dplus')} />{err('dplus')}</label>
        </div>
        <div className={s.blocT}>
          <h4>Sa place dans ta saison</h4>
          <Segment principale={principale} choisir={setPrincipale} />
          <p className={s.aide}>{principale ? AIDE_PRINCIPALE : AIDE_SECONDAIRE}</p>
        </div>
        {/* Une question courte se répond par des pastilles (§5) : le choix en indigo, comme sur la page de la course. */}
        <div className={s.blocT}>
          <h4 id="ajout-inscription">Son inscription</h4>
          <div className={s.chips} role="radiogroup" aria-labelledby="ajout-inscription">
            {ETATS_CHOISIS.map(([cle, libelle, couleur]) => (
              <button key={cle} type="button" className={s.chip} role="radio" aria-checked={v.etat === cle} onClick={() => setV((x) => ({ ...x, etat: cle }))}>
                <i className={s.dot} style={{ background: couleur }} />{libelle}
              </button>
            ))}
          </div>
        </div>
        {(v.etat === 'avenir' || v.etat === 'tirage') && (
          <label className={s.champ}>{v.etat === 'tirage' ? 'Date du résultat du tirage' : 'Ouverture des inscriptions'}
            <SelecteurDate type="datetime-local" valeur={v.ouverture} onValeur={(d) => setV((x) => ({ ...x, ouverture: d }))} />{err('ouverture')}
            {v.etat === 'avenir' && <span className={s.aide}>{AIDE_PREVENIR}</span>}
          </label>
        )}
        <label className={s.champ}>Lien d’inscription<input type="url" inputMode="url" placeholder="https://" value={v.lien} onChange={saisir('lien')} />{err('lien')}</label>
        {coache && <p className={s.aide}>{RESTE_ICI}</p>}
        <button type="submit" disabled={enCours} className={clsx(s.btn, s.press)}>Ajouter à mon calendrier</button>
      </form>
    </>
  );
}
