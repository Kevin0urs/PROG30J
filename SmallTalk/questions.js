/**
 * Base de données des questions du jeu "Small Talk"
 * Inspirées des interviews de David Castello-Lopes
 */

const CATEGORIES = {
  "BIZARRE & ABSURDE": {
    name: "BIZARRE & ABSURDE",
    color: "#FFDC00",
    textColor: "#1A1A1A",
    borderColor: "#E5B800"
  },
  "CORPS & HYGIÈNE": {
    name: "CORPS & HYGIÈNE",
    color: "#FF8C00",
    textColor: "#FFFFFF",
    borderColor: "#D97700"
  },
  "ENFANCE & SCOLARITÉ": {
    name: "ENFANCE & SCOLARITÉ",
    color: "#6A1B9A",
    textColor: "#FFFFFF",
    borderColor: "#4A126D"
  },
  "AMOUR & SEXE": {
    name: "AMOUR & SEXE",
    color: "#E5002B",
    textColor: "#FFFFFF",
    borderColor: "#B30022"
  },
  "MORT & VIOLENCE": {
    name: "MORT & VIOLENCE",
    color: "#1A1A1A",
    textColor: "#FFFFFF",
    borderColor: "#000000"
  },
  "RAPPORTS SOCIAUX & EGO": {
    name: "RAPPORTS SOCIAUX & EGO",
    color: "#008080",
    textColor: "#FFFFFF",
    borderColor: "#005959"
  }
};

