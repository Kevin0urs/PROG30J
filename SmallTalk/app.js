/**
 * SMALL TALK — APPLICATION JAVASCRIPT
 * Gestion de la pioche interactive de cartes, des filtres,
 * du mélange aléatoire, des animations et des effets sonores.
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- ÉLÉMENTS DOM ---
  const filtersContainer = document.getElementById('filtersContainer');
  const deckCounter = document.getElementById('deckCounter');
  const counterText = document.getElementById('counterText');
  const soundToggleBtn = document.getElementById('soundToggleBtn');
  const soundIcon = document.getElementById('soundIcon');
  const resetDeckBtn = document.getElementById('resetDeckBtn');
  
  const deckInteractive = document.getElementById('deckInteractive');
  const drawCardBtn = document.getElementById('drawCardBtn');
  
  const cardPlaceholder = document.getElementById('cardPlaceholder');
  const cardWrapper = document.getElementById('cardWrapper');
  const activeCard = document.getElementById('activeCard');
  
  const cardCategoryHeader = document.getElementById('cardCategoryHeader');
  const cardCategoryName = document.getElementById('cardCategoryName');
  const cardQuestion = document.getElementById('cardQuestion');
  const cardAttribution = document.getElementById('cardAttribution');

  // --- ÉTAT DE L'APPLICATION ---
  let activeFilter = 'TOUS';
  let availableDeck = [];
  let currentCard = null;
  let soundEnabled = true;

  // --- MOTEUR AUDIO SYNTHÉTISÉ (Web Audio API) ---
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx && AudioContext) {
      audioCtx = new AudioContext();
    }
  }

  function playCardDrawSound() {
    if (!soundEnabled) return;
    try {
      initAudio();
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const now = audioCtx.currentTime;
      // Bruit de swoosh / pioche de carte avec filtre et oscillateur
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.15);
    } catch (e) {
      console.log('Audio disabled or unsupported');
    }
  }

  // --- FILTRES & INITIALISATION ---
  function renderFilterPills() {
    filtersContainer.innerHTML = '';

    const categoriesList = ['TOUS', ...Object.keys(CATEGORIES)];

    categoriesList.forEach(catName => {
      const btn = document.createElement('button');
      btn.className = `st-filter-pill ${catName === activeFilter ? 'active' : ''}`;
      btn.textContent = catName;
      btn.setAttribute('data-category', catName);

      btn.addEventListener('click', () => {
        if (activeFilter !== catName) {
          activeFilter = catName;
          updateFilterPillsUI();
          resetDeck();
        }
      });

      filtersContainer.appendChild(btn);
    });
  }

  function updateFilterPillsUI() {
    const pills = filtersContainer.querySelectorAll('.st-filter-pill');
    pills.forEach(pill => {
      if (pill.getAttribute('data-category') === activeFilter) {
        pill.classList.add('active');
      } else {
        pill.classList.remove('active');
      }
    });
  }

  // --- GESTION DU PAQUET (DECK) ---
  function resetDeck() {
    if (activeFilter === 'TOUS') {
      availableDeck = [...QUESTIONS];
    } else {
      availableDeck = QUESTIONS.filter(q => q.category === activeFilter);
    }
    
    // Mélange de Fisher-Yates
    shuffleArray(availableDeck);
    updateCounterUI();
  }

  function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }

  function updateCounterUI() {
    const totalCount = activeFilter === 'TOUS' 
      ? QUESTIONS.length 
      : QUESTIONS.filter(q => q.category === activeFilter).length;

    counterText.textContent = `Paquet : ${availableDeck.length} / ${totalCount} cartes`;

    if (availableDeck.length === 0) {
      deckCounter.classList.add('empty');
    } else {
      deckCounter.classList.remove('empty');
    }
  }

  // --- TIRAGE ET ANIMATION DE LA CARTE ---
  function drawNextCard() {
    if (availableDeck.length === 0) {
      // Re-mélange automatique si paquet vide
      resetDeck();
    }

    currentCard = availableDeck.pop();
    updateCounterUI();
    playCardDrawSound();

    // Masquer placeholder, afficher carte
    cardPlaceholder.style.display = 'none';
    cardWrapper.classList.remove('hidden');

    // Réinitialiser la classe d'animation
    activeCard.classList.remove('flipping');
    void activeCard.offsetWidth; // Force reflow

    // Mettre à jour le contenu de la carte
    displayCardData(currentCard);

    // Déclencher l'animation
    activeCard.classList.add('flipping');
  }

  function displayCardData(card) {
    const catConfig = CATEGORIES[card.category] || {
      color: "#FFDC00",
      textColor: "#1A1A1A"
    };

    // Appliquer la charte graphique de la catégorie
    cardCategoryHeader.style.backgroundColor = catConfig.color;
    cardCategoryHeader.style.color = catConfig.textColor;
    cardCategoryName.textContent = card.category;

    // Texte et inspiration
    cardQuestion.textContent = `« ${card.question} »`;
    cardAttribution.textContent = `Inspiré de ${card.inspiredBy}`;
  }

  // --- ÉVÉNEMENTS & RACCOURCIS ---
  
  // Pioche au clic sur le bouton principal
  drawCardBtn.addEventListener('click', () => {
    drawNextCard();
  });

  // Pioche au clic / toucher sur le Paquet 3D
  deckInteractive.addEventListener('click', () => {
    drawNextCard();
  });

  // Support touche Entrée ou Espace sur le deck 3D
  deckInteractive.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      drawNextCard();
    }
  });

  // Raccourci clavier global (Espace ou Flèche Droite) pour piocher rapidement sur ordinateur
  document.addEventListener('keydown', (e) => {
    // Si l'utilisateur n'est pas sur un champ de texte
    if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      if (e.code === 'Space' || e.code === 'ArrowRight') {
        e.preventDefault();
        drawNextCard();
      }
    }
  });

  // Toggle du son
  soundToggleBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundIcon.textContent = soundEnabled ? '🔊' : '🔇';
    soundToggleBtn.title = soundEnabled ? 'Désactiver les sons' : 'Activer les sons';
  });

  // Bouton de réinitialisation du paquet
  resetDeckBtn.addEventListener('click', () => {
    resetDeck();
    playCardDrawSound();
  });

  // --- INITIALISATION AU CHARGEMENT ---
  renderFilterPills();
  resetDeck();
});
