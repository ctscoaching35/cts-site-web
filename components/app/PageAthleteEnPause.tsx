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

// LA PAGE D'UN COACHÉ PENDANT LA PAUSE (coach, 07/12/2026, maquette validée) : ce qui est à voir, ses réponses du dimanche, ce qui fait tourner le moteur, ses objectifs, ses notes.
type Props = {
  aVoir: ComponentProps<typeof PointsPourLui>;
  point: ComponentProps<typeof SonPointDuDimanche> | null;
  savoir: ComponentProps<typeof CarteSavoir> | null;
  objectifs: Omit<ComponentProps<typeof ObjectifsAVerifier>, 'plat'>;
  courses: React.ReactNode;
  notes: ComponentProps<typeof BlocNotes> | null;
};

export default function PageAthleteEnPause({ aVoir, point, savoir, objectifs, courses, notes }: Props) {
  return (
    <div className={h.principal}>
      <PointsPourLui {...aVoir} titre="À voir" />
      {point && <SonPointDuDimanche {...point} />}
      {savoir && <CarteSavoir {...savoir} />}
      <section className={h.groupe}>
        <TitreSection titre={TEXTES_PAGE_ATHLETE.objectifs} />
        <Carte className="!p-5"><ObjectifsAVerifier {...objectifs} plat /></Carte>
      </section>
      {courses}
      {notes && (
        <section className={h.groupe}>
          <TitreSection titre={TEXTES_PAGE_ATHLETE.notes} />
          <BlocNotes {...notes} />
        </section>
      )}
    </div>
  );
}
