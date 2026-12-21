/**
 * LES ZONES DU PROFIL de l'app gratuite (retour du coach du 01/12/2026). AUCUNE règle nouvelle : le tableau et le
 * recoupement sont ceux que le moteur met dans un plan (Plan.zones), recopiés à l'identique (un test les compare au plan
 * d'exemple, lib/app/exemples/app.json) ; les noms et les RPE sont ceux du calculateur « Ton profil de traileur »
 * (public/calculateur.html) et de la maquette. Le calcul des FC et des allures reste celui de lib/app/zones.ts.
 */
import type { Zones } from './plan';

export const ZONES_DU_PROFIL: Pick<Zones, 'tableau' | 'recoupement'> = {
  tableau: { colonnes: ["Ta FC", "Ton allure sur le plat"], lignes: [
    {"fc": {"haut": ["seuil1", -15]}, "allure_vc": null, "allure_sous_vc": 70},
    {"fc": {"bas": ["seuil1", -15], "haut": ["seuil1", -5]}, "allure_vc": [70, 80]},
    {"fc": {"bas": ["seuil1", -5], "haut": ["seuil1", 5]}, "allure_vc": [80, 86]},
    {"fc": {"bas": ["seuil1", 5], "haut": ["seuil2", -5]}, "allure_vc": [86, 92]},
    {"fc": {"bas": ["seuil2", -5], "haut": ["seuil2", 0]}, "allure_vc": [92, 100]},
    {"fc": {"bas": ["seuil2", 0]}, "allure_vc": [100, 112]},
    {"fc": null, "allure_vc": null, "allure_sur_vc": 112},
  ] },
  recoupement: {
  "centre": 82,
  "concorde": [75, 90],
  "retenu": [70, 95],
  "decalage": [0, 0],
  "recuperation_sous": 70,
  "tempo_haut": 92,
  "textes": {
    "estime": "Ton seuil 1 est estimé à partir de ta vitesse critique : vers 82 %, le plus souvent entre {kmh_bas} et {kmh_haut} km/h. Note l'allure du palier de ton test de la parole pour recouper les deux.",
    "concorde": "Ton test de la parole tombe à {pct} de ta vitesse critique, dans la fourchette habituelle, de 75 à 90 % : tes deux tests concordent. Tes allures viennent de ta vitesse critique, ta FC d'endurance de ton test de la parole.",
    "possible": "Ton test de la parole tombe à {pct} de ta vitesse critique, un peu en dehors de la fourchette habituelle, de 75 à 90 %. C'est possible, le seuil 1 varie d'une personne à l'autre : tes allures restent celles de ta vitesse critique, ta FC celle de ton test de la parole, et ton RPE tranche.",
    "verifie": "Ton test de la parole tombe à {pct} de ta vitesse critique, loin de la fourchette habituelle, de 75 à 90 % : l'écart est inhabituel. Vérifie tes deux tests : le test de la parole au calme, avec une ceinture cardio et des paliers de 3 minutes, les efforts de vitesse critique vraiment à fond, sur le plat. Tes allures, elles, viennent toujours de ta vitesse critique.",
    "transparence": "Ni le test de la parole ni la vitesse critique ne donnent ton seuil 1 au km/h près : on les recoupe, et ton RPE a le dernier mot.",
    "sans_allure": "Note aussi l'allure de ce palier : elle sert à vérifier que tes deux tests concordent.",
  },
  },
} as unknown as Pick<Zones, 'tableau' | 'recoupement'>;

// Dans l'ordre du tableau : le nom, le RPE, la couleur de la maquette.
export const NOMS_DES_ZONES = [
  { nom: 'Récupération', rpe: '2', couleur: '#CFE8E1' },
  { nom: 'Endurance fondamentale (EF)', rpe: '3', couleur: '#8FD1C3' },
  { nom: 'Seuil 1', rpe: '4-5', couleur: '#17A089' },
  { nom: 'Tempo', rpe: '6', couleur: '#0C6E5F' },
  { nom: 'Seuil 2', rpe: '7', couleur: '#E0A12E' },
  { nom: 'VO2max', rpe: '8', couleur: '#E57F4E' },
  { nom: 'Sprint', rpe: '9', couleur: '#2F2D4E' },
] as const;