const QUESTIONS = [
  // BIZARRE & ABSURDE
  {
    id: 1,
    category: "BIZARRE & ABSURDE",
    question: "Tu préférerais ne pas avoir de coudes ou ne pas avoir de genoux ?",
    inspiredBy: "Michaël Youn"
  },
  {
    id: 2,
    category: "BIZARRE & ABSURDE",
    question: "Tu préférerais faire 20 cm de haut ou 7 mètres de haut ?",
    inspiredBy: "Fanny Ruwet"
  },
  {
    id: 3,
    category: "BIZARRE & ABSURDE",
    question: "Quelle somme d'argent faudrait-il te donner pour nager dans le vomi d'un ami ?",
    inspiredBy: "Freddy Gladieux"
  },
  {
    id: 4,
    category: "BIZARRE & ABSURDE",
    question: "Quelle est ta position nette sur la pluie ?",
    inspiredBy: "Fanny Ruwet"
  },
  {
    id: 5,
    category: "BIZARRE & ABSURDE",
    question: "Tu préférerais avoir des cheveux de 16 mètres ou pas de cheveux du tout ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 6,
    category: "BIZARRE & ABSURDE",
    question: "Tu préférerais avoir une personne de petite taille qui vit en permanence dans tes cheveux ou alors ne pas avoir de chevilles ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 7,
    category: "BIZARRE & ABSURDE",
    question: "Est-ce que pour sauver la vie de trois bébés tu accepterais d'offrir un morceau de ton anatomie intime ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 8,
    category: "BIZARRE & ABSURDE",
    question: "Si on te garantissait 20 ans de vie en pleine santé, mais que tu meures à coup sûr après, est-ce que tu prends le deal ?",
    inspiredBy: "David Castello-Lopes"
  },

  // CORPS & HYGIÈNE
  {
    id: 9,
    category: "CORPS & HYGIÈNE",
    question: "Pour toi, se laver est-ce un plaisir ou plutôt une corvée obligatoire ?",
    inspiredBy: "Freddy Gladieux"
  },
  {
    id: 10,
    category: "CORPS & HYGIÈNE",
    question: "Tu as affirmé avoir les mains extrêmement douces, est-ce vrai ?",
    inspiredBy: "Freddy Gladieux"
  },
  {
    id: 11,
    category: "CORPS & HYGIÈNE",
    question: "Es-tu de la team des gens qui adorent se brosser les dents (avec une brosse de la taille d'une brosse pour chevaux) ?",
    inspiredBy: "Miki"
  },
  {
    id: 12,
    category: "CORPS & HYGIÈNE",
    question: "Si tu étais obligé de faire de la chirurgie esthétique, que changerais-tu sur ton visage ?",
    inspiredBy: "Raphaël Quenard et Miki"
  },
  {
    id: 13,
    category: "CORPS & HYGIÈNE",
    question: "Qu'est-ce que tu penses de ton visage ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 14,
    category: "CORPS & HYGIÈNE",
    question: "Qu'est-ce qui déconne chez toi et qui est caché par ta barbe ou ton style ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 15,
    category: "CORPS & HYGIÈNE",
    question: "Qu'est-ce que tu penses de ta propre voix ?",
    inspiredBy: "David Castello-Lopes"
  },

  // ENFANCE & SCOLARITÉ
  {
    id: 16,
    category: "ENFANCE & SCOLARITÉ",
    question: "Quel type de bébé étais-tu ? Étais-tu plutôt un bébé bouffi ou chevelu comme Mowgli ?",
    inspiredBy: "Freddy Gladieux et Fanny Ruwet"
  },
  {
    id: 17,
    category: "ENFANCE & SCOLARITÉ",
    question: "Quel est le tout premier souvenir de ta vie ? Est-ce le fait de faire exprès de faire pipi sur un tapis ?",
    inspiredBy: "Miki"
  },
  {
    id: 18,
    category: "ENFANCE & SCOLARITÉ",
    question: "Quelle est la première blague de ton enfance qui t'a fait rire ? Était-ce une histoire de caca dans un coffre ?",
    inspiredBy: "Michaël Youn"
  },
  {
    id: 19,
    category: "ENFANCE & SCOLARITÉ",
    question: "C'était quoi ton niveau de cool au collège ? Décathlon, Tati ou Lacoste ?",
    inspiredBy: "Freddy Gladieux"
  },
  {
    id: 20,
    category: "ENFANCE & SCOLARITÉ",
    question: "Pourquoi à la récré tu vendais tes crottes de nez ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 21,
    category: "ENFANCE & SCOLARITÉ",
    question: "Est-ce que tu as eu un(e) petit(e) ami(e) officiel(le) avant l'âge de 10 ans ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 22,
    category: "ENFANCE & SCOLARITÉ",
    question: "Quelle est la première personne (ou personnage) sur laquelle tu as fantasmé ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 23,
    category: "ENFANCE & SCOLARITÉ",
    question: "Tu te souviens du moment où tu as compris comment se faisaient les bébés ? Et de ce que tu pensais avant de savoir ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 24,
    category: "ENFANCE & SCOLARITÉ",
    question: "Tu te souviens de te la péter un petit peu quand tu étais enfant ?",
    inspiredBy: "David Castello-Lopes"
  },

  // AMOUR & SEXE
  {
    id: 25,
    category: "AMOUR & SEXE",
    question: "Tu penses quoi du sexe : c'est bien ou c'est surcoté ?",
    inspiredBy: "Freddy Gladieux"
  },
  {
    id: 26,
    category: "AMOUR & SEXE",
    question: "Est-ce que tu peux avoir du désir pour des gens bêtes ? Ou pour des gens nazis ?",
    inspiredBy: "Fanny Ruwet et Raphaël Quenard"
  },
  {
    id: 27,
    category: "AMOUR & SEXE",
    question: "Quelle est ta position sur les rapports sexuels qui font intervenir plus de deux personnes ?",
    inspiredBy: "Freddy Gladieux et Fanny Ruwet"
  },
  {
    id: 28,
    category: "AMOUR & SEXE",
    question: "Tu t'es déjà pris un râteau frontal mémorable ? Est-ce devant le cours Florent avec un bouquet de fleurs ?",
    inspiredBy: "Paul Mirabel"
  },
  {
    id: 29,
    category: "AMOUR & SEXE",
    question: "Est-ce que les gens que tu admires ont quelque chose en commun ?",
    inspiredBy: "David Castello-Lopes"
  },

  // MORT & VIOLENCE
  {
    id: 30,
    category: "MORT & VIOLENCE",
    question: "C'est quoi le plus gros animal que tu pourrais battre dans un octogone ?",
    inspiredBy: "Freddy Gladieux"
  },
  {
    id: 31,
    category: "MORT & VIOLENCE",
    question: "Si tu devais être exécuté publiquement, quelle méthode d'exécution choisirais-tu ?",
    inspiredBy: "Fanny Ruwet, Michaël Youn et Raphaël Quenard"
  },
  {
    id: 32,
    category: "MORT & VIOLENCE",
    question: "T'imaginerais-tu être apaisé par la présence d'un proche empaillé (avec une expression sympa) dans ta chambre ?",
    inspiredBy: "Raphaël Quenard"
  },
  {
    id: 33,
    category: "MORT & VIOLENCE",
    question: "Tu t'es déjà battu ? (Et si oui, as-tu fini aux urgences à cause d'une dent plantée dans ta main ?)",
    inspiredBy: "Raphaël Quenard"
  },
  {
    id: 34,
    category: "MORT & VIOLENCE",
    question: "Tu es venu en trottinette ou transports, tu n'as pas peur du décès ou de la mort ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 35,
    category: "MORT & VIOLENCE",
    question: "Comment tu imagines ton départ, toi ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 36,
    category: "MORT & VIOLENCE",
    question: "Quelle a été la plus grande douleur de ton existence ?",
    inspiredBy: "David Castello-Lopes"
  },

  // RAPPORTS SOCIAUX & EGO
  {
    id: 37,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "Est-ce que tu mets les petits V bleus de confirmation de lecture sur WhatsApp ? Pour qui tu te prends ?",
    inspiredBy: "Freddy Gladieux et Paul Mirabel"
  },
  {
    id: 38,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "Est-ce qu'il t'arrive de pleurer pour des raisons complètement nulles, comme devant un gâteau à 2 ans ?",
    inspiredBy: "Miki"
  },
  {
    id: 39,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "Est-ce qu'il t'arrive d'annuler des rendez-vous au dernier moment juste parce que tu as la flemme ?",
    inspiredBy: "Miki"
  },
  {
    id: 40,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "À quel point est-ce que tu aimes l'argent ? Es-tu plutôt d'humeur écureuil à cacher tes noisettes ?",
    inspiredBy: "Fanny Ruwet et Raphaël Quenard"
  },
  {
    id: 41,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "C'est quoi ta maladie préférée ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 42,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "Est-ce qu'il y a un aliment que tu aimerais bien voir disparaître de la surface de la terre ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 43,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "Est-ce que tu remplis toi-même ta déclaration d'impôts ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 44,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "Est-ce que tu penses que pendant la guerre tu aurais été résistant(e) ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 45,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "Est-ce qu'il y a des gens que tu aimerais bien voir morts ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 46,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "Est-ce que tu connais le terme « cuck chair » (la chaise du voyeur) ?",
    inspiredBy: "David Castello-Lopes"
  },
  {
    id: 47,
    category: "RAPPORTS SOCIAUX & EGO",
    question: "As-tu déjà porté des vêtements de personnes décédées ?",
    inspiredBy: "David Castello-Lopes"
  }
];
