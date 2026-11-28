/**
 * FITMASS 30 JOURS - GRAISSE VISCÉRALE
 * Program Data & Data Structure
 */

export const EQUIPMENT_MODES = {
  salle: { id: 'salle', label: '🏋️‍♂️ À la salle', description: 'Matériel complet (Barres, Trap Bar, Haltères, Barres parallèles)' },
  maison: { id: 'maison', label: '🏠 Maison (Poids & Élastiques)', description: 'Haltères / Kettlebells et bandes élastiques' },
  deplacement: { id: 'deplacement', label: '🧳 Déplacement (Élastique seul)', description: 'Bandes élastiques de résistance uniquement' },
  poidscorps: { id: 'poidscorps', label: '🧘 Poids du corps', description: 'Aucun matériel nécessaire' }
};

// 6 Exercices Full Body avec leurs 4 variantes selon l'équipement
export const FULL_BODY_EXERCISES = [
  {
    id: 'fentes',
    name: 'Fentes Marchées',
    focus: 'Quadriceps & Fessiers',
    sets: 3,
    reps: '10-12 / jambe',
    tempo: '2010',
    rest: 60,
    variations: {
      salle: { title: 'Fentes Marchées avec Haltères ou Barre', tip: 'Gardez le buste droit, genou arrière frôle le sol sans impacter brutalement.' },
      maison: { title: 'Fentes Marchées avec Haltères ou sous Élastique', tip: 'Si vous avez des haltères, tenez-les le long du corps. Sinon, bloquez l\'élastique sous le pied avant.' },
      deplacement: { title: 'Fentes avec Élastique sous le pied avant', tip: 'Tenez les poignées/extrémités de l\'élastique au niveau des épaules pour créer de la tension.' },
      poidscorps: { title: 'Fentes Marchées au Poids du Corps (ou Fentes Sautées)', tip: 'Focus sur le contrôle de la descente (2 sec). 12 reps parfaites par jambe.' }
    }
  },
  {
    id: 'woodchopper',
    name: 'Woodchopper (Bûcheron) - Abdos',
    focus: 'Obliques, Grand droit & Gainage en torsion',
    sets: 4,
    reps: '12-15 / côté',
    tempo: '2010 (2s descente / 1s retour)',
    rest: 60,
    variations: {
      salle: { 
        title: 'Le "Woodchopper" à la poulie ou à l\'haltère', 
        tip: 'Debout, haltère tenu à deux mains au-dessus d\'une épaule, descendez en diagonale vers le genou opposé en pivotant le buste (Travaille obliques + grand droit + gainage en torsion). 4 × 12-15 reps de chaque côté, tempo contrôlé 2 s descente / 1 s retour.' 
      },
      maison: { 
        title: 'Le "Woodchopper" à l\'haltère (bûcheron)', 
        tip: 'Debout, haltère tenu à deux mains au-dessus d\'une épaule, descendez en diagonale vers le genou opposé en pivotant le buste (Travaille obliques + grand droit + gainage en torsion). 4 × 12-15 reps de chaque côté, tempo contrôlé 2 s descente / 1 s retour.' 
      },
      deplacement: { 
        title: 'Woodchopper à la bande élastique', 
        tip: 'Élastique accroché en hauteur ou bloqué sous le pied opposé. Tenez la bande à 2 mains et pivotez en diagonale en gainant fermement le tronc. 4 × 12-15 reps / côté.' 
      },
      poidscorps: { 
        title: 'Genou-coude debout', 
        tip: 'Debout, mains derrière la tête, montez le genou vers le coude opposé en crispant l\'oblique. Le crunch du buste + la flexion de hanche reproduisent les deux fonctions du woodchopper. 4 × 12–15 reps / côté, pause 1 s au crunch.' 
      }
    }
  },
  {
    id: 'rowing',
    name: 'Rowing Dos',
    focus: 'Grand dorsal, Rhomboïdes, Arrière d\'épaule',
    sets: 4,
    reps: '8-10',
    tempo: '20X0',
    rest: 60,
    variations: {
      salle: { title: 'Pendlay Row (Barre au sol à chaque rep)', tip: 'Explosif à la montée, buste fixe parallèle au sol, pas de triche avec le bas du dos.' },
      maison: { title: 'Rowing Buste Penché aux Haltères ou Élastique', tip: 'Tirez les coudes vers les hanches en resserrant les omoplates en haut.' },
      deplacement: { title: 'Rowing Buste Penché à l\'Élastique (Pieds sur la bande)', tip: 'Enroulez l\'élastique sous vos pieds pour régler la tension, tirez vers la taille.' },
      poidscorps: { title: 'Rowing Inversé sous Table ou Towel Pulls / Superman Row', tip: 'Allongé au sol sur le ventre, décollez le buste et tirez les coudes en arrière en contractant le dos.' }
    }
  },
  {
    id: 'tractions',
    name: 'Tractions / Tirage Vertical',
    focus: 'Dorsaux & Biceps',
    sets: 4,
    reps: '6-10',
    tempo: '2011',
    rest: 60,
    variations: {
      salle: { title: 'Tractions Supination (ou Tirage Vertical)', tip: 'Prise en supination (paumes vers vous). Remplaçable par tirage poulie haute.' },
      maison: { title: 'Tractions Barre de porte ou Tirage Haut Élastique', tip: 'Si vous avez une barre de porte, faites des tractions. Sinon accrochez l\'élastique en hauteur.' },
      deplacement: { title: 'Tirage Supination Élastique (Accroché en hauteur/porte)', tip: 'À genoux, tirez la bande vers la poitrine en bloquant 1 sec la contraction.' },
      poidscorps: { title: 'Tirage Dorsal Glissé au sol (avec serviette) ou Door Pulls', tip: 'Allongé ventre au sol sur parquet/carrelage, tirez-vous vers l\'avant avec une serviette.' }
    }
  },
  {
    id: 'dips',
    name: 'Dips / Pectoraux & Triceps',
    focus: 'Pectoraux, Triceps, Épaules',
    sets: 3,
    reps: '8-12',
    tempo: '3010',
    rest: 60,
    variations: {
      salle: { title: 'Dips Barres Parallèles', tip: 'Descendez sous 3 secondes. Remplaçable par pompes (max reps) si besoin.' },
      maison: { title: 'Dips sur Chaise / Banc ou Pompes surélevées', tip: 'Pieds au sol ou surélevés. Gardez les coudes serrés vers l\'arrière.' },
      deplacement: { title: 'Pompes avec Élastique dans le dos', tip: 'Passez la bande élastique derrière le haut du dos et sous les paumes de mains.' },
      poidscorps: { title: 'Pompes Classiques ou Déclinées (Max de répétitions)', tip: 'Alignement parfait tête-bassin-chevilles. Poitrine frôle le sol à chaque rep.' }
    }
  },
  {
    id: 'clean_press',
    name: 'Clean and Press',
    focus: 'Mouvement explosif polyarticulaire (Corps entier)',
    sets: 3,
    reps: '6-8',
    tempo: 'Rapide / Explosif',
    rest: 60,
    variations: {
      salle: { title: 'Clean & Press Barre ou Haltères / KB', tip: 'Épaulé explosif puis développé militaire au-dessus de la tête. Technique avant charge !' },
      maison: { title: 'Dumbbell / Kettlebell Clean & Press', tip: 'Départ sous les genoux, extension explosive des hanches puis poussée au-dessus de la tête.' },
      deplacement: { title: 'Clean & Press à la Bande Élastique', tip: 'Départ pieds sur la bande, épaulé dynamique aux épaules puis développé vertical.' },
      poidscorps: { title: 'Pike Push-ups + Burpees Explosifs (sans pause)', tip: '5 Burpees explosifs immédiatement suivis de 6 Pike Push-ups pour travailler les épaules.' }
    }
  }
];

