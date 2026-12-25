/**
 * Ce que lit l'acheteur au retour du paiement, avant d'ouvrir son app : le merci, l'e-mail et l'invitation Nolio. Des
 * phrases courtes, sans invitation à échanger sur le plan. nolio : ses séances iront dans Nolio (l'invitation à attendre).
 */
export const TITRE_MERCI = 'Merci pour ton achat';
export const SOUS_MERCI = 'Ta préparation est rangée dans ton compte.';

export function lignesMerci(nolio: boolean): string[] {
  return [
    'Un e-mail de confirmation part à l’adresse de ton achat. Pense à regarder dans tes indésirables.',
    ...(nolio ? [
      'Tes séances arriveront dans ton calendrier Nolio, une application d’entraînement.',
      'Nolio t’envoie une invitation par e-mail : accepte-la. Sans compte Nolio, tu reçois les identifiants de celui qu’il te crée.',
      'L’invitation part la semaine avant le début de ton plan, ou tout de suite s’il commence bientôt. Déjà dans l’équipe CTS ? Tu n’as rien à faire.',
    ] : []),
  ];
}

export const boutonMerci = (destination: string) => (destination.startsWith('/app/connexion') ? 'Me connecter' : 'Ouvrir mon app');
