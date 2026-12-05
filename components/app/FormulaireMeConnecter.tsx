'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { demanderCodeGratuit, garderApresConnexion } from '@/lib/app/actionsGratuit';
import { effacerBrouillon, effacerDossierBrouillon, lireBrouillon, lireDossierBrouillon } from '@/lib/app/brouillonGratuit';
import { aDesFc, calculer, type Saisie } from '@/lib/app/profilGratuit';
import { clientNavigateur } from '@/lib/app/supabaseNavigateur';
import { CONSENTEMENT_FC } from './ProfilGratuit';
import { BOUTON, BOUTON_SECONDAIRE, CHAMP, Surtitre } from './Ui';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import { Bandeau, Corps, Page, Titre } from './habillage/Bandeau';
import { BlocSauge, TitreSection } from './habillage/Briques';
import { Ic } from './habillage/Pieces';

// « Me connecter » de l'app gratuite (maquette « Garder » validée le 16/11/2026, textes mot pour mot) : l'e-mail, puis le
// code à 6 chiffres ; la création du compte n'est permise que dans ce parcours. Ce que le visiteur avait sous les yeux
// (son brouillon, en mémoire de l'onglet) entre dans son compte dans la même session, puis est effacé du navigateur.
const etiquette = 'block text-xs font-semibold text-indigo mb-1.5';
const coche = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

