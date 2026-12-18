import { coteEnClair } from '@/lib/cote';
import * as Q from '@/lib/questionnairePlan';

// Ses réponses d'achat en clair : la course (verrouillée), puis l'entraînement. Jamais la santé.
export default function ResumeReponses({ e }: { e: Q.Etat }) {
  return (
    <p className="text-t-texte text-indigo leading-relaxed">
      <b>{e.courseNom}</b> · {e.km} km · {e.dplus} m D+ · chrono visé {Q.hm(Q.dureeH(e.heures, e.minutes) ?? 0)} · formule {e.mois} mois<br />
      {e.seances} séances par semaine ({e.jours.join(', ')}), ta sortie longue le {e.jourSl}, ta côte de {coteEnClair(e.cote)}, {e.tapis === 'oui' ? 'avec' : 'sans'} tapis
    </p>
  );
}
