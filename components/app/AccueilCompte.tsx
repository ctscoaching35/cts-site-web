import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import { Ic, LogoPuce, Pastille, Photo, PastilleEtat, RepereFiche, type PICTOS } from './habillage/Pieces';
import { PlaceFixe } from './habillage/PlaceFixe';
import type { Famille } from '@/lib/app/bibliotheque';
import { etatCalendrier, etatDossiers, etatProfil } from '@/lib/app/outilsDuCompte';
import { aDesTests, type TestsGratuits } from '@/lib/app/profilGratuit';
import { aVenir, formate, joursAvant, mesure, prochaine, resumeAVenir, type Course } from '@/lib/app/saison';
import { A_LIRE, fichesEnAvant } from '@/lib/app/vitrine';

// L'accueil du compte gratuit connecté (lot 2, maquette v5 validée par le coach, écran 2) : la prochaine course et la
// saison d'abord, les quatre outils avec où la personne en est, des fiches à lire, la place fixe. Ni rappels, ni agenda,
// ni fiche « prête » ou « à compléter » : rien de cela n'est codé.
export default function AccueilCompte({ initiales, prenom = null, courses, disponible, dossiers, tests, jour, familles, planOuvert, suite = '', coache = false }: {
  initiales: string; courses: Course[];
  // Son prénom, quand on le connaît (un coaché : celui de sa fiche) : « Bonjour Camille » ; rien sinon (décision du coach du 06/12/2026).
  prenom?: string | null;
  // Faux quand la table du calendrier manque : l'ajout est masqué.
  disponible: boolean;
  dossiers: number; tests: TestsGratuits; jour: string; familles: Famille[]; planOuvert: boolean;
  // La démonstration locale : le paramètre gardé sur les liens vers le calendrier.
  suite?: string;
  // Un coaché (07/12/2026) : il est déjà suivi par CTS, l'encart « Aller plus loin » (coaching, plans) disparaît.
  coache?: boolean;
}) {
  const pro = prochaine(courses, jour);
  // Des courses à venir, mais toutes « pas prises » : ni « prochaine course », ni « aucune course à venir » (le résumé à côté en compte).
  const enAttente = !pro && aVenir(courses, jour).length > 0;
  const calendrier = `/app/courses${suite ? `?${suite}` : ''}`;
  // La page de la prochaine course : sa fiche, ou ce qu'il faut remplir pour l'obtenir.
  const saPage = pro ? `/app/courses?c=${encodeURIComponent(pro.cle)}${suite ? `&${suite}` : ''}` : calendrier;
  const ajout = `/app/courses?ajout=1${suite ? `&${suite}` : ''}`;
  const jm = pro ? joursAvant(pro.date, jour) : 0;
  return (
    <main className={s.racine}>
      <div className={clsx(s.bandeau, s.coache, s.contours)}>
        <div className={s.heroTop}>
          <LogoPuce href="/app" />
          <Pastille href="/app/compte" initiales={initiales} />
        </div>
        <h1 className={prenom ? s.bonjour : 'sr-only'}>{prenom ? `Bonjour ${prenom}` : 'Accueil'}</h1>
        <div className={clsx(s.zonePro, s.zoneCompte)}>
          {pro ? (
            <Link href={saPage} className={clsx(s.prochaine, s.press)}>
              <span className={s.eyebrow}>Ta prochaine course</span>
              <span>
                <span className={s.h2}>{pro.nom}</span>
                <span className={s.meta}>{formate(pro.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {mesure(pro)}</span>
                <span className={s.reps}>{pro.etat && <PastilleEtat etat={pro.etat} />}{disponible && <RepereFiche prete={Boolean(pro.fiche)} mise={Boolean(pro.principale)} />}</span>
              </span>
              <span className={s.compteJ}><b>{jm || 'J'}</b><span>{jm ? `jour${jm > 1 ? 's' : ''}` : 'jour J'}</span></span>
            </Link>
          ) : (
            <div className={s.prochaine}>
              <span className={s.eyebrow}>Ta saison</span>
              <span>
                <span className={s.h2}>{enAttente ? 'Pas de course en vue' : courses.length ? 'Rien à l’horizon pour l’instant' : disponible ? 'Ajoute ta première course' : 'Aucune course pour l’instant'}</span>
                <span className={s.meta}>{!disponible ? 'Le dossier d’une course, avec sa date, la place dans ta saison.'
                  : enAttente ? 'Tes courses à venir sont notées « pas pris » : ajoute celle que tu vises.'
                  : courses.length ? 'Une course en tête ? Ajoute-la, on s’occupe du compte à rebours.' : 'Un nom et une date suffisent pour commencer ta saison.'}</span>
              </span>
            </div>
          )}
          {courses.length > 0 && (
            <Link href={calendrier} className={clsx(s.saisonMini, s.press)}>
              <span className={s.teteSaison}><b>Ta saison</b><span>{resumeAVenir(courses, jour)}</span></span>
            </Link>
          )}
          <div className={s.gestes}>
            {courses.length > 0 && <Link href={calendrier} className={clsx(s.btn, s.clair, s.press)}>Voir ma saison</Link>}
            {disponible ? (
              <Link href={ajout} className={clsx(s.btn, courses.length ? s.fant : s.clair, s.press)}><Ic p="plus" />Ajouter une course</Link>
            ) : !courses.length && <Link href="/app/courses/nouvelle" className={clsx(s.btn, s.clair, s.press)}>Créer un dossier de course</Link>}
          </div>
        </div>
      </div>

      <div className={s.corps}>
        {pro && !pro.fiche && disponible && (
          <Link href={saPage} className={clsx(s.rang, s.act, s.press)}>
            <span className={s.rond}><Ic p="fiche" taille="m" /></span>
            <span className={s.txt}>
              <span className={s.eyebrow}>À faire</span>
              <b>Crée la fiche de ta prochaine course</b>
              <span>{pro.km && pro.dplus != null ? 'Il manque ton temps visé. Une minute suffit.' : 'Quelques informations suffisent.'}</span>
            </span>
            <Ic p="chevron" />
          </Link>
        )}
        <div className={s.titreS}><h2>Tes quatre outils</h2></div>
        <div className={s.grilleOutils}>
        <Outil href={calendrier} ton="n" picto="agenda" titre="Mon calendrier de courses" etat={etatCalendrier(courses, jour)} />
        <Outil href={aDesTests(tests) ? '/app/profil' : '/app/profil?test=1'} ton="v" picto="test" titre="Ma carte d’identité de coureur" etat={etatProfil(tests)} />
        <Outil href={dossiers ? calendrier : '/app/courses/nouvelle'} ton="m" picto="fiche" titre="Comprendre ma course" etat={etatDossiers(dossiers)} />
        <Outil href="/app/bibliotheque" picto="livre" titre="La bibliothèque" etat="Les fiches" />
        </div>

        <div className={s.rangeeLire}>

        <Photo fichier="vallee" alt="Une vallée boisée et sa rivière, deux petites silhouettes sur un rocher" />

        <div className={s.titreS}><h2>{pro ? 'À lire avant ta prochaine course' : 'À lire'}</h2></div>
        <div className={s.liste}>
          {fichesEnAvant(familles, A_LIRE).map((f) => (
            <Link key={f.slug} href={`/app/bibliotheque/${f.slug}`}>
              <span><b>{f.titre}</b><span>{f.texte}</span></span><Ic p="chevron" />
            </Link>
          ))}
          <Link href="/app/bibliotheque" className={s.toute}>Toute la bibliothèque ›</Link>
        </div>
        </div>

        {/* Installer l'app, depuis l'accueil (coach, 07/12/2026) : mène à la carte « Installer l'app » de son compte. */}
        <Link href={`/app/compte${suite ? `?${suite}` : ''}#installer`} className={clsx(s.rang, s.press)}>
          <span className={clsx(s.rond, s.m)}><Ic p="bas" taille="m" /></span>
          <span className={s.txt}><b>Installer l’app</b><span>Sur ton téléphone ou ton ordinateur, en un geste.</span></span>
          <Ic p="chevron" />
        </Link>

        {!coache && <PlaceFixe planOuvert={planOuvert} />}
      </div>
    </main>
  );
}

function Outil({ href, ton, picto, titre, etat }: { href: string; ton?: 'n' | 'v' | 'm'; picto: keyof typeof PICTOS; titre: string; etat: string }) {
  return (
    <Link href={href} className={clsx(s.rang, s.outil, s.press)}>
      <span className={clsx(s.rond, ton && s[ton])}><Ic p={picto} taille="m" /></span>
      <span className={s.txt}><b>{titre}</b><span>{etat}</span></span>
      <Ic p="chevron" />
    </Link>
  );
}