// Protocole Cardio Fractionné HIIT
export const CARDIO_HIIT_SPEC = {
  durationTotal: '25 min',
  frequency: '1× par semaine',
  warmupMinutes: 10,
  warmupLabel: '10 min · Allure facile progressive',
  intervalsCount: 10,
  sprintSeconds: 20,
  sprintLabel: '20 SEC À FOND (Effort maximal)',
  restSeconds: 40,
  restLabel: '40 SEC RÉCUPÉRATION (Allure très lente / Marche)',
  cooldownMinutes: 5,
  cooldownLabel: '5 min · Marche de retour au calme',
  activities: ['Course / Sprint', 'Vélo / Spin bike', 'Rameur', 'SkiErg', 'Assault Bike'],
  why: 'Les efforts courts et explosifs vident vos réserves de glycogène et prolongent la dépense énergétique des heures après la séance (effet EPOC). Redoutable sur le gras du ventre.'
};

// Protocole Corde à Sauter (42 Phases)
export const CORDE_SAUTER_SPEC = {
  durationTotal: '30 min (42 phases au chrono)',
  frequency: '1× par semaine',
  totalPhases: 42,
  warmupLabel: 'Phase 1 : 5 minutes d\'échauffement',
  protocol: 'Phases 2 à 41 : 20 fois [20 sec de pause suivi de 40 sec de corde à sauter]',
  cooldownLabel: 'Phase 42 : 5 minutes de retour au calme / étirements',
  why: 'Brûle-graisse intense et renforcement complet de la sangle abdominale, du système cardiovasculaire et de l\'agilité sans impacter la récupération musculaire.',
  tips: 'Sautez sur les avant-pieds, coudes collés aux côtes. Le mouvement vient uniquement de la rotation des poignets.'
};

