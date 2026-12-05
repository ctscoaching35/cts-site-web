/**
 * Les rendus du coureur « Exemple » (retouche 3 du coach, 05/12/2026) : ce que la personne obtient une fois ses tests faits, ses
 * courses entrées, sa fiche créée. Toujours marqués « Exemple », toujours remplacés par son vrai rendu dès qu'il existe. Les chiffres
 * viennent de lib/app/coureurExemple.ts, donc des calculs de l'app.
 */
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import ProfilCourse from './ProfilCourse';
import { valeursDeZone } from './habillage/Zones';
import { COULEURS_PENTE } from '@/lib/app/charte';
import { COURSE_EXEMPLE, moisExemple, profilDeCourseExemple, profilExemple } from '@/lib/app/coureurExemple';
import { NOMS_DES_ZONES } from '@/lib/app/zonesDuProfil';

// La marque de tout rendu d'exemple : la pastille menthe.
export function MarqueExemple() {
  return <span className={s.jm}>Exemple</span>;
}

// Ses zones, en réduit : une ligne par zone, sa FC et son allure.
export function ZonesExemple() {
  const profil = profilExemple();
  return (
    <ul className={s.exZones} aria-label="Exemple : les zones d’un coureur, avec sa FC et son allure">
      <li className={s.exTete}><span>Zone</span><span>FC</span><span>Allure /km</span></li>
      {NOMS_DES_ZONES.map((z, i) => {
        const v = valeursDeZone(i, profil);
        return (
          <li key={z.nom}>
            <b><i style={{ background: z.couleur }} />{z.nom.replace(/ \(.+\)$/, '')}</b>
            <span>{v.fc.connue ? v.fc.texte : 'RPE'}</span>
            <span>{v.allure.connue ? v.allure.texte.replace(' et plus lent', ' et +') : 'RPE'}</span>
          </li>
        );
      })}
    </ul>
  );
}

const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const mesure = (c: { km: number; dplus: number }) => `${c.km} km · ${c.dplus} m D+`;

// Un mois de son calendrier, avec deux courses : une de préparation, puis son objectif. jour : aujourd'hui (AAAA-MM-JJ).
export function MoisExemple({ jour }: { jour: string }) {
  const mois = moisExemple(jour);
  return (
    <div className={s.exCal} role="img" aria-label={`Exemple : un mois de calendrier avec deux courses, ${mois.preparation.nom} et ${mois.objectif.nom}`}>
      <p className={s.exMoisT}>{mois.titre}</p>
      <div className={s.exMois} aria-hidden="true">
        {JOURS.map((j, i) => <span key={i} className={s.exJ}>{j}</span>)}
        {mois.cases.map((n, i) => (
          <span key={i} className={clsx(n === null && s.exVide, n === mois.preparation.jour && s.exPrepa, n === mois.objectif.jour && s.exObjectif)}>{n}</span>
        ))}
      </div>
      <p className={s.exLigne} aria-hidden="true"><i className={s.exPrepa} /><b>Le {mois.preparation.jour}</b><span>{mois.preparation.nom} · {mesure(mois.preparation)}</span></p>
      <p className={s.exLigne} aria-hidden="true"><i className={s.exObjectif} /><b>Le {mois.objectif.jour}</b><span>{mois.objectif.nom} · {mesure(mois.objectif)}</span></p>
    </div>
  );
}

const LEGENDE = [['montee_raide', 'montée raide'], ['montee', 'montée'], ['vallonne', 'vallonné'], ['descente', 'descente'], ['descente_raide', 'descente raide']] as const;

// Le profil de sa course, coloré par pente, et ses trois chiffres.
export function CourseExemple() {
  return (
    <div className={s.exCourse}>
      <p className={s.exMoisT}>{COURSE_EXEMPLE.nom} · {mesure(COURSE_EXEMPLE)} · {COURSE_EXEMPLE.temps} visées</p>
      <ProfilCourse points={profilDeCourseExemple()} />
      <p className={s.exLegende} aria-hidden="true">
        {LEGENDE.map(([cle, libelle]) => <span key={cle}><i style={{ background: COULEURS_PENTE[cle] }} />{libelle}</span>)}
      </p>
    </div>
  );
}
