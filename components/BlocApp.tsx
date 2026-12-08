import Image from 'next/image';
import Reveal from './Reveal';
import { appOffre, espace } from '@/lib/content';
import { modeAppGratuite } from '@/lib/app/gratuitRegles';

// Le bloc de l'accueil qui présente l'app gratuite, entre « À propos » et l'offre (maquette validée le 09/12/2026, dans la DA du
// site). Seulement quand l'app est ouverte à tous (APP_GRATUITE=ouvert) : sinon il mènerait à un écran de connexion.
export default function BlocApp() {
  if (modeAppGratuite() !== 'ouvert') return null;
  const b = appOffre;
  return (
    <section id="app" className="bg-sand py-24 lg:py-36 overflow-hidden">
      <div className="mx-auto max-w-6xl px-6 lg:px-10 grid lg:grid-cols-[3fr,2fr] gap-16 items-center">
        <div>
          <Reveal>
            <span className="eyebrow text-teal block mb-4">{b.eyebrow}</span>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 className="text-indigo text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.05] mb-6">{b.title}</h2>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="text-indigo/70 text-lg lg:text-xl leading-relaxed mb-10">{b.subtitle}</p>
            <ul className="space-y-6 mb-10">
              {b.points.map((p) => (
                <li key={p.titre} className="border-l-2 border-teal pl-5">
                  <h3 className="text-indigo text-lg font-extrabold mb-1">{p.titre}</h3>
                  <p className="text-indigo/70 leading-relaxed">{p.texte}</p>
                </li>
              ))}
            </ul>
            <a href={espace.href} className="btn btn-primary">{b.cta} →</a>
            <p className="mt-4 text-sm text-indigo/60">{b.note}</p>
          </Reveal>
        </div>

        <Reveal delay={0.2}>
          <div className="mx-auto w-[280px] sm:w-[320px] rounded-[2.75rem] bg-indigo p-3 shadow-2xl">
            <Image src={b.apercu.image} alt={b.apercu.alt} width={b.apercu.largeur} height={b.apercu.hauteur}
              sizes="320px" className="block w-full h-auto rounded-[2.1rem]" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
