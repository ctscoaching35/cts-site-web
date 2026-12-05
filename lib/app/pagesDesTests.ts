// Une page par test de l'app gratuite (retouche du coach du 05/12/2026 : « ne pas laisser de place au doute »).
// Le contenu se tire SEULEMENT des fiches validées de la bibliothèque, reformulées au plus court, sans rien ajouter :
// public/bibliotheque/vitesse-critique.html (le test, et sa partie 5 pour la FC au seuil 2), test-parole.html et
// frequence-cardiaque.html. Une rubrique que les fiches ne donnent pas n'est pas écrite (rien sur l'endroit où lire la
// distance ou la FC dans la montre ou dans Nolio ; rien sur quand refaire la mesure de la FC au seuil 2).

export type SlugTest = 'vitesse-critique' | 'parole' | 'fc-seuil-2';
export type Etape = { quoi: string; consigne: string };
export type Rubrique = { titre: string; points: string[] };
export type PageTest = {
  slug: SlugTest; no: string; titre: string; accroche: string;
  // La fiche complète de la bibliothèque (/app/bibliotheque/<fiche>).
  fiche: string;
  avant: Rubrique[]; echauffement: string; protocole: Etape[]; exemple: string; apres: Rubrique[];
};

export const PAGES_DES_TESTS: PageTest[] = [
  {
    slug: 'vitesse-critique', no: '01', titre: 'La vitesse critique', fiche: 'vitesse-critique',
    accroche: 'Deux efforts à fond le même jour, 3 minutes puis 12 minutes, sur le plat. Leurs deux distances donnent ta vitesse critique.',
    avant: [
      { titre: 'À quoi il sert', points: [
        'Ta vitesse critique est la vitesse la plus élevée que tu peux soutenir longtemps sans que la fatigue s’emballe. C’est ton seuil 2 exprimé en allure, sur le plat.',
        'Le test la situe sans laboratoire. Il construit tes allures sur le plat, règle tes séances de seuil 2 et de VO2max, et ouvre la mesure de ta FC au seuil 2, ton repère en côte (test 03).',
        'C’est un outil de calibration, pas une compétition : la qualité du test fait la précision de tes allures.',
      ] },
      { titre: 'Le matériel et le terrain', points: [
        'Un terrain plat, stable et mesurable : piste, route ou chemin régulier, avec une montre GPS.',
        'Une météo neutre : ni chaleur, ni vent fort.',
        'Un jour où tu es reposé, dans une semaine plus légère, jamais dans les deux dernières semaines avant une course.',
        'Sans douleur ni blessure en cours. Si tu reprends après un arrêt, attends d’avoir retrouvé tes sensations.',
      ] },
    ],
    echauffement: '15 à 20 minutes de footing facile, puis quelques accélérations progressives.',
    protocole: [
      { quoi: 'Effort 1 · 3 min', consigne: 'À fond et régulier, du début à la fin. Note la distance.' },
      { quoi: 'Récupération · 30 min', consigne: 'Marche et footing très lent.' },
      { quoi: 'Effort 2 · 12 min', consigne: 'La vitesse la plus élevée que tu peux tenir jusqu’au bout. Ne pars pas trop vite. Note la distance.' },
      { quoi: 'Retour au calme · 10 min', consigne: 'Très facile.' },
    ],
    exemple: '800 m en 3 minutes, puis 2 600 m en 12 minutes : 1 800 m de plus en 9 minutes, soit une vitesse critique de 12 km/h, ou 5 min par km.',
    apres: [
      { titre: 'Ce que tu relèves', points: [
        'La durée et la distance de chacun des deux efforts.',
        'Sur piste, tu peux aussi courir deux distances fixes, 1 200 m puis 3 600 m, avec la même récupération : tu relèves alors tes deux chronos.',
        'D’autres durées marchent : chaque effort de 2 à 15 minutes, le plus long au moins 5 minutes de plus que le plus court.',
      ] },
      { titre: 'Les erreurs à éviter', points: [
        'Partir trop vite sur les 12 minutes : c’est ce qui fausse le plus l’estimation.',
        'En faire une compétition : le but est deux efforts à fond et réguliers.',
        'Continuer malgré une douleur, un malaise ou un essoufflement anormal : arrête-toi.',
        'Reporter ces allures en dénivelé ou sur sentier technique : elles valent pour le plat.',
      ] },
      { titre: 'Quand le refaire', points: [
        'À la préparation suivante, soit tous les 3 à 6 mois, ou après un long arrêt.',
      ] },
    ],
  },
  {
    slug: 'parole', no: '02', titre: 'Le test de la parole', fiche: 'test-parole',
    accroche: 'Des paliers de 3 minutes de plus en plus rapides, sur le plat, en comptant à voix haute. Le premier palier où parler n’est plus confortable situe ton seuil 1.',
    avant: [
      { titre: 'À quoi il sert', points: [
        'Ton seuil 1 est la frontière entre le confort et l’accumulation progressive de fatigue. Le test le situe sans laboratoire.',
        'Il te donne ta FC au seuil 1, la limite haute de ton endurance, et ton allure au seuil 1 sur le plat : un témoin de progrès plutôt qu’une consigne.',
        'Pour tout le monde, à la place d’une sortie facile.',
      ] },
      { titre: 'Le matériel et le terrain', points: [
        'Un terrain plat.',
        'Une ceinture cardio : la mesure au poignet décroche quand l’allure change.',
        'Un jour où tu es reposé, sans grosse chaleur.',
        'Compte 35 à 45 minutes.',
      ] },
    ],
    echauffement: '10 minutes très faciles.',
    protocole: [
      { quoi: 'Des paliers de 3 min', consigne: 'Du plus facile au plus soutenu : à chaque palier, accélère juste un peu, d’environ 0,5 km/h.' },
      { quoi: 'Les 30 dernières secondes', consigne: 'Sans t’arrêter de courir, compte à voix haute de 1 à 30, sans te presser. Puis demande-toi : est-ce que je parle confortablement ? Oui, pas vraiment, ou non.' },
      { quoi: 'À la fin de chaque palier', consigne: 'Note ta FC, ton allure et ta note d’effort de 0 à 10.' },
      { quoi: 'Au premier « pas vraiment »', consigne: 'Ta respiration devient saccadée, tu dois reprendre ton souffle en comptant : arrête-toi. Sa FC et son allure sont tes repères de seuil 1.' },
      { quoi: 'Retour au calme · 10 min', consigne: 'Très facile.' },
    ],
    exemple: '« Oui » à 9,5 km/h, « pas vraiment » à 10 km/h, à 150 battements par minute. Ta FC au seuil 1 : 150. Ton allure au seuil 1, sur le plat : environ 10 km/h, soit 6 min par km.',
    apres: [
      { titre: 'Ce que tu relèves', points: [
        'La FC et l’allure du premier palier où ta réponse est « pas vraiment ».',
      ] },
      { titre: 'Les erreurs à éviter', points: [
        'Des paliers trop gros : avec plus de 0,5 km/h d’écart, tu sautes ton seuil 1 sans le voir.',
        'Compter vite pour finir : compte sans te presser, comme si tu parlais à quelqu’un.',
        'La montre au poignet : elle décroche dans les changements d’allure. Prends une ceinture cardio.',
        'Te tester fatigué, par la chaleur ou après un café : ta FC y monte plus vite, et ton repère serait faussé.',
        'Prendre le chiffre pour un ordre : la chaleur, la fatigue ou une côte font bouger ta FC ; ta sensation, elle, en tient compte.',
      ] },
      { titre: 'Quand le refaire', points: [
        'Une fois en début de préparation. Garde toujours le même déroulé, pour comparer d’un test à l’autre.',
      ] },
    ],
  },
  {
    slug: 'fc-seuil-2', no: '03', titre: 'La mesure de ta FC au seuil 2', fiche: 'frequence-cardiaque',
    accroche: 'Une séance, pas un test à fond : elle se fait une fois ta vitesse critique connue (test 01), à la place d’une séance de seuil 2 sur le plat.',
    avant: [
      { titre: 'À quoi elle sert', points: [
        'En côte, l’allure ne veut plus rien dire : tu peux être à ton seuil 2 en marchant. Ta FC au seuil 2, elle, change peu avec la pente : dans une longue montée, elle te dit si tu es dessous ou dessus.',
        'Elle règle tes séances de seuil 2 (une FC entre ta FC au seuil 2 moins 5 battements et ta FC au seuil 2) et tes efforts entre tes deux seuils.',
        'Elle sert de garde-fou ; le RPE décide.',
      ] },
      { titre: 'Le matériel et le terrain', points: [
        'Une piste ou une route plate.',
        'Une ceinture cardio : la mesure au poignet décroche quand l’allure change.',
        'Jamais dans les deux dernières semaines avant une course.',
      ] },
    ],
    echauffement: '15 minutes, dont quelques accélérations progressives.',
    protocole: [
      { quoi: 'Bloc 1 · 10 min', consigne: 'À 95 % de ta vitesse critique.' },
      { quoi: 'Récupération · 2 min', consigne: 'En trottinant.' },
      { quoi: 'Bloc 2 · 10 min', consigne: 'À 95 % de ta vitesse critique. Note ta FC à la fin du bloc : c’est ta FC au seuil 2.' },
      { quoi: 'Retour au calme · 10 min', consigne: 'Très facile.' },
    ],
    exemple: 'Avec une vitesse critique de 12 km/h, les blocs se courent à 11,4 km/h, soit 5 min 16 par km.',
    apres: [
      { titre: 'Ce que tu relèves', points: [
        'Ta FC à la fin du deuxième bloc. Au premier bloc, elle monte encore.',
      ] },
      { titre: 'Les erreurs à éviter', points: [
        'Prendre la FC des 12 minutes du test 01 : tu y cours au-dessus de ta vitesse critique, ta FC y monte plus haut que celle de ton seuil 2.',
        'La montre au poignet : prends une ceinture.',
        'La chaleur et la déshydratation : à allure égale, ta FC monte nettement.',
      ] },
    ],
  },
];

export const pageDuTest = (slug: string) => PAGES_DES_TESTS.find((p) => p.slug === slug);
export const lienDuTest = (slug: SlugTest) => `/app/profil/test/${slug}`;
