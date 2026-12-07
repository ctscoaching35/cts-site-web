import type { ComponentProps } from 'react';
import { BlocNotes } from './CarteIdentite';
import CarteSavoir from './CarteSavoir';
import ObjectifsAVerifier from './ObjectifsAVerifier';
import PointsPourLui from './PointsPourLui';
import SonPointDuDimanche from './SonPointDuDimanche';
import { Carte } from './Ui';
import { TitreSection } from './habillage/Briques';
import h from './habillage/habillage.module.css';
import { TEXTES_PAGE_ATHLETE } from '@/lib/app/pageAthleteSimple';

// LA PAGE D'UN COACHÉ PENDANT LA PAUSE (coach, 07/12/2026, maquette validée) : ce qui est à voir, ses réponses du dimanche, ses objectifs, puis repliés ce qui fait tourner le moteur et ses zones, enfin ses notes.
type Props = {
  aVoir: ComponentProps<typeof PointsPourLui>;
  point: ComponentProps<typeof SonPointDuDimanche> | null;
  savoir: ComponentProps<typeof CarteSavoir> | null;
  objectifs: Omit<ComponentProps<typeof ObjectifsAVerifier>, 'plat'>;
  courses: React.ReactNode;
  zones: React.ReactNode;
  notes: ComponentProps<typeof BlocNotes> | null;
};

function Volet({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <details className="group">
      <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer min-h-14 flex items-center justify-between gap-3 rounded-bloc bg-blanc px-5 text-sm font-bold text-indigo">
        {titre}
        <span aria-hidden className="text-lg text-vert transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

export default function PageAthleteEnPause({ aVoir, point, savoir, objectifs, courses, zones, notes }: Props) {
  return (
    <div className={h.principal}>
      <PointsPourLui {...aVoir} titre="À voir" />
      {point && <SonPointDuDimanche {...point} />}
      <section className={h.groupe}>
        <TitreSection titre={TEXTES_PAGE_ATHLETE.objectifs} />
        <Carte className="!p-5"><ObjectifsAVerifier {...objectifs} plat /></Carte>
      </section>
      {courses}
      {/* Repliés (coach, 07/12/2026 : « pas besoin de voir en première intention ») ; un lien vers l'un de leurs champs les rouvre (OuvrirLeReglage). */}
      {savoir && <Volet titre={savoir.titre}><CarteSavoir {...savoir} sansTitre /></Volet>}
      {zones && (
        <Volet titre="Ses zones et son style de coureur">
          <Carte id="ce-qu-il-lit" className="!p-5 space-y-5 scroll-mt-6">{zones}</Carte>
        </Volet>
      )}
      {notes && (
        <section className={h.groupe}>
          <TitreSection titre={TEXTES_PAGE_ATHLETE.notes} />
          <BlocNotes {...notes} />
        </section>
      )}
    </div>
  );
}
