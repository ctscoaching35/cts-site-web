import type { Metadata } from 'next';
import { Liste, PageLegale, Section } from '@/components/PageLegale';
import { modeAppGratuite } from '@/lib/app/gratuitRegles';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { motsDuQuestionnaire } from '@/lib/app/motsDuQuestionnaire';
import { plansVisibles, vendeur, VERSION_CONFIDENTIALITE } from '@/lib/legal';

// TEXTE CORRIGÉ LE 05/11/2026 d'après les audits A et B de la Préparation CTS (S3, « A » : corrigé sans juriste, relu par
// Romain) : J5 (la base légale de la section Nolio, l'effort ressenti et le Hooper comme données liées à la santé sous
// accord, la semaine décidée par des règles et la revue par un coach, le coach qui voit l'équipe, les badges et
// l'historique Nolio lus), S1 et S9 (plus de question d'arrêt), E1 (l'adresse Nolio gardée jusqu'à l'adhésion), J1 (la
// confirmation de commande), et les mineurs (les transferts hors de l'Union, les cookies de 13 mois). La date de version
// passe au jour de la mise en ligne.
// La politique de confidentialité (RGPD ; CTS_LANCEMENT_CADRAGE.md dans le dépôt du moteur, L5 ; écrite le 15/10/2026
// d'après l'inventaire de ce que le site, l'app et l'API gardent réellement, après la correction des écarts E1 à E7 ;
// relue par le coach). Elle ne dit que ce que le code fait : un changement de ce que l'app garde la change aussi. Ce
// qu'elle dit des plans (construction, achat, app) n'apparaît que derrière la porte des plans, jusqu'au lancement
// (décision coach du 15/10/2026 ; lib/legal.ts, plansVisibles) ; ailleurs, le site, le contact et le coaching.
export const metadata: Metadata = {
  title: 'Politique de confidentialité — CTS Coaching',
  description: 'Les données que CTS Coaching garde, pourquoi, combien de temps, et tes droits.',
};

// Lit la porte des plans (cookie, session) : calculée à chaque visite.
export const dynamic = 'force-dynamic';

