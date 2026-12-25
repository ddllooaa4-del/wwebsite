(() => {
  "use strict";

  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");
  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
      menuToggle.setAttribute("aria-label", isOpen ? "Закрыть меню" : "Открыть меню");
    });
    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mainNav.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  const gameTabs = [...document.querySelectorAll(".game-tab")];
  const gameTitle = document.getElementById("gameTitle");
  const gameLevel = document.getElementById("gameLevel");
  const gameInstruction = document.getElementById("gameInstruction");
  const listenTitle = document.getElementById("listenTitle");
  const listenSubtitle = document.getElementById("listenSubtitle");
  const playTargetButton = document.getElementById("playTarget");
  const rhythmOptions = document.getElementById("rhythmOptions");
  const soundOptions = document.getElementById("soundOptions");
  const optionsLabel = document.getElementById("optionsLabel");
  const gameFeedback = document.getElementById("gameFeedback");
  const nextRoundButton = document.getElementById("nextRound");
  const scoreElement = document.getElementById("score");
  const roundProgressText = document.getElementById("roundProgressText");
  const roundProgressBar = document.getElementById("roundProgressBar");

  // Web Audio API: the game creates simple tones locally in the browser.
  let audioContext = null;
  let score = 0;
  let round = 0;
  let activeGame = "rhythm";
  let answered = false;
  let playing = false;
  const totalRounds = 3;

  const rhythmRounds = [
    {
      title: "Какой ритм ты услышал?",
      target: [0, 0.28, 0.84],
      options: [
        [0, 0.28, 0.84],
        [0, 0.55, 0.84],
        [0, 0.28, 0.56],
        [0, 0.46, 1.04]
      ],
      correct: 0,
      label: "Разминка"
    },
    {
      title: "Повтори ритм за Тюлей",
      target: [0, 0.52, 0.80, 1.34],
      options: [
        [0, 0.28, 0.80, 1.34],
        [0, 0.52, 0.80, 1.34],
        [0, 0.52, 1.06, 1.34],
        [0, 0.80, 1.06, 1.58]
      ],
      correct: 1,
      label: "Внимательные ушки"
    },
    {
      title: "А теперь ритм посложнее!",
      target: [0, 0.25, 0.72, 0.97, 1.48],
      options: [
        [0, 0.25, 0.72, 1.23, 1.48],
        [0, 0.50, 0.72, 0.97, 1.48],
        [0, 0.25, 0.72, 0.97, 1.48],
        [0, 0.25, 0.50, 0.97, 1.48]
      ],
      correct: 2,
      label: "Музыкальный мастер"
    }
  ];

  const oddRounds = [
    { correct: 2, base: 440, odd: 587.33, title: "Какой звук звучит иначе?", label: "Сравниваем звуки" },
    { correct: 0, base: 493.88, odd: 392.00, title: "Найди звук, который отличается", label: "Слушаем внимательно" },
    { correct: 3, base: 523.25, odd: 659.25, title: "Кто здесь спрятался?", label: "Суперслух Тюли" }
  ];

  function getAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      setFeedback("В этом браузере нет поддержки воспроизведения звука. Попробуй открыть страницу в другом браузере.", "try-again");
      return null;
    }
    if (!audioContext) audioContext = new AudioCtx();
    if (audioContext.state === "suspended") audioContext.resume();
    return audioContext;
  }

  function playTone(frequency, startAt, duration = 0.12, type = "sine", volume = 0.16) {
    const ctx = getAudioContext();
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.02);
  }

  function playRhythm(pattern, callback) {
    const ctx = getAudioContext();
    if (!ctx) return;
    playing = true;
    setPlayButtonState(true);
    const start = ctx.currentTime + 0.08;
    pattern.forEach((time, index) => {
      playTone(index % 2 === 0 ? 620 : 530, start + time, 0.105, "triangle", 0.18);
    });
    const endMs = (Math.max(...pattern) + 0.22) * 1000;
    window.setTimeout(() => {
      playing = false;
      setPlayButtonState(false);
      if (typeof callback === "function") callback();
    }, endMs);
  }

  function playSingleSound(frequency, callback) {
    const ctx = getAudioContext();
    if (!ctx) return;
    playing = true;
    playTone(frequency, ctx.currentTime + 0.04, 0.48, "sine", 0.19);
    window.setTimeout(() => {
      playing = false;
      if (typeof callback === "function") callback();
    }, 560);
  }

  function setPlayButtonState(isPlaying) {
    playTargetButton.classList.toggle("is-playing", isPlaying);
    playTargetButton.innerHTML = isPlaying ? "<span>♫</span> Слушаем…" : "<span>▶</span> Послушать";
  }

  function setFeedback(message, kind = "") {
    gameFeedback.textContent = message;
    gameFeedback.className = "game-feedback";
    if (kind) gameFeedback.classList.add(kind);
  }

  function updateProgress() {
    roundProgressText.textContent = `${round + 1} из ${totalRounds} заданий`;
    roundProgressBar.style.width = `${((round + 1) / totalRounds) * 100}%`;
    scoreElement.textContent = String(score);
  }

  function resetOptionStates() {
    document.querySelectorAll(".option-card, .sound-option").forEach((option) => {
      option.classList.remove("correct", "wrong", "is-playing");
    });
  }

  function renderRound() {
    answered = false;
    nextRoundButton.disabled = true;
    nextRoundButton.textContent = round === totalRounds - 1 ? "Завершить" : "Дальше →";
    resetOptionStates();
    updateProgress();
    setFeedback("Послушай внимательно. Если нужно, включи звук ещё раз.");

    if (activeGame === "rhythm") {
      const data = rhythmRounds[round];
      gameLevel.textContent = `Задание ${round + 1} · ${data.label}`;
      gameTitle.textContent = data.title;
      gameInstruction.textContent = "Сначала послушай ритм Тюли. Затем прослушай варианты A, B, C или D и выбери совпадающий.";
      listenTitle.textContent = "Ритм от Тюли";
      listenSubtitle.textContent = "Запомни порядок коротких и длинных пауз";
      rhythmOptions.classList.remove("hidden");
      soundOptions.classList.add("hidden");
      optionsLabel.textContent = "Прослушай варианты и найди такой же";
      document.querySelectorAll(".option-card").forEach((card, index) => {
        const sequence = data.options[index];
        const dots = card.querySelectorAll(".rhythm-dots i");
        dots.forEach((dot, dotIndex) => {
          dot.classList.toggle("gap-dot", !sequence[dotIndex] && dotIndex > 0);
        });
        card.querySelector(".mini-play").setAttribute("aria-label", `Прослушать вариант ${String.fromCharCode(65 + index)}`);
      });
    } else {
      const data = oddRounds[round];
      gameLevel.textContent = `Задание ${round + 1} · ${data.label}`;
      gameTitle.textContent = data.title;
      gameInstruction.textContent = "Нажми на варианты A, B, C и D. Три звука одинаковые, один отличается. Найди его!";
      listenTitle.textContent = "Проверяем музыкальный слух";
      listenSubtitle.textContent = "Сравни четыре звука и найди необычный";
      rhythmOptions.classList.add("hidden");
      soundOptions.classList.remove("hidden");
      optionsLabel.textContent = "Какой звук отличается от остальных?";
      document.querySelectorAll(".sound-option").forEach((button) => {
        button.setAttribute("aria-label", `Прослушать звук ${button.querySelector(".sound-letter").textContent}`);
      });
    }
  }

  function chooseAnswer(index, element) {
    if (answered || playing) return;
    const data = activeGame === "rhythm" ? rhythmRounds[round] : oddRounds[round];
    const isCorrect = index === data.correct;
    answered = true;
    resetOptionStates();
    element.classList.add(isCorrect ? "correct" : "wrong");
    if (isCorrect) {
      score += 1;
      setFeedback("Правильно! Тюля радостно хлопает ластами. Отличная работа!", "success");
    } else {
      const correctLetter = String.fromCharCode(65 + data.correct);
      setFeedback(`Почти получилось! Правильный ответ — ${correctLetter}. Послушай его ещё раз и попробуй в следующем задании.`, "try-again");
    }
    nextRoundButton.disabled = false;
    scoreElement.textContent = String(score);
  }

  function startNextRound() {
    if (!answered) return;
    if (round < totalRounds - 1) {
      round += 1;
      renderRound();
      return;
    }
    round = 0;
    const completedScore = score;
    score = 0;
    renderRound();
    setFeedback(`Игра завершена! Ты набрал(а) ${completedScore} из ${totalRounds} звёзд. Тюля гордится тобой!`, "success");
    nextRoundButton.disabled = true;
    nextRoundButton.textContent = "Начать снова";
    nextRoundButton.dataset.restart = "true";
    nextRoundButton.disabled = false;
  }

  gameTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      if (activeGame === tab.dataset.game) return;
      activeGame = tab.dataset.game;
      round = 0;
      score = 0;
      nextRoundButton.dataset.restart = "false";
      gameTabs.forEach((item) => {
        const selected = item === tab;
        item.classList.toggle("active", selected);
        item.setAttribute("aria-pressed", String(selected));
      });
      renderRound();
    });
  });

  playTargetButton.addEventListener("click", () => {
    if (playing) return;
    if (activeGame === "rhythm") {
      playRhythm(rhythmRounds[round].target);
    } else {
      const data = oddRounds[round];
      const ctx = getAudioContext();
      if (!ctx) return;
      const start = ctx.currentTime + 0.08;
      [data.base, data.base, data.base, data.base].forEach((frequency, index) => {
        playTone(frequency, start + index * 0.48, 0.3, "sine", 0.16);
      });
      playing = true;
      setPlayButtonState(true);
      window.setTimeout(() => {
        playing = false;
        setPlayButtonState(false);
      }, 4 * 480 + 400);
    }
  });

  document.querySelectorAll(".option-card").forEach((card, index) => {
    card.querySelector(".mini-play").addEventListener("click", () => {
      if (playing || activeGame !== "rhythm") return;
      resetOptionStates();
      card.classList.add("is-playing");
      playRhythm(rhythmRounds[round].options[index], () => card.classList.remove("is-playing"));
    });
    card.querySelector(".mini-choose").addEventListener("click", () => chooseAnswer(index, card));
  });

  document.querySelectorAll(".sound-option").forEach((button, index) => {
    button.addEventListener("click", () => {
      if (playing || answered || activeGame !== "odd") return;
      const data = oddRounds[round];
      const frequency = index === data.correct ? data.odd : data.base;
      playSingleSound(frequency, () => {});
      // A second click on the same tile confirms the answer; this gives children time to listen.
      if (button.dataset.heard === "true") {
        chooseAnswer(index, button);
        button.dataset.heard = "false";
      } else {
        document.querySelectorAll(".sound-option").forEach((item) => { item.dataset.heard = "false"; });
        button.dataset.heard = "true";
        setFeedback(`Ты послушал(а) вариант ${String.fromCharCode(65 + index)}. Нажми на него ещё раз, чтобы выбрать.`, "");
      }
    });
  });

  nextRoundButton.addEventListener("click", () => {
    if (nextRoundButton.dataset.restart === "true") {
      nextRoundButton.dataset.restart = "false";
      score = 0;
      round = 0;
      renderRound();
      return;
    }
    startNextRound();
  });

  renderRound();
})();
