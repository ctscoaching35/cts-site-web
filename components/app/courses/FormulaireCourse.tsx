'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { enregistrerDossier } from '@/lib/app/actionsCourses';
import { garderDossierBrouillon, lireBrouillon } from '@/lib/app/brouillonGratuit';
import {
  SAISIE_COURSE_VIDE, allegerReponse, appelerCourseLibre, construireDemande, reperesDuProfil,
  type SaisieCourse,
} from '@/lib/app/courseLibre';
import { calculer, type TestsGratuits } from '@/lib/app/profilGratuit';
import clsx from 'clsx';
import s from '../habillage/habillage.module.css';
import { Ic } from '../habillage/Pieces';
import SelecteurDate from '../habillage/SelecteurDate';
import { Bandeau, Corps, Page, Titre } from '../habillage/Bandeau';

// La nouvelle course (maquette « Course » validée le 16/11/2026) : sa trace GPX, ou sa distance et son D+ ; sa date ; le temps visé.
// Le navigateur appelle le moteur directement (la trace peut dépasser les 4,5 Mo que le serveur du site relaie ; le moteur ne
// garde rien). Les repères viennent du profil : un compte gratuit, celui qu'il a gardé (la FC seulement avec son accord) ; un
// visiteur, ce qu'il a sous les yeux dans l'onglet (sa vitesse critique seulement : la FC ne part jamais pour lui).
// Le fichier GPX n'est conservé nulle part : lu, envoyé au moteur, oublié.
const TAILLE_MAX_GPX = 10 * 1024 * 1024;
// Le refus d'une trace trop lourde : la phrase du moteur (AF.1), dite avant l'envoi.
const TRACE_TROP_LOURDE = 'Ta trace GPX est trop lourde : exporte-la de nouveau, sans les points inutiles.';

export type ProfilDeLaCourse = { tests: TestsGratuits; avecFc: boolean };

