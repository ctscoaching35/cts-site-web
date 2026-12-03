import { Carte, Surtitre } from './Ui';
import type { Jointes, LigneDemande } from '@/lib/app/demandesCoaching';
import { sectionsDeLaDemande } from '@/lib/app/demandeEnSections';

// Une demande de coaching, lue en entier par le coach (app gratuite, lot A2) : ses réponses, ce que l'app sait déjà de la personne
// (expérience, tests, style, courses : joints sans qu'elle les redonne), sa santé SEULEMENT si le consentement est donné, le
// téléphone en lien « tel: » et les moments d'appel. Les mêmes sections que l'e-mail du coach (lib/app/demandeEnSections.ts).
// v9 : sous la 9.x, « dénivelé », « allure de référence », « seuil aérobie » (lib/app/motsDuCoach.ts, décision 220 du coach, 24/11/2026) ; faux, les mots d'avant.
export default function DemandeLue({ d, jointes, v9 = false }: { d: LigneDemande; jointes: Jointes; v9?: boolean }) {
  return (
    <>
      {sectionsDeLaDemande(d, jointes, v9).map((s) => (
        <Carte key={s.titre} className="!p-5 space-y-1">
          <Surtitre>{s.titre}</Surtitre>
          <dl>
            {s.lignes.map((l) => (
              <div key={`${l.titre}-${l.valeur}`} className="grid grid-cols-[minmax(0,10rem)_1fr] gap-x-4 gap-y-0.5 py-2 border-t first:border-t-0 border-indigo/[0.07] text-sm">
                <dt className="text-gris font-semibold">{l.titre}</dt>
                <dd className="text-indigo whitespace-pre-line break-words">
                  {l.cle === 'telephone' ? <a href={`tel:${d.telephone}`} className="font-bold text-vert">{l.valeur}</a> : l.valeur}
                </dd>
              </div>
            ))}
          </dl>
        </Carte>
      ))}
    </>
  );
}
