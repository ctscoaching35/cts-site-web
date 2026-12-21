// L'en-tête d'une fiche de course (retour du coach du 20/10/2026 : « plus professionnel, accordé au reste de l'app ») :
// son surtitre, le nom de la course, sa date et son format, puis ses chiffres en pavés (distance, dénivelés, densité,
// temps visé, début de la préparation…), tels que le moteur les donne (ta_course.lignes).
// C30 et C29 (audits du 05/11/2026) : un seul pavé de durée, « Temps visé » (la durée d'effort de « Ton jour J » n'est plus
// redite) ; plus de « Début de la préparation », qui n'a rien à faire sur une fiche de course ; plus de D- tant qu'il n'est
// qu'une hypothèse (« égal au D+, à confirmer »).
const RENOMMES: Record<string, string> = { 'Temps cible': 'Temps visé' };
// La date et le format, sous le nom de la course (dans le bandeau de l'app, ou sous le titre de la fiche privée).
export const sousTitreDeCourse = (lignes: [string, string][]) =>
  [lignes.find(([c]) => c === 'Date')?.[1], lignes.find(([c]) => c === 'Format')?.[1]].filter(Boolean).join(' · ');
// Ses chiffres en pavés, renommés et sans ce qui est déjà dit ailleurs.
export const pavesDeCourse = (lignes: [string, string][]) =>
  lignes.filter(([c, v]) => !['Course', 'Date', 'Format', 'Début de la préparation'].includes(c) && !(c === 'D-' && /hypoth/i.test(v)))
    .map(([c, v]) => [RENOMMES[c] ?? c, v] as [string, string]);
// sansTitre : dans l'app, le surtitre, le nom et la date sont dans le bandeau (trame visuelle, lot 3) ; il ne reste que les pavés.
export default function EnTeteCourse({ surtitre, nom, lignes, sansTitre = false }: { surtitre: string; nom: string; lignes: [string, string][]; sansTitre?: boolean }) {
  const sousTitre = sousTitreDeCourse(lignes);
  const paves = pavesDeCourse(lignes);
  if (sansTitre && paves.length === 0) return null;
  return (
    <div className="space-y-3.5">
      {!sansTitre && <div>
        <div className="text-t-sur font-bold tracking-[0.14em] uppercase text-vert">{surtitre}</div>
        <h1 className="mt-1.5 text-t-page font-extrabold text-indigo tracking-tight leading-tight">{nom}</h1>
        {sousTitre && <p className="mt-1.5 text-t-detail text-gris">{sousTitre}</p>}
      </div>}
      {paves.length > 0 && (
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {paves.map(([cle, v]) => (
            <div key={cle} className="bg-white rounded-bloc border border-bord px-3.5 py-3">
              <dt className="text-t-micro font-bold tracking-[0.1em] uppercase text-gris">{cle}</dt>
              <dd className="mt-1 text-t-champ font-extrabold text-indigo leading-snug">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
