import type { Metadata } from 'next';
import { tableauClair } from '@/lib/app/tronconsClairs';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import ProfilCourse from '@/components/app/ProfilCourse';
import RepartitionPentes from '@/components/app/RepartitionPentes';
import StrategieCourse from '@/components/app/StrategieCourse';
import EnTeteCourse from '@/components/app/EnTeteCourse';
import { Partie, Puces, Tableau } from '@/components/app/Texte';
import { planDuJeton } from '@/lib/app/ficheCourse';
import CorpsFichePreparation, { type FichePrep } from '@/components/app/FichePreparation';
import { type Plan } from '@/lib/app/plan';
import { COURSE_OBJECTIF, parametresCalculateur, strategiesDuPlan, type Strategie } from '@/lib/app/strategie';
import { clientService, supabaseConfigure } from '@/lib/app/supabase';

// Lue à chaque visite : le plan peut avoir été refait.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Ta fiche course — CTS Coaching', robots: { index: false, follow: false } };

// La fiche de course d'un athlète coaché (CTS_NOLIO_CADRAGE.md dans le dépôt du moteur, F2) : « Ta course » et « Ton
// jour J » de son plan, le même contenu que l'app, par un lien privé, sans compte. Un lien faux : introuvable.
// ?course=AAAA-MM-JJ (PO3, PO4) : la fiche d'une de ses courses de préparation, sans plan à elle.
export default async function FicheCourse({ params, searchParams }: {
  params: Promise<{ jeton: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!supabaseConfigure()) notFound();
  const planId = planDuJeton((await params).jeton);
  if (!planId) notFound();
  const course = (await searchParams).course;
  // Ses stratégies gardées dans l'app (décision coach du 20/10/2026) : affichées ici aussi ; elles se modifient dans l'app.
  const strategies = await strategiesDuPlan(planId);
  if (typeof course === 'string') {
    const { data: fp, error } = await clientService().from('plans').select('fiches_preparation, intake').eq('id', planId).maybeSingle();
    const fiche = !error ? ((fp as { fiches_preparation?: Record<string, FichePrep> } | null)?.fiches_preparation ?? {})[course] : undefined;
    if (!fiche) notFound();
    const niveau = String(((fp?.intake ?? {}) as Record<string, unknown>).niveau ?? '');
    const s = strategies[course] ?? null;
    return <FichePreparation fiche={fiche} strategie={s}
      calculateur={`/calculateur-nutrition?${new URLSearchParams(parametresCalculateur(fiche.course.temps_cible, niveau, s))}`} />;
  }
  const { data } = await clientService().from('plans').select('donnees, intake').eq('id', planId).maybeSingle();
  const plan = data?.donnees as Plan | undefined;
  if (!plan) notFound();
  const { profil, terrain, determinants: d, jour_j: j } = plan;
  const strategie = strategies[COURSE_OBJECTIF] ?? null;
  const calculateur = `/calculateur-nutrition?${new URLSearchParams(parametresCalculateur(plan.course.temps_cible,
    String(((data?.intake ?? {}) as Record<string, unknown>).niveau ?? ''), strategie))}`;
  const t = profil.troncons && { ...profil.troncons, tableau: tableauClair(profil.troncons.tableau) };
  return (
    <div className="min-h-screen bg-sand">
      <header className="bg-indigo text-white">
        <div className="mx-auto max-w-2xl px-4 py-4 flex items-center gap-3">
          <Image src="/logo/cts-logo-rond-navy.png" alt="CTS Coaching" width={40} height={40} className="w-10 h-10 rounded-full bg-white" />
          <div>
            <div className="text-[0.7rem] font-semibold tracking-cts uppercase text-white/70">CTS Coaching</div>
            <div className="font-bold">Ta fiche course</div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-5 space-y-5">
        <EnTeteCourse surtitre="Ta fiche de course" nom={plan.course.nom} lignes={plan.ta_course.lignes} />
        <Partie titre={profil.titre}>
          {profil.sans_trace ? (
            <p>{profil.sans_trace}</p>
          ) : (
            <>
              {profil.points && <ProfilCourse points={profil.points} />}
              {profil.pentes && <RepartitionPentes pentes={profil.pentes} />}
            </>
          )}
        </Partie>
        {terrain && (
          <Partie titre={terrain.titre}>
            <p>{terrain.texte}</p>
          </Partie>
        )}
        {t && (t.homogene || t.tableau) && (
          <Partie titre={t.titre}>
            {t.homogene ? <p>{t.homogene}</p> : t.tableau && <Tableau lignes={t.tableau} />}
          </Partie>
        )}
        <h2 className="pt-3 text-[1.25rem] font-extrabold text-indigo tracking-tight">{d.titre}</h2>
        <Partie titre={d.physio.titre}>
          <Puces puces={d.physio.puces} />
        </Partie>
        {d.sans_trace && <p className="text-[0.8125rem] text-[#5E5C78] px-1 leading-relaxed">{d.sans_trace}</p>}
        {d.mecanique && (
          <Partie titre={d.mecanique.titre}>
            <Puces puces={d.mecanique.puces} />
          </Partie>
        )}
        {d.secteurs_cles && (
          <Partie titre={d.secteurs_cles.titre}>
            <Puces puces={d.secteurs_cles.puces} />
          </Partie>
        )}

        <h2 className="pt-3 text-[1.25rem] font-extrabold text-indigo tracking-tight">{j.titre}</h2>
        <Partie titre={j.nutrition.titre}>
          <StrategieCourse lignes={j.nutrition.lignes as [string, string][]} href={calculateur}
            fiche={(slug) => `/bibliotheque/${slug}`} ultra={Boolean(j.fiche_ultra)} externe strategie={strategie} />
        </Partie>
        <p className="text-xs text-indigo/50 text-center pb-6">Ce lien est personnel : ne le partage pas.</p>
      </main>
    </div>
  );
}

function FichePreparation({ fiche, calculateur, strategie }: { fiche: FichePrep; calculateur: string; strategie: Strategie | null }) {
  return (
    <div className="min-h-screen bg-sand">
      <header className="bg-indigo text-white">
        <div className="mx-auto max-w-2xl px-4 py-4 flex items-center gap-3">
          <Image src="/logo/cts-logo-rond-navy.png" alt="CTS Coaching" width={40} height={40} className="w-10 h-10 rounded-full bg-white" />
          <div>
            <div className="text-[0.7rem] font-semibold tracking-cts uppercase text-white/70">CTS Coaching · course de préparation</div>
            <div className="font-bold">Ta fiche course</div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-5 space-y-5">
        <CorpsFichePreparation fiche={fiche} calculateur={calculateur} cheminFiche={(slug) => `/bibliotheque/${slug}`} externe
          strategie={strategie} />
        <p className="text-xs text-indigo/50 text-center pb-6">Ce lien est personnel : ne le partage pas.</p>
      </main>
    </div>
  );
}
