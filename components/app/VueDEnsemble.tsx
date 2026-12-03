import { Carte } from './Ui';
import { TitreSection } from './habillage/Briques';
import h from './habillage/habillage.module.css';
import { TEXTES_COURSES, type Evenement } from '@/lib/app/sesCourses';
import { dateAbregee } from '@/lib/app/plan';

// LA VUE D'ENSEMBLE, EN HAUT DE LA PAGE D'UN ATHLÈTE, EN LECTURE, SOUS LA 9.x SEULEMENT (décision 241 du coach, 25/11/2026) : son profil (côte, tapis, critères, vitesse critique, repères) et ses courses sur une ligne
// de temps (objectifs, préparations, courses pendant une récupération). « Complet » ou « Il manque : … » se lit juste en dessous, en tête de la carte « Ce que j'ai besoin de savoir ».
export default function VueDEnsemble({ coureur, courses }: { coureur: [string, string][]; courses: Evenement[] }) {
  const t = TEXTES_COURSES;
  return (
    <section className={h.groupe}>
    <TitreSection titre={t.vueDEnsemble} />
    <Carte className="!p-5 space-y-3">
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2">
        {coureur.map(([titre, valeur]) => (
          <div key={titre}>
            <dt className="text-t-note font-semibold text-gris">{titre}</dt>
            <dd className="text-sm font-bold text-indigo">{valeur}</dd>
          </div>
        ))}
      </dl>
      {courses.length === 0 ? <p className="pt-2 border-t border-indigo/[0.07] text-sm text-gris">{t.sansCourse}</p> : (
        <ol className="pt-2 border-t border-indigo/[0.07] space-y-1.5">
          {courses.map((c, i) => (
            <li key={`${c.date}:${c.nom}:${i}`} className="flex items-baseline gap-3 text-sm">
              <span className="w-16 shrink-0 font-bold tabular-nums text-vert">{dateAbregee(c.date, false)}</span>
              <span className={c.genre === t.majeur ? 'font-bold text-indigo' : 'text-gris'}>{c.nom}</span>
              <span className="ml-auto text-t-note font-semibold text-gris">{c.genre}</span>
            </li>
          ))}
        </ol>
      )}
    </Carte>
    </section>
  );
}
