# 🚀 FITMASS 30 JOURS - WebApp Perte de Graisse Viscérale

Application Web mobile-first PWA conçue pour suivre le programme officiel de 30 jours pour éliminer la graisse viscérale (**FITMASS**). 

Accès direct par URL, utilisable sur smartphone, installable sur l'écran d'accueil comme une application native, 100% autonome et hébergeable gratuitement sur **GitHub Pages**.

---

## ✨ Fonctionnalités Principales

1. **Calendrier Interactif 30 Jours** :
   - Les 30 jours complets structurés selon le calendrier officiel FITMASS (Musculation Full Body, HIIT Fractionné, Zone 2 Endurance, Récupération Active, Repos Total).
   - Suivi rapide quotidien avec 3 cases à cocher :
     - 🏋️‍♂️ **E** : Entraînement accompli
     - 🥗 **N** : Journée YAZIO Verte (Déficit calorique respecté)
     - 😴 **S** : Sommeil de 8h & Récupération

2. **Adaptabilité Matériel (4 Modes de Séance)** :
   - Sélectionnez votre lieu/équipement en 1 clic :
     1. 🏋️‍♂️ **À la salle** (Trap Bar Deadlift, Pendlay Row, Dips, Tractions, Clean & Press...)
     2. 🏠 **Maison** (Haltères / KB + bandes élastiques)
     3. 🧳 **Déplacement** (Bandes élastiques de résistance uniquement)
     4. 🧘 **Poids du corps** (Sans aucun matériel)

3. **Timers & Chronomètres Intégrés** :
   - **Chrono de Repos Musculation** : Boutons instantanés 90s / 120s avec bip sonore de fin.
   - **Chrono HIIT Guidé** : Minuteur interactif 10× (20s sprint / 40s récup) avec signaux visuels et bips d'intervalle.

4. **Intégration YAZIO & Diététique FITMASS** :
   - Règle explicite pour valider la case N (Journée verte sur YAZIO).
   - Fiches mémo des aliments à éliminer vs privilégier, Oméga-3, Caroténoïdes et Hydratation.

5. **Suivi du Tour de Taille & Sauvegarde JSON** :
   - Saisie du tour de taille en cm au Jour 1, Jour 15 et Jour 30.
   - Exportation / Importation des données en fichier `.json` pour conserver et transférer votre avancement sur d'autres appareils.

---

## 📦 Comment Héberger l'Application sur GitHub Pages (En 2 minutes)

1. **Créer un dépôt GitHub** :
   - Connectez-vous sur [GitHub.com](https://github.com) et créez un nouveau dépôt public ou privé (ex: `fitmass-30`).

2. **Uploader les fichiers de ce dossier** :
   - Uploadez ou poussez l'intégralité des fichiers suivants sur la branche principale (`main` ou `master`) :
     - `index.html`
     - `styles.css`
     - `app.js`
     - `data.js`
     - `manifest.json`
     - `sw.js`
     - `icon-192.png` & `icon-512.png`

3. **Activer GitHub Pages** :
   - Allez dans les **Settings** (Paramètres) de votre dépôt GitHub.
   - Dans le menu de gauche, cliquez sur **Pages**.
   - Dans **Build and deployment** > **Source**, choisissez `Deploy from a branch`.
   - Sélectionnez la branche `main` (ou `master`) et le dossier `/ (root)`, puis cliquez sur **Save**.

4. **Accéder à votre WebApp sur Smartphone** :
   - Après quelques secondes, GitHub vous fournira l'URL de votre application :
     `https://<votre-pseudo>.github.io/fitmass-30/`
   - Ouvrez cette URL dans le navigateur de votre smartphone (Safari sur iPhone, Chrome sur Android).
   - **Ajouter à l'écran d'accueil** : Cliquez sur le bouton de partage / menu du navigateur puis sélectionnez **"Sur l'écran d'accueil"** pour l'utiliser comme une app native !

---

## 🔒 Confidentialité & Stockage des Données
Toutes vos données de progression sont enregistrées localement dans votre propre navigateur téléphone (`localStorage`). Aucun serveur tierce partie n'est requis.
