'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { effacerDossierBrouillon, garderDossierBrouillon, lireDossierBrouillon } from '@/lib/app/brouillonGratuit';
import { ID_VISITEUR, dossierSur, modeleCarte, nomDeLaCourse, parametresNutrition, type Dossier } from '@/lib/app/courseLibre';
import { lireStrategie } from '@/lib/app/strategiePure';
import { AllerPlusLoin } from '../AllerPlusLoin';
import { SANS_PLAN_APRES_FICHE } from '@/lib/app/propositions';
import CadreSite from '../CadreSite';
import { Carte } from '../Ui';
import clsx from 'clsx';
import s from '../habillage/habillage.module.css';
import { Ic } from '../habillage/Pieces';
import { BlocSauge } from '../habillage/Briques';
import { CourseExemple, MarqueExemple } from '../Exemples';
import { Bandeau, Corps, Page, Titre } from '../habillage/Bandeau';
import { BoutonPartager, EffacerStrategie, SupprimerDossier } from './ActionsDossier';
import DossierCourse, { type FicheDeCourse } from './DossierCourse';
import { dateLongue } from '@/lib/app/plan';

// Le dossier d'un visiteur (sans compte) : il tient le temps de l'onglet (sessionStorage, comme son profil), jamais plus. Pour le
// garder, il se connecte avec le code par e-mail : le compte le reçoit (lib/app/actionsGratuit.ts, garderApresConnexion).
const aujourdhui = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

export function dossierDeLOnglet(): Dossier | null {
  const b = lireDossierBrouillon();
  const d = dossierSur(b);
  if (!b || !d) return null;
  const s = lireStrategie(b.strategie);
  const le = (b.strategie as { le?: unknown } | null)?.le;
  return { id: null, ...d, strategie: s ? { ...s, le: typeof le === 'string' ? le : '' } : null, cree_le: '' };
}

function garderStrategieDeLOnglet(donnees: unknown): { ok: boolean; message: string } {
  const b = lireDossierBrouillon();
  const s = lireStrategie(donnees);
  if (!b || !s) return { ok: false, message: 'Indique au moins la durée de ta course pour garder ta stratégie.' };
  const ok = garderDossierBrouillon({ ...b, strategie: { ...s, le: aujourdhui() } });
  return ok ? { ok: true, message: 'Ta stratégie est gardée.' } : { ok: false, message: 'Ce navigateur ne laisse rien garder le temps de la visite.' };
}

// Le visiteur lit son onglet une fois la page chargée (le serveur ne le voit pas).
function useDossier() {
  const [dossier, setDossier] = useState<Dossier | null | undefined>(undefined);
  useEffect(() => { setDossier(dossierDeLOnglet()); }, []);
  return [dossier, setDossier] as const;
}

// Sous l'invitation à créer son compte (lot 1) : la fiche de course de la visite, et le chemin pour en créer une.
// La page Courses du visiteur, revue avec le coach le 05/12/2026 : d'abord l'exemple de saison (page), puis la fiche montrée par son
// aperçu (CourseExemple, marqué « Exemple ») plutôt que par une phrase, puis le compte (`compte`), le coaching en dernier.
export function ListeVisiteur({ planOuvert, compte = null }: { planOuvert: boolean; compte?: React.ReactNode }) {
  const [dossier] = useDossier();
  return (
    <>
      <div className={s.titreS}><h2>Comprendre ta course</h2></div>
      {dossier ? (
        <>
          <Link href={`/app/courses/${ID_VISITEUR}`} className={clsx(s.rang, s.press)}>
            <span className={clsx(s.rond, s.m)}><Ic p="fiche" taille="m" /></span>
            <span className={s.txt}>
              <span className={s.eyebrow}>La fiche de ta visite</span>
              <b>{nomDeLaCourse(dossier.reponse)}</b>
              <span>{dateLongue(dossier.reponse.course.date, true)} · {String(dossier.reponse.course.distance_km).replace('.', ',')} km · {Math.round(dossier.reponse.course.dplus_m)} m D+</span>
            </span>
            <Ic p="chevron" />
          </Link>
          <p className={s.note}>Sans compte, une seule course à la fois, le temps de cette visite : une nouvelle fiche remplace celle-ci.</p>
        </>
      ) : dossier === null ? (
        <section className={s.carte}>
          <span className={s.cT}>Sa fiche<MarqueExemple /></span>
          <BlocSauge><CourseExemple /></BlocSauge>
          <p className={s.cP}>Importe sa trace GPX : son profil et ses pentes, l’effort à tenir dans tes zones, ta nutrition.</p>
        </section>
      ) : null}
      <Link href="/app/courses/nouvelle" className={clsx(s.btn, dossier ? s.contour : null, s.press)}>{dossier ? 'Une nouvelle course' : 'Créer une fiche de course'}</Link>
      {compte}
      <AllerPlusLoin planOuvert={planOuvert} />
    </>
  );
}