// depart : la course du calendrier dont on crée la fiche sur place (maquette v5, écran 5) : ce qui est connu est coché, le
// reste se remplit. demonstration : la démonstration locale n'appelle pas le moteur, elle mène à la fiche d'exemple.
export default function FormulaireCourse({ compte, profil, depart = null, demonstration = null }: {
  compte: boolean; profil: ProfilDeLaCourse | null;
  depart?: { nom: string; date: string; resume: string; distance: string; dplus: string } | null;
  demonstration?: string | null;
}) {
  const router = useRouter();
  const [saisie, setSaisie] = useState<SaisieCourse>(depart
    ? { ...SAISIE_COURSE_VIDE, nom: depart.nom, date: depart.date, distance: depart.distance, dplus: depart.dplus }
    : SAISIE_COURSE_VIDE);
  const [fichier, setFichier] = useState<File | null>(null);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  // Le profil d'un visiteur : lu dans l'onglet, une fois la page chargée.
  const [vu, setVu] = useState<ProfilDeLaCourse | null>(profil);
  useEffect(() => {
    if (compte) return;
    const b = lireBrouillon();
    const c = b ? calculer(b, '') : null;
    setVu({ tests: c?.ok ? c.tests : {}, avecFc: false });
  }, [compte]);

  const reperes = vu ? reperesDuProfil(vu.tests, vu.avecFc) : null;
  const champ = (cle: keyof SaisieCourse) => (e: React.ChangeEvent<HTMLInputElement>) => setSaisie((s) => ({ ...s, [cle]: e.target.value }));
  const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur('');
    if (demonstration) { router.push(demonstration); return; }
    if (fichier && fichier.size > TAILLE_MAX_GPX) { setErreur(TRACE_TROP_LOURDE); return; }
    setEnCours(true);
    const demande = construireDemande(saisie, { reperes });
    const r = await appelerCourseLibre(demande, fichier);
    if (!r.ok) { setErreur(r.message); setEnCours(false); return; }
    // Ce qui se range : la réponse allégée, et ce qui est parti (jamais le fichier).
    const dossier = { entrees: { ...demande, trace: Boolean(fichier) }, reponse: allegerReponse(r.reponse), strategie: null };
    if (compte) {
      const s = await enregistrerDossier(dossier);
      if (!s.ok || !s.id) { setErreur(s.message || 'L’enregistrement n’a pas abouti. Réessaie dans un moment.'); setEnCours(false); return; }
      router.push(`/app/courses/${s.id}`);
      return;
    }
    // Un visiteur : son dossier tient le temps de l'onglet. Sans stockage (navigation privée stricte), il ne peut pas se garder.
    if (!garderDossierBrouillon(dossier)) { setErreur('Ce navigateur ne laisse rien garder le temps de la visite : le dossier ne peut pas s’afficher.'); setEnCours(false); return; }
    router.push('/app/courses/ici');
  }

  const champTemps = (
    <>
      <label className={s.champ}>
        Temps visé
        <input required value={saisie.temps} onChange={champ('temps')} placeholder="2h15" autoComplete="off" inputMode="text" />
      </label>
      <p className={s.aide}>Écris-le comme 5h30, 5:30 ou 90 min.</p>
      <details>
        <summary className={clsx(s.lienT, 'cursor-pointer')}>Je ne sais pas quel temps viser</summary>
        <p className={s.aide}>
          Pars du temps d’une course récente de distance et de dénivelé proches, ou du temps des arrivants de l’an dernier, donné sur le
          site de la course : ce n’est qu’un point de départ, tu pourras refaire la fiche avec un autre temps.
        </p>
      </details>
    </>
  );
  // À la souris : le fichier peut aussi être déposé sur le bouton (sans cela, le navigateur l'ouvre et la saisie est perdue).
  const deposer = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (!/\.gpx$/i.test(f.name)) { setErreur('Ce fichier n’est pas une trace .gpx.'); return; }
    setFichier(f);
    setErreur('');
  };
  const champTrace = (
    <>
      <label className={clsx(s.btn, s.contour, s.depot, 'cursor-pointer text-center')} onDragOver={(e) => e.preventDefault()} onDrop={deposer}>
        <input type="file" accept=".gpx,application/gpx+xml" className="sr-only"
          onChange={(e) => { setFichier(e.target.files?.[0] ?? null); setErreur(''); }} />
        {fichier ? fichier.name : 'Choisir la trace GPX'}
      </label>
      <p className={s.aide}>
        Le fichier .gpx de l’organisateur, ou exporté de ta montre. Il sert à établir le profil de la course, puis seul le résultat est gardé, jamais le fichier.
      </p>
    </>
  );
  const champsMesure = (
    <>
      <div className={s.deux}>
        <label className={s.champ}>
          Distance · km
          <input inputMode="decimal" value={saisie.distance} onChange={champ('distance')} placeholder={fichier ? 'selon la trace' : '18'} required={!fichier} />
        </label>
        <label className={s.champ}>
          D+ · m
          <input inputMode="numeric" value={saisie.dplus} onChange={champ('dplus')} placeholder={fichier ? 'selon la trace' : '540'} required={!fichier} />
        </label>
      </div>
      {fichier && <p className={s.aide}>Avec une trace, laisse ces deux cases vides : elle donne la distance et le dénivelé. Remplies, elles font foi.</p>}
    </>
  );
  const texteReperes = reperes ? (
    <>Ton profil donne tes repères : la fiche s’en sert pour tes zones.</>
  ) : (
    <>
      Sans test, la fiche n’a pas de zones : elle se lit sans tes FC ni tes allures.{' '}
      <Link href="/app/profil?test=1" className={s.enLigne}>Faire un test ›</Link>
    </>
  );
  const fin = (
    <>
      {erreur && <p role="alert" className={s.err}>{erreur}</p>}
      <button type="submit" disabled={enCours} className={clsx(s.btn, s.press)}>{enCours ? 'La fiche se prépare…' : depart ? 'Créer sa fiche' : 'Créer la fiche'}</button>
      <p className={s.aide}>Ces repères informent, ils ne remplacent pas un avis médical personnalisé.</p>
    </>
  );

  if (depart) {
    const connue = Boolean(depart.distance && depart.dplus);
    return (
      <form onSubmit={valider} className={s.carte}>
        <h2 className={s.cT}>Sa fiche<span className={clsx(s.mq, s.dansTitre)}>à compléter</span></h2>
        <b className={s.cH}>{connue ? 'Il manque une information' : 'Il manque quelques informations'}</b>
        <p className={s.cP}>Le reste vient de ton calendrier. Remplis ici, la fiche se crée tout de suite.</p>
        <ul className={s.reste}>
          <li><span className={s.co}><Ic p="coche" taille="xs" /></span><div><b>Son nom et sa date</b><small>{depart.resume}</small></div></li>
          <li>
            <span className={clsx(s.co, !connue && s.vide)}>{connue && <Ic p="coche" taille="xs" />}</span>
            <div>
              <b>Sa distance et son dénivelé</b>
              {connue ? <small>{depart.distance.replace('.', ',')} km · {depart.dplus} m D+</small> : <div className="mt-2 flex flex-col gap-2">{champsMesure}</div>}
            </div>
          </li>
          <li><span className={clsx(s.co, s.vide)} /><div><b>Ton temps visé</b><div className="mt-2 flex flex-col gap-2">{champTemps}</div></div></li>
          <li>
            <span className={clsx(s.co, fichier ? null : s.vide)}>{fichier && <Ic p="coche" taille="xs" />}</span>
            <div><b>Sa trace GPX <span className={s.mq}>facultative</span></b><div className="mt-2 flex flex-col gap-2">{champTrace}</div></div>
          </li>
          <li>
            <span className={clsx(s.co, !reperes && s.vide)}>{reperes && <Ic p="coche" taille="xs" />}</span>
            <div><b>Tes repères</b><small>{texteReperes}</small></div>
          </li>
        </ul>
        {fin}
      </form>
    );
  }

  return (
    <Page className={s.etroite}>
      <Bandeau retour={{ href: '/app/courses', libelle: 'Tes courses' }}>
        <Titre surtitre="Comprendre ta course" titre="Une nouvelle course">
          <p>Sa trace GPX fait toute la fiche : profil, pentes, type de course. Sans trace, la fiche part du dénivelé total.</p>
        </Titre>
      </Bandeau>
      <Corps>
        <form onSubmit={valider} className="flex flex-col gap-3.5">
          <section className={s.carte}>
            <label className={s.champ}>Nom de la course<input maxLength={120} value={saisie.nom} onChange={champ('nom')} placeholder="Trail de la Côte sauvage" autoComplete="off" /></label>
            <label className={s.champ}>Date<SelecteurDate requis min={aujourdhui} valeur={saisie.date} onValeur={(v) => setSaisie((x) => ({ ...x, date: v }))} /></label>
            {champTemps}
          </section>
          <section className={s.carte}>
            <h2 className={s.cT}>Sa trace GPX</h2>
            {champTrace}
            {champsMesure}
          </section>
          <section className={s.carte}>
            <h2 className={s.cT}>Tes repères</h2>
            <p className={s.cP}>{texteReperes}</p>
          </section>
          {fin}
        </form>
      </Corps>
    </Page>
  );
}