export default async function Confidentialite() {
  const plans = await plansVisibles();
  // Ce que la semaine suivante lit chaque dimanche : le questionnaire du samedi sous la 8.x, « Ton point du dimanche » sous le moteur 9.0.
  const v9 = await moteurEstV9().catch(() => false);
  // L'app gratuite (lot A2) : ce qu'elle garde ne se dit que lorsqu'elle est ouverte (comme les plans, derrière leur porte).
  const gratuit = modeAppGratuite() !== 'coupe';
  // Les sections numérotées dans l'ordre où elles s'affichent.
  let n = 0;
  const no = (titre: string) => `${++n}. ${titre}`;
  return (
    <PageLegale titre="Politique de confidentialité" version={VERSION_CONFIDENTIALITE} plans={plans}>
      <Section titre="En bref">
        <Liste>
          <li>Nous ne gardons que ce qui sert à tes séances ou à ton suivi, et chaque donnée a une durée.</li>
          <li>Nous ne vendons rien, ne faisons pas de publicité et ne posons aucun traceur publicitaire.</li>
          <li>Aucune de tes données n’est analysée par une intelligence artificielle, ni utilisée pour en entraîner une.</li>
          <li>Tes données de compte sont hébergées dans l’Union européenne.</li>
        </Liste>
      </Section>

      <Section titre={no('Qui est responsable')}>
        <p>
          {vendeur.nom}, {vendeur.forme}, {vendeur.nomCommercial}, {vendeur.adresse}. Pour toute question sur tes
          données : <a href={`mailto:${vendeur.email}`}>{vendeur.email}</a> ou {vendeur.telephone}.
        </p>
      </Section>

      <Section titre={no('Quand tu visites le site')}>
        <Liste>
          <li>
            <strong>Mesure d’audience.</strong> Nous comptons les pages vues avec Vercel Web Analytics, sans cookie et
            sans identifier les visiteurs (intérêt légitime : savoir quelles pages sont lues).
          </li>
          {plans && (
            <li>
              <strong>Parcours d’achat.</strong> Nous comptons chaque jour combien de questionnaires sont commencés, de
              récapitulatifs atteints et de paiements lancés : des nombres, sans cookie ni identifiant.
            </li>
          )}
          <li>
            <strong>Fiches et calculateurs.</strong> Ce que tu saisis dans les calculateurs (fréquence cardiaque, allures,
            poids) reste dans ton navigateur : rien n’est envoyé ni enregistré. Une exception, à ta demande : dans l’app,
            « Garder ma stratégie » range ta stratégie de course avec ta course (tes réponses au calculateur de nutrition,
            ton poids compris, et ses quatre repères), pour l’afficher dans ta fiche de course. Tu l’effaces quand tu veux
            (« Effacer ma stratégie ») ; elle part avec ta course ou ton compte.
          </li>
          <li>
            <strong>Formulaire de contact.</strong> Ton prénom, ton e-mail, ta ville, ton objectif et ton message nous
            parviennent par Formspree dans notre messagerie (Gmail), pour te répondre. Nous les gardons 3 ans après notre
            dernier échange.
          </li>
        </Liste>
      </Section>

      {gratuit && (
        <Section titre={no('Dans l’app gratuite : ton compte, la liste e-mail, ta demande de coaching')}>
          {/* Validé par le coach le 16/11/2026 (lot A2) ; la date de version change à l'ouverture de l'app gratuite. */}
          <Liste>
            <li>
              <strong>Ton compte gratuit.</strong> Tu le crées avec ton e-mail et un code à 6 chiffres, sans mot de passe. Il garde
              ton e-mail, ton expérience en trail, tes tests (vitesse critique, test de la parole, FC au seuil 2) et tes courses.
              Ta FC est une donnée de santé : elle n’est gardée qu’avec ton accord (la case du profil), daté ; sans accord, elle
              n’est pas enregistrée. Tu effaces tout quand tu veux (Compte, puis « Supprimer mon compte »). Sans activité pendant
              3 ans, il est supprimé, après un e-mail d’avertissement 30 jours avant. Sans compte, rien n’est gardé : ton résultat
              reste dans ton navigateur le temps de ta visite.
            </li>
            <li>
              <strong>La liste e-mail.</strong> Si tu coches « Je veux aussi les e-mails de City to Summit » (case non cochée par
              défaut, facultative), ton e-mail rejoint notre liste chez Brevo (France), avec ton expérience, ton style de coureur et
              ta prochaine course (son type et sa date), pour t’envoyer ce qui te concerne. Nous gardons la date de ton accord. Tu te
              désinscris en un clic au bas de chaque e-mail, ou dans Compte ; supprimer ton compte supprime aussi ton contact chez
              Brevo (ton consentement).
            </li>
            <li>
              <strong>Ta demande de coaching.</strong> Elle va à l’un de nous, qui t’appelle. Elle garde tes réponses, ton téléphone, les moments
              où t’appeler, et, joints par l’app, ton profil et tes courses. Les informations de santé sont facultatives, derrière
              une case à part, non cochée : sans elle, rien n’est envoyé ni gardé. Une demande sans suite est effacée 3 mois après
              ton envoi, avec ta santé ; tu peux l’effacer toi-même à tout moment (Compte, « Effacer ma demande »), et elle l’est tout de suite
              si nous la classons sans suite. Si tu deviens coaché, ta demande reste lisible sur ta fiche, et tes données suivent les
              règles de la section « Si tu es coaché par CTS sur Nolio » (le contrat, et ton consentement pour la santé).
            </li>
          </Liste>
        </Section>
      )}

      {plans && (
        <>
        <Section titre={no('Quand tu construis ton plan')}>
          <Liste>
            <li>
              <strong>Tes réponses en cours.</strong> Tant que tu n’as pas payé, tes réponses au questionnaire restent dans
              ton navigateur, pour que tu puisses reprendre plus tard ; elles sont effacées à ton retour sur le site après le
              paiement. Tu peux aussi les effacer en supprimant les données du site dans ton navigateur.
            </li>
            <li>
              <strong>Les questions sur une blessure et sur ton cœur</strong> ne quittent jamais ton appareil : elles servent
              seulement à t’afficher un conseil.
            </li>
            <li>
              <strong>Le rappel.</strong> Si tu coches « Envoie-moi un rappel », nous gardons ton e-mail et la date de ton
              accord, pour un seul e-mail le lendemain. Ils sont effacés à ton achat, si tu décoches la case, et au plus
              tard 30 jours après (ton consentement).
            </li>
            <li>
              <strong>Quand tu passes au paiement.</strong> Ton nom, ton e-mail, ta course, ton niveau, ton volume et ta plus longue sortie
              actuels, ton terrain, tes jours disponibles et ta trace GPX partent vers notre service, qui construit ton plan. Ce
              dossier est effacé 30 jours après, que tu aies payé ou non (le contrat).
            </li>
          </Liste>
        </Section>

        <Section titre={no('Ton achat et ton compte')}>
          <Liste>
            <li>
              <strong>Ton compte</strong> : ton e-mail, ton nom, ton plan (ses données), les réponses qui ont
              servi à le construire, la trace GPX de ta course ou de tes courses de préparation si tu en ajoutes une dans
              l’app, les dates de création et de connexion. Nous le gardons tant qu’il existe : tu peux le
              supprimer à tout moment dans l’app (Compte, puis « Supprimer mon compte ») ; s’il reste 3 ans sans activité,
              il est supprimé, après un e-mail d’avertissement 30 jours avant (le contrat).
            </li>
            <li>
              <strong>Ton achat</strong> : la date, le montant payé et la référence du paiement, gardés 10 ans pour notre
              comptabilité (obligation légale). Si tu supprimes ton compte, l’achat reste, sans lien avec lui.
            </li>
            <li>
              <strong>Le paiement</strong> se fait chez Stripe, qui reçoit ta carte, ton e-mail et le montant, et garde avec
              le paiement la date à laquelle tu as accepté les conditions de vente et demandé que ton accès commence dès ton
              paiement.
              Nous ne voyons jamais tes numéros de carte.
            </li>
            <li>
              <strong>Les e-mails</strong> (la confirmation de ta commande et la bienvenue, codes de connexion, rappel si tu l’as
              demandé, relance de ton invitation Nolio ou de ta confirmation, avertissement avant suppression) partent par
              Brevo.
            </li>
          </Liste>
        </Section>

        {/* Le texte de CTS_TEXTES_A_VALIDER.md (§B2), mis à jour le 04/11/2026 : l'adresse donnée à Nolio (B-PL-68), la
            sortie après la récupération (PL5), l'accord de lecture juste (PL7). Validé par le coach le 04/11/2026 au soir,
            avec l'invitation le lundi de la semaine qui précède le départ (lib/app/invitation.ts), la confirmation de
            charge avant un départ éloigné, et trois corrections : Nolio est la plateforme que nous utilisons, pas la
            nôtre ; seule l'adresse Nolio donnée en plus est effacée après l'invitation (nolio_email remis à null,
            inviterAcheteur), celle de l'achat est celle du compte ; les commentaires dans Nolio « ne sont pas suivis ». */}
        <Section titre={no('Tes séances dans Nolio')}>
          <p>
            Ta préparation vit dans Nolio, la plateforme d’entraînement que nous utilisons (une société française). Le lundi
            de la semaine qui précède ton départ (ou dès ton achat, si ta préparation commence dans les 7 jours), nous
            transmettons à Nolio l’adresse e-mail de ton achat, ou celle de ton compte Nolio si tu nous en as donné une
            autre, pour t’inviter dans l’équipe CTS ou te créer un compte. Cette autre adresse, nous la gardons jusqu’à ce
            que tu aies rejoint l’équipe, pour suivre ton invitation, puis nous l’effaçons de notre côté ; celle de ton achat reste
            celle de ton compte CTS. Tu restes dans l’équipe jusqu’à la fin de ta récupération après ta course ; ton compte
            Nolio et tes séances restent à toi, sous la politique de confidentialité de Nolio.
          </p>
          <Liste>
            <li>
              <strong>Si ton achat date de plus de 3 semaines</strong> au moment de ton invitation, ton app CTS te demande
              si ce que tu cours a changé (ton volume par semaine, ta plus longue sortie) : ta réponse rejoint celles de ton
              achat, et ta première semaine est construite dessus (le contrat).
            </li>
            <li>
              <strong>Chaque dimanche</strong>, ta semaine suivante est construite d’après {motsDuQuestionnaire('confidentialite', v9)},
              et tes séances faites ou manquées et leur durée,
              que nous consultons dans Nolio (le contrat : c’est le service que tu as acheté).
            </li>
            {/* Décision 209 du coach (24/11/2026), sous le moteur 9.0 : la cause d'un arrêt est une donnée de santé, lue avec l'accord de lecture seulement. Ses mots, tels quels. */}
            {v9 && (
              <li>
                Ton point du dimanche te demande si tu t’es arrêté, combien de temps et pourquoi. La cause est une donnée de santé : nous ne la lisons qu’avec ton accord de lecture, seulement pour adapter ta reprise.
                {/* Décision 276 (27/11/2026) : le feu vert et la douleur d'une reprise ; phrase validée par le coach, telle quelle. */}
                {' '}Après un arrêt pour blessure, ton point du dimanche te demande aussi si tu peux reprendre et, pendant la reprise, si tu as eu mal : ce sont des données de santé, posées et lues seulement avec ton accord de lecture, pour régler ta reprise.
              </li>
            )}
            <li>
              <strong>Avec ton accord de lecture</strong> (une case facultative, recommandée), nous consultons aussi ton effort
              ressenti (RPE), ton ressenti,{v9 ? ' ta réponse à « Séance tenue ? » après chaque séance,' : ''} ton Hooper (fatigue, sommeil, stress, courbatures) et la trace de tes séances
              test (distance, fréquence cardiaque), pour ajuster ta semaine à ta fatigue et en tirer tes repères. Ce sont des
              données liées à ta santé : nous ne les consultons qu’avec cet accord exprès (ton consentement explicite), que tu
              retires quand tu veux.
            </li>
            <li>
              <strong>Tes badges</strong>, avec ce même accord : nous consultons toutes tes séances de course et de trail
              réalisées dans Nolio, depuis le début de ton historique (date, distance, durée, dénivelé), et ne gardons que
              tes badges débloqués, avec leur date, et tes totaux de kilomètres et de dénivelé par mois.
            </li>
            <li>
              <strong>Nous gardons</strong>, pour chaque semaine préparée, ce qui a été prévu et un résumé chiffré (charge
              faite, séances faites, plus longue sortie, Hooper), pour ta jauge et tes graphiques.
            </li>
          </Liste>
          <p>
            <strong>Une semaine décidée par des règles.</strong> Ta semaine suivante est préparée par les règles de la méthode CTS.
            Tu peux demander qu’un coach la revoie, donner ton point de vue et contester une décision : écris-nous à{' '}
            <a href={`mailto:${vendeur.email}`}>{vendeur.email}</a>.
          </p>
          <p>
            Dans Nolio, Juliette et Romain, les coachs de l’équipe CTS, voient tes séances et ce que tu en remplis, comme pour
            tout athlète de l’équipe ; ils ne suivent pas ta préparation au jour le jour. Retirer ton accord, dans ton
            Compte, arrête la lecture de ces données et efface ces chiffres et tes badges. Tes commentaires dans Nolio ne
            sont pas suivis : pour une question, écris-nous.
          </p>
        </Section>

        <Section titre={no('Dans l’app : tes zones')}>
          <p>
            Ces données touchent à ta condition physique : nous ne les gardons qu’avec ton accord exprès, donné par une case
            à cocher la première fois (ton consentement explicite).
          </p>
          <Liste>
            <li>
              <strong>Tes zones</strong> : ta fréquence cardiaque aux seuils, ta vitesse critique, tes allures. Elles servent
              seulement à établir tes zones et tes repères, et à régler tes séances. Tu les effaces quand tu veux (« Effacer mes valeurs »).
            </li>
          </Liste>
          <p>
            Elles ne sont montrées à personne d’autre que toi et partent avec ton compte. Nous ne gardons pas ta réponse sur
            une blessure.
          </p>
        </Section>
        </>
      )}

      <Section titre={no('Si tu es coaché par CTS sur Nolio')}>
        {/* Décision 246 du coach (25/11/2026) : l'e-mail peut être gardé dès la création de la fiche, avant l'accord (« Nouveau coaché », colonne email_app). */}
        <p>
          Quand nous créons ta fiche, nous pouvons y garder ton adresse e-mail, pour t’inviter plus tard dans l’app : rien
          ne t’est envoyé avant cette invitation. Elle est effacée avec ta fiche.
        </p>
        <p>Avec ton accord, donné par écrit dans la messagerie Nolio et que tu peux retirer à tout moment :</p>
        <Liste>
          <li>
            l’espace coach garde ton profil de coureur (tes réponses au questionnaire), tes repères
            d’entraînement (fréquence cardiaque aux seuils, vitesse critique, allures) avec la date et l’origine de chaque
            test, tes objectifs, tes courses de préparation et leur fiche de course, et ta préparation, pour préparer tes
            séances dans ton calendrier Nolio ;
          </li>
          <li>
            notre suivi consulte dans Nolio tes séances prévues et réalisées, avec ton effort ressenti, tes sensations,{v9 ? ' ta réponse à « Séance tenue ? » après chaque séance,' : ''}{' '}
            tes commentaires et ton questionnaire Hooper ; chaque soir, nous en gardons seulement des signaux pour ton suivi
            (une séance manquée, un effort plus dur que prévu et le genre de la séance concernée, par exemple « Seuil 2 », de
            mauvaises sensations ou une fatigue qui monte, un commentaire à lire, le jour de ta dernière activité), jamais le
            contenu d’une séance ni le texte d’un commentaire, remplacés le soir suivant ;
          </li>
          <li>ton espace CTS t’affiche ta semaine telle qu’elle est dans Nolio, relevée au moment où tu l’ouvres, sans en garder de copie ;</li>
          <li>
            pour tes badges, nous consultons toutes tes séances de course et de trail réalisées dans Nolio (date, distance, durée,
            dénivelé) et ne gardons que tes badges débloqués, avec leur date, et tes totaux de kilomètres et de dénivelé par
            mois ;
          </li>
          <li>
            {v9 ? 'chaque dimanche, ' : 'chaque dimanche, sauf séances préparées à la main, '}tes séances de la semaine suivante sont préparées d’après ta
            semaine écoulée, avec les mêmes lectures. Nous la suivons et la corrigeons dans Nolio.{v9 ? ' Si tes séances sont préparées à la main, « Ton point du dimanche » t’est posé aussi ; nous lisons tes réponses dans Nolio sans les garder.' : ''} Nous gardons un résumé chiffré de chaque semaine (charge, séances
            faites, plus longue sortie, dénivelé, Hooper), celles que nous écrivons à la main comprises, relevées chaque nuit
            dans Nolio, pour ajuster tes séances et afficher tes graphiques dans ton espace CTS ;
          </li>
          <li>
            si nous t’ouvrons un espace dans l’app, nous gardons ton adresse e-mail, pour ta connexion par un code
            envoyé par e-mail ; un objectif que tu y demandes (ton questionnaire, et la trace GPX si tu en joins une)
            arrive dans notre espace coach ;
          </li>
          <li>nous gardons ton nom, ton identifiant Nolio et la date de ton accord.</li>
        </Liste>
        <p>
          Retirer ton accord efface tes repères, ces résumés, ces signaux et tes badges, et arrête la lecture. Personne d’autre que nous et toi
          ne voit ces données.
          Les séances placées dans ton calendrier restent dans Nolio, qui applique sa propre politique de
          confidentialité. Ta fiche de course est une page à lien privé, que seuls ceux qui ont le lien peuvent ouvrir.
        </p>
      </Section>

      <Section titre={no('Qui y a accès')}>
        <p>
          Juliette et Romain, et nos prestataires techniques, chacun pour ce qui le concerne et seulement pour nous rendre
          ce service :
        </p>
        <Liste>
          <li>Vercel : hébergement du site et de l’app (États-Unis) ;</li>
          <li>Supabase : comptes et fichiers (serveurs en Irlande) ;</li>
          <li>Render : le service qui construit les séances (serveurs en Allemagne) ;</li>
          {plans && <li>Stripe : le paiement (Irlande) ;</li>}
          <li>Brevo : l’envoi des e-mails (France) ;</li>
          <li>Formspree : le formulaire de contact (États-Unis) ;</li>
          <li>Google : notre messagerie Gmail (États-Unis) ;</li>
          <li>Nolio : la plateforme d’entraînement où arrivent tes séances (France).</li>
        </Liste>
        {/* A-42 (audits du 05/11/2026) : les transferts hors de l'Union, prestataire par prestataire ; ce que chacun
            applique (cadre UE–États-Unis ou clauses types) est à vérifier par Romain dans leurs accords de traitement. */}
        <p>
          Des données peuvent être consultées depuis les États-Unis par Vercel, Supabase, Render, Formspree et Google, des
          sociétés américaines{plans ? ', et par la maison mère américaine de Stripe' : ''}. Pour chacun, ce transfert est
          encadré par le cadre de protection des données entre l’Union européenne et les États-Unis (Data Privacy
          Framework) quand il y adhère, sinon par les clauses contractuelles types de la Commission européenne, prévues
          dans son accord de traitement des données. Nous ne vendons ni ne louons aucune donnée.
        </p>
      </Section>

      <Section titre={no('Cookies et stockage dans ton navigateur')}>
        {plans ? (
          <>
            <p>
              Seulement ce qui fait fonctionner le site et l’app, sans traceur publicitaire ni mesure qui te suive : c’est
              pourquoi aucun bandeau ne te demande ton accord.
            </p>
            <Liste>
              <li>la session de connexion à l’app (Supabase) ;</li>
              <li>« cts_invitation » : ton lien d’invitation, quand la vente se fait sur invitation (90 jours) ;</li>
              <li>« cts_plan » : le plan affiché quand tu en as plusieurs (13 mois) ;</li>
              <li>« cts_bienvenue » : l’écran de bienvenue déjà vu (13 mois) ;</li>
              <li>« cts_demarrage_plans » : les plans où la liste « Pour bien démarrer » est masquée (13 mois) ;</li>
              <li>tes réponses en cours au questionnaire, jusqu’au paiement (stockage local) ;</li>
              <li>« cts-mesure-… » : l’étape du questionnaire déjà comptée, sans identifiant, le temps de l’onglet (stockage de session) ;</li>
              <li>les pages de l’app gardées pour s’ouvrir sans connexion, effacées à la déconnexion.</li>
            </Liste>
          </>
        ) : (
          <p>
            Le site ne pose ni cookie ni traceur publicitaire : c’est pourquoi aucun bandeau ne te demande ton accord.
          </p>
        )}
      </Section>

      <Section titre={no('Tes droits')}>
        <p>
          Tu peux demander à accéder à tes données, les corriger, les effacer, en limiter l’usage, t’y opposer, les
          recevoir dans un format lisible pour les emporter ailleurs, retirer à tout moment un consentement donné, et
          dire ce qu’elles deviennent après ton décès. Écris-nous à <a href={`mailto:${vendeur.email}`}>{vendeur.email}</a>{' '}
          ou au {vendeur.adresse} : nous répondons sous un mois.
          {plans && ' Beaucoup se font directement dans l’app : effacer tes zones, retirer ton accord de lecture ou supprimer ton compte.'}
        </p>
        <p>
          Si tu penses que tes droits ne sont pas respectés, tu peux saisir la CNIL, 3 place de Fontenoy, TSA 80715, 75334
          Paris Cedex 07,{' '}
          <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">
            www.cnil.fr
          </a>
          .
        </p>
      </Section>

      <Section titre={no('Sécurité')}>
        <p>
          Les échanges avec le site et l’app sont chiffrés.
          {plans && ' La connexion se fait par un code à 6 chiffres envoyé par e-mail, sans mot de passe à retenir ni à voler.'}{' '}
          L’accès aux outils d’administration est réservé à CTS Coaching.
        </p>
      </Section>

      <Section titre={no('Changements')}>
        <p>
          Cette politique suit ce que le site et l’app font réellement : quand ils changent, elle change aussi, et la date
          de version en tête de page avec elle. Pour un changement important, nous te prévenons par e-mail.
        </p>
      </Section>
    </PageLegale>
  );
}