export function DossierVisiteur({ fiches, planOuvert }: { fiches: FicheDeCourse[]; planOuvert: boolean }) {
  const [dossier, setDossier] = useDossier();
  if (!dossier) {
    return (
      <Page className={s.etroite}>
        <Bandeau retour={{ href: '/app/courses', libelle: 'Tes courses' }}>
          <Titre surtitre="Ta fiche de course" titre={dossier === undefined ? 'Ta fiche se charge…' : 'Cette fiche n’est plus là'} />
        </Bandeau>
        {dossier === null && (
          <Corps>
            <section className={s.carte}>
              <p className={s.cP}>Sans compte, elle ne dure que le temps de la visite.</p>
              <Link href="/app/courses/nouvelle" className={clsx(s.btn, s.press)}>Ajouter une course</Link>
            </section>
          </Corps>
        )}
      </Page>
    );
  }
  const ultra = dossier.reponse.effort_jour_j.duree_h > 8;
  return (
    <DossierCourse dossier={dossier} fiches={fiches.filter((f) => ultra || f.slug !== 'ultra')} fiche={(slug) => `/app/bibliotheque/${slug}`}
      nutritionHref={`/app/courses/${ID_VISITEUR}/nutrition`} profilHref="/app/profil?test=1"
      partager={<BoutonPartager modele={modeleCarte(dossier.reponse)} />}
      effacerStrategie={<EffacerStrategie action={async () => {
        const b = lireDossierBrouillon();
        if (b) garderDossierBrouillon({ ...b, strategie: null });
        setDossier(dossierDeLOnglet());
        return { ok: true, message: '' };
      }} />}
      avant={(
        <Carte className="space-y-1.5">
          <p className="text-t-detail text-gris leading-relaxed">
            Sans compte, ce dossier tient le temps de cette visite. Pour le garder sur ton téléphone et ton ordinateur, ton e-mail suffit, sans mot de passe.
          </p>
          <Link href="/app/me-connecter" className="inline-flex items-center min-h-11 text-t-detail font-bold text-teal">Me connecter pour le garder ›</Link>
        </Carte>
      )}
      pied={(
        <>
          <AllerPlusLoin planOuvert={planOuvert} sansPlan={SANS_PLAN_APRES_FICHE} />
          <SupprimerDossier apres="/app/courses" action={async () => { effacerDossierBrouillon(); return { ok: true, message: '' }; }} />
        </>
      )} />
  );
}

// Le calculateur de nutrition ouvert depuis le dossier d'un visiteur : « Garder ma stratégie » la range dans l'onglet.
export function NutritionVisiteur({ titre }: { titre: string }) {
  const [dossier] = useDossier();
  if (dossier === undefined) return null;
  if (!dossier) return <div className="px-4 py-6"><Link href="/app/courses" className="font-bold text-teal">‹ Mes courses</Link></div>;
  const params = new URLSearchParams(parametresNutrition(dossier.reponse, dossier.strategie)).toString();
  return (
    <CadreSite src={`/calculateur-nutrition${params ? `?${params}` : ''}`} titre={titre}
      retour={{ href: `/app/courses/${ID_VISITEUR}`, libelle: 'Retour' }}
      garder={async (donnees) => garderStrategieDeLOnglet(donnees)} masquer=".titre .surtitre" peau />
  );
}