// suite : où la personne revient une fois connectée (la demande de coaching, qui passe par un compte ; le calendrier).
// calendrier : le visiteur arrivé sur « Courses » (lot 1, maquette du 30/11/2026) ; la phrase de la maquette qui annonçait
// une alerte d'inscription est retirée, les alertes ne sont pas codées.
export default function FormulaireMeConnecter({ suite = null, calendrier = false, planOuvert = false }: { suite?: string | null; calendrier?: boolean; planOuvert?: boolean }) {
  const router = useRouter();
  const [etape, setEtape] = useState<'email' | 'code' | 'fait'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [liste, setListe] = useState(false);
  const [consentFc, setConsentFc] = useState(false);
  const [message, setMessage] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [renvoye, setRenvoye] = useState(false);
  const [brouillon, setBrouillon] = useState<Saisie | null>(null);

  useEffect(() => {
    const b = lireBrouillon();
    if (b && calculer(b, '').ok) setBrouillon(b);
  }, []);
  const avecFc = Boolean(brouillon && aDesFc(brouillon));

  async function envoyerCode(): Promise<boolean> {
    const r = await demanderCodeGratuit(email);
    if (!r.ok) setMessage(r.message);
    return r.ok;
  }

  async function demander(e: React.FormEvent) {
    e.preventDefault();
    setEnCours(true);
    setMessage('');
    const ok = await envoyerCode();
    setEnCours(false);
    if (ok) setEtape('code');
  }

  async function renvoyer() {
    setEnCours(true);
    setMessage('');
    if (await envoyerCode()) setRenvoye(true);
    setEnCours(false);
  }

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setEnCours(true);
    setMessage('');
    const { error } = await clientNavigateur().auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.replace(/\s/g, ''), type: 'email' });
    if (error) {
      setEnCours(false);
      setMessage('Ce code ne fonctionne pas : vérifie-le, ou demande-en un nouveau.');
      return;
    }
    // Connecté : ce qu'il avait sous les yeux entre dans son compte, puis le navigateur l'oublie.
    const r = await garderApresConnexion({ saisie: brouillon, liste, consentementFc: consentFc, dossier: lireDossierBrouillon() });
    effacerBrouillon();
    effacerDossierBrouillon();
    setEnCours(false);
    if (!r.gratuit) {
      // Un compte qui n'est pas gratuit (un acheteur, un coaché) : son app de toujours.
      router.replace('/app');
      router.refresh();
      return;
    }
    if (!r.ok) setMessage(r.message);
    // Un chargement complet : l'app relit la session toute fraîche, et la personne revient où elle allait.
    if (r.ok && suite) {
      window.location.assign(suite);
      return;
    }
    setEtape('fait');
  }

  // La page « Me connecter » : le même bandeau que partout. La carte du calendrier, elle, vit dans la page « Courses ».
  const entete = (titre: string, texte: React.ReactNode, surtitre?: string) => (
    <Bandeau sousCarte droite={<Link href="/app" className={clsx(s.lienClair, s.press)}>Fermer</Link>}>
      <Titre surtitre={surtitre} titre={titre}>{texte}</Titre>
    </Bandeau>
  );

  if (etape === 'fait') {
    return (
      <Page className={s.etroite}>
        {entete('C’est gardé.', <p>Ton profil et tes courses te suivent, sur ton téléphone comme sur ton ordinateur. Le même e-mail te reconnecte, à chaque fois.</p>)}
        <Corps monte>
      <section className={s.carte}>
          <span className="w-12 h-12 rounded-full bg-sauge text-teal flex items-center justify-center" aria-hidden>
            <svg viewBox="0 0 24 24" className="w-6 h-6"><path d="M5 12.5 10 17 19 7" {...coche} /></svg>
          </span>
          {message && <p role="alert" className="text-sm text-danger">{message}</p>}
        <div className="flex flex-col gap-2.5">
          {/* Un chargement complet : l'app relit la session toute fraîche. */}
          <a href="/app/profil" className={BOUTON}>Retour à mon profil</a>
          <a href="/app/courses" className={BOUTON_SECONDAIRE}>Mes courses</a>
        </div>
        {planOuvert && <p className="text-t-detail text-gris leading-relaxed">Si tu achètes un plan plus tard, c’est ce compte qui le reçoit : rien à recréer.</p>}
      </section>
        </Corps>
      </Page>
    );
  }

  if (etape === 'code') {
    return (
      <Page className={s.etroite}>
        {entete('Le code reçu', <p>Un code à 6 chiffres vient de partir à l’adresse que tu as donnée. Il vaut quelques minutes.</p>, 'Étape 2 sur 2')}
        <Corps monte>
      <form onSubmit={valider} className={s.carte}>
          <label className="block">
            <span className={etiquette}>Code à 6 chiffres</span>
            <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required placeholder="000000"
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className={`${CHAMP} !min-h-12 !text-base text-center text-2xl tracking-[0.5em] font-bold`} />
          </label>
          {message && <p role="alert" className="text-sm text-danger">{message}</p>}
          <button type="submit" disabled={enCours} className={`${BOUTON} w-full`}>Valider mon code</button>
          <button type="button" onClick={renvoyer} disabled={enCours || renvoye} className={clsx(s.lienDiscret, "w-full min-h-11 disabled:opacity-60")}>
            {renvoye ? 'Code renvoyé : regarde aussi dans tes indésirables' : 'Renvoyer le code'}
          </button>
          <button type="button" onClick={() => { setEtape('email'); setCode(''); setMessage(''); setRenvoye(false); }}
            className={clsx(s.lienDiscret, "w-full")}>Changer d’e-mail</button>
          <p className="text-xs text-gris leading-relaxed">Pas de code ? Pense à tes indésirables.</p>
      </form>
        </Corps>
      </Page>
    );
  }

  if (calendrier) {
    return (
      <form onSubmit={demander} className="relative space-y-3 bg-white rounded-carte border border-sand-dark p-4 shadow-couleur">
        <Surtitre as="div">Compte gratuit</Surtitre>
        <h2 className="text-t-bande font-extrabold text-indigo tracking-tight leading-tight">Ton calendrier se garde avec un compte</h2>
        <p className="text-sm text-indigo leading-relaxed">Ton e-mail suffit, sans mot de passe.</p>
        <label className="block">
          <span className={etiquette}>Ton e-mail</span>
          <input type="email" required autoComplete="email" placeholder="prenom@exemple.fr" value={email} onChange={(e) => setEmail(e.target.value)}
            className={`${CHAMP} !min-h-12 !text-base`} />
        </label>
        {avecFc && (
          <label className="flex gap-2.5 items-start text-sm text-gris cursor-pointer">
            <input type="checkbox" className="mt-1 w-4 h-4 accent-teal" checked={consentFc} onChange={(e) => setConsentFc(e.target.checked)} />
            <span>{CONSENTEMENT_FC} <span className="block text-xs text-gris">Sans cet accord, ta FC n’est pas gardée : le reste l’est.</span></span>
          </label>
        )}
        {message && <p role="alert" className="text-sm text-danger">{message}</p>}
        <button type="submit" disabled={enCours} className={`${BOUTON} w-full`}>Créer mon compte gratuit</button>
        <p className="text-xs text-gris leading-relaxed">Aucun e-mail commercial sans ton accord.</p>
      </form>
    );
  }

  return (
    <Page className={s.etroite}>
      {entete('Ton compte, sans mot de passe',
        <p>Ton e-mail suffit : un code à 6 chiffres, et tu retrouves ton profil et tes courses sur ton téléphone comme sur ton ordinateur.</p>, 'Me connecter')}
      <Corps monte>
    {/* Le corps des pages (trame, §5) : une seule carte pour ce qui se fait, les deux accords en blocs sauge, le bouton vert au bout ;
        ce qui est gardé, dans sa section, en trois blocs sauge. */}
    <form onSubmit={demander} className={s.carte}>
        {suite && <p className="text-t-texte font-semibold text-indigo leading-relaxed">{suite.startsWith('/app/courses')
          ? 'Ton calendrier et tes fiches se gardent dans ton compte gratuit : ton e-mail suffit, sans mot de passe. Ta première course t’attend juste après.'
          : 'Pour demander le coaching, ton adresse e-mail doit être vérifiée : c’est le rôle du code. Ta demande t’attend juste après.'}</p>}
        <label className={s.champ}>
          Ton e-mail
          <input type="email" required autoComplete="email" placeholder="toi@exemple.fr" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <BlocSauge>
          <label className="flex gap-2.5 items-start text-t-texte text-gris cursor-pointer">
            <input type="checkbox" className="mt-1 w-4 h-4 accent-vert shrink-0" checked={liste} onChange={(e) => setListe(e.target.checked)} />
            <span><strong className="text-indigo">Je veux aussi les e-mails de CTS</strong> : la méthode, les nouvelles fiches, les ouvertures de places.</span>
          </label>
          <p className="text-t-note text-gris leading-relaxed">À part, et facultatif : le code marche sans. Tu te désinscris en un clic.</p>
        </BlocSauge>
        {avecFc && (
          <BlocSauge>
            <label className="flex gap-2.5 items-start text-t-texte text-gris cursor-pointer">
              <input type="checkbox" className="mt-1 w-4 h-4 accent-vert shrink-0" checked={consentFc} onChange={(e) => setConsentFc(e.target.checked)} />
              <span>{CONSENTEMENT_FC}</span>
            </label>
            <p className="text-t-note text-gris leading-relaxed">Sans cet accord, ta FC n’est pas gardée : le reste l’est.</p>
          </BlocSauge>
        )}
        {message && <p role="alert" className="text-t-texte text-danger">{message}</p>}
        <button type="submit" disabled={enCours} className={clsx(s.btn, s.press)}>Recevoir mon code</button>
        <p className="text-t-note text-gris leading-relaxed">Ton e-mail sert au code, et à rien d’autre. Tu peux tout effacer quand tu veux.</p>
    </form>
    <div className={s.groupe}>
      <TitreSection titre="Ce qui est gardé" />
      <section className={s.carte}>
        <ul className={s.resumeBlocs}>
          {['Tes tests et tes zones', 'Tes courses et leur fiche', 'Ta stratégie de nutrition'].map((t) => (
            <li key={t} className={clsx(s.blocSauge, 'flex items-center gap-2 text-t-texte font-semibold text-indigo')}>
              <span className="text-vert flex"><Ic p="coche" /></span>{t}
            </li>
          ))}
        </ul>
      </section>
    </div>
      </Corps>
    </Page>
  );
}