// Protocole Cardio Zone 2
export const CARDIO_ZONE2_SPEC = {
  durationTotal: '45 min',
  frequency: '1× par semaine',
  pace: 'Footing / Vélo / Rameur allure continue et confortable',
  hrTarget: '60 - 70 % de la Fréquence Cardiaque Maximale',
  convoTest: 'Pouvoir tenir une conversation sans être essoufflé',
  why: 'Un effort où le corps utilise préférentiellement les acides gras comme carburant principal. Améliore la santé mitochondriale et la récupération sans épuiser le système nerveux.',
  tips: 'Mon astuce : placez la zone 2 le matin à jeun ou à distance d\'un gros repas. Hydratez-vous abondamment avant, pendant et après.'
};

// Protocole Récupération Active
export const RECUP_ACTIVE_SPEC = {
  label: 'Marche & Mobilité',
  stepsTarget: '10 000+ pas quotidiens',
  why: 'Dépense calorique "gratuite" sans fatigue musculaire ni hausse du cortisol.',
  tips: 'Consacrez 15-20 min à des étirements doux ou de la mobilité de hanches et cheville.'
};

// Programme exact sur 30 jours (source : Page 12 du PDF FITMASS)
export const DAYS_PROGRAM = [
  { day: 1, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 1/3 de la semaine' },
  { day: 2, type: 'hiit', title: 'Cardio Fractionné (HIIT)', subtitle: '10× (20″ effort / 40″ récup)' },
  { day: 3, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 2/3 de la semaine' },
  { day: 4, type: 'zone2', title: 'Cardio Zone 2 (Endurance)', subtitle: '45 min allure continue' },
  { day: 5, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 3/3 de la semaine' },
  { day: 6, type: 'corde', title: 'Séance Corde à Sauter', subtitle: '42 phases : 5′ échauff. + 20× (20″ pause / 40″ corde) + 5′ calme' },
  { day: 7, type: 'repos', title: 'Repos & Sommeil', subtitle: 'Recharge système nerveux' },

  { day: 8, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 1/3 de la semaine' },
  { day: 9, type: 'hiit', title: 'Cardio Fractionné (HIIT)', subtitle: '10× (20″ effort / 40″ récup)' },
  { day: 10, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 2/3 de la semaine' },
  { day: 11, type: 'zone2', title: 'Cardio Zone 2 (Endurance)', subtitle: '45 min allure continue' },
  { day: 12, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 3/3 de la semaine' },
  { day: 13, type: 'corde', title: 'Séance Corde à Sauter', subtitle: '42 phases : 5′ échauff. + 20× (20″ pause / 40″ corde) + 5′ calme' },
  { day: 14, type: 'repos', title: 'Repos & Sommeil', subtitle: 'Recharge système nerveux' },

  { day: 15, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Bilan mi-parcours (Mesure taille)' },
  { day: 16, type: 'hiit', title: 'Cardio Fractionné (HIIT)', subtitle: '10× (20″ effort / 40″ récup)' },
  { day: 17, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 2/3 de la semaine' },
  { day: 18, type: 'zone2', title: 'Cardio Zone 2 (Endurance)', subtitle: '45 min allure continue' },
  { day: 19, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 3/3 de la semaine' },
  { day: 20, type: 'corde', title: 'Séance Corde à Sauter', subtitle: '42 phases : 5′ échauff. + 20× (20″ pause / 40″ corde) + 5′ calme' },
  { day: 21, type: 'repos', title: 'Repos & Sommeil', subtitle: 'Recharge système nerveux' },

  { day: 22, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Dernière ligne droite' },
  { day: 23, type: 'hiit', title: 'Cardio Fractionné (HIIT)', subtitle: '10× (20″ effort / 40″ récup)' },
  { day: 24, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 2/3 de la semaine' },
  { day: 25, type: 'zone2', title: 'Cardio Zone 2 (Endurance)', subtitle: '45 min allure continue' },
  { day: 26, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Séance 3/3 de la semaine' },
  { day: 27, type: 'corde', title: 'Séance Corde à Sauter', subtitle: '42 phases : 5′ échauff. + 20× (20″ pause / 40″ corde) + 5′ calme' },
  { day: 28, type: 'repos', title: 'Repos & Sommeil', subtitle: 'Recharge système nerveux' },
  { day: 29, type: 'muscu', title: 'Séance Musculation Full Body', subtitle: 'Avant-dernière séance !' },
  { day: 30, type: 'hiit', title: 'Cardio Fractionné (HIIT)', subtitle: 'FINALE ! Mètre ruban final !' }
];

// Type Labels & Theme Colors
export const ACTIVITY_KEYS = ['muscu', 'zone2', 'hiit', 'corde'];

export const WORKOUT_TYPES = {
  muscu: { label: 'Musculation', shortLabel: 'Muscu', emoji: '🏋️', color: '#ef233c', bg: 'rgba(239, 35, 60, 0.15)', badgeBg: '#ef233c', icon: 'dumbbell' },
  zone2: { label: 'Endurance', shortLabel: 'Endur.', emoji: '🫀', color: '#00b4d8', bg: 'rgba(0, 180, 216, 0.15)', badgeBg: '#00b4d8', icon: 'heart-pulse' },
  hiit: { label: 'HIIT / Cardio', shortLabel: 'HIIT', emoji: '⚡', color: '#ff003c', bg: 'rgba(255, 0, 60, 0.15)', badgeBg: '#ff003c', icon: 'zap' },
  corde: { label: 'Corde à sauter', shortLabel: 'Corde', emoji: '🔥', color: '#ff5722', bg: 'rgba(255, 87, 34, 0.15)', badgeBg: '#ff5722', icon: 'flame' },
  recup: { label: 'Récup Active', shortLabel: 'Récup', emoji: '🚶', color: '#8d99ae', bg: 'rgba(141, 153, 174, 0.15)', badgeBg: '#8d99ae', icon: 'footprints' },
  repos: { label: 'Pause / Repos', shortLabel: 'Pause', emoji: '🌙', color: '#4895ef', bg: 'rgba(72, 149, 239, 0.15)', badgeBg: '#4895ef', icon: 'moon' }
};

// Guidelines pour la Nutrition Yazio & Fitmass
export const NUTRITION_GUIDELINES = {
  yazioRule: {
    title: '📱 Règle YAZIO (Condition obligatoire pour cocher N)',
    desc: 'Pour pouvoir valider le check Nutrition (N) d\'une journée, votre application YAZIO doit afficher une JOURNÉE VERTE. Cela signifie que votre consommation calorique reste inférieure à votre dépense énergétique totale (déficit calorique respecté).'
  },
  suppress: [
    { title: 'Alcool', detail: 'Stockage abdominal direct + sommeil profondément altéré.' },
    { title: 'Boissons sucrées', detail: 'Sodas, sirops : pics d\'insuline massifs provoquant le stockage viscéral.' },
    { title: 'Jus de fruits', detail: 'Même 100% pur jus : de vraies bombes de fructose sans fibres.' },
    { title: 'Ultra-transformé', detail: 'Plats préparés, snacks industriels, viennoiseries.' }
  ],
  privilege: [
    { title: 'Eau (1.5L à 2L/jour)', detail: 'Votre boisson principale, à volonté.' },
    { title: 'Thé vert & Café sans sucre', detail: 'Riches en antioxydants et polyphénols activateurs métaboliques.' },
    { title: 'Kéfir & Kombucha', detail: 'Aliments fermentés excellents pour le microbiote intestinal.' },
    { title: 'Fait Maison & Produits bruts', detail: 'Vous contrôlez à 100% ce que vous ingérez.' }
  ],
  omega3: {
    title: 'Éteindre l\'inflammation : Oméga-3',
    frequency: '2 à 3 portions par semaine',
    foods: ['Saumon', 'Maquereau', 'Sardine', 'Hareng', 'Graines de lin / Chia']
  },
  carotenoides: {
    title: 'Plein d\'antioxydants : Caroténoïdes',
    frequency: 'Chaque jour dans l\'assiette',
    foods: ['Carottes', 'Poivrons', 'Patates douces', 'Épinards']
  }
};

// Guidelines Sommeil & Récupération
export const SLEEP_GUIDELINES = {
  target: '8 Horaires de Sommeil par Nuit',
  why: 'Trop peu de sommeil = hausse de la sécrétion de Cortisol = faim accrue = stockage préférentiel de graisse au niveau du ventre.',
  pillars: [
    { title: '🕒 Horaires réguliers', detail: 'Même heure de coucher et de lever, même le week-end.' },
    { title: '📱 Écrans en pause', detail: 'Coupez les écrans (téléphone, TV) 30 à 60 min avant de dormir pour libérer la mélatonine.' },
    { title: '☕ Caféine le matin uniquement', detail: 'Pas de café ni de thé après 15h00. La caféine reste active des heures dans le sang.' },
    { title: '🚶 Bouger tous les jours', detail: 'Marchez un maximum au quotidien. La dépense passive est votre alliée.' },
    { title: '🧘 Gérer le stress', detail: 'Respiration, marche sans téléphone. Moins de stress = moins de cortisol = ventre plus plat.' }
  ]
};
