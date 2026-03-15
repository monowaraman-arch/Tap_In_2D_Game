const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const stageEl = document.getElementById("stage");
const playButton = document.getElementById("play-button");
const replayButton = document.getElementById("replay-button");
const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("high-score");
const missesEl = document.getElementById("misses");
const resultBannerEl = document.getElementById("result-banner");
const replayTitleEl = document.getElementById("replay-title");
const replayTextEl = document.getElementById("replay-text");

const HIGH_SCORE_KEY = "tap-in-high-score";

const SCENE = {
  START: "start",
  PLAYING: "playing",
  GAME_OVER: "gameover",
};

const world = {
  width: canvas.width,
  height: canvas.height,
  horizonY: 372,
  goal: {
    x: 288,
    y: 240,
    width: 704,
    height: 254,
    depth: 48,
  },
  shotSpot: {
    x: canvas.width / 2,
    y: 624,
  },
  player: {
    x: 446,
    y: 658,
  },
};

const game = {
  scene: SCENE.START,
  score: 0,
  highScore: Number(localStorage.getItem(HIGH_SCORE_KEY) || 12),
  misses: 0,
  maxMisses: 3,
  difficulty: 1,
  lastTime: 0,
  shotActive: false,
  shotCooldown: 0,
  bannerTimer: 0,
  kickPose: 0,
  flash: 0,
};

const keeper = {
  x: canvas.width / 2,
  y: 418,
  direction: 1,
  baseSpeed: 295,
  feintCooldown: 1.2,
  feintTimer: 0,
  diveX: 0,
  diveY: 0,
  stretch: 1,
  holdDive: 0,
  grabSide: 0,
};

const ball = {
  x: world.shotSpot.x,
  y: world.shotSpot.y,
  radius: 34,
  scale: 1,
  vx: 0,
  vy: 0,
  targetX: world.shotSpot.x,
  targetY: world.shotSpot.y,
  inHands: false,
};

const audio = {
  ctx: null,
  master: null,
  musicTimer: null,
  musicStep: 0,
};

function seededRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

const crowd = (() => {
  const random = seededRandom(19);
  const colors = ["#fcf7ef", "#ef8c63", "#d4555d", "#2f5bab", "#163b7a", "#88a8e8"];
  const left = [];
  const right = [];

  for (let i = 0; i < 320; i += 1) {
    left.push({
      x: 18 + random() * 520,
      y: 252 + random() * 172,
      r: 4 + random() * 8,
      color: colors[Math.floor(random() * colors.length)],
      alpha: 0.5 + random() * 0.4,
    });

    right.push({
      x: 744 + random() * 518,
      y: 252 + random() * 172,
      r: 4 + random() * 8,
      color: colors[Math.floor(random() * colors.length)],
      alpha: 0.5 + random() * 0.4,
    });
  }

  return { left, right };
})();

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function syncHud() {
  scoreEl.textContent = String(game.score);
  highScoreEl.textContent = String(game.highScore);
  missesEl.textContent = `${game.misses}/${game.maxMisses}`;
}

function setScene(scene) {
  game.scene = scene;
  stageEl.dataset.scene = scene;
}

function showBanner(html, duration) {
  resultBannerEl.innerHTML = html;
  resultBannerEl.classList.add("visible");
  game.bannerTimer = duration;
}

function hideBanner() {
  resultBannerEl.classList.remove("visible");
}

function updateReplayCard() {
  replayTitleEl.textContent = game.score > 0 ? "Final Whistle" : "Goalkeeper Wins";
  replayTextEl.textContent = `Score ${game.score}. High score ${game.highScore}. The keeper stopped you ${game.misses} time${game.misses === 1 ? "" : "s"}.`;
}

function resetBall() {
  ball.x = world.shotSpot.x;
  ball.y = world.shotSpot.y;
  ball.scale = 1;
  ball.vx = 0;
  ball.vy = 0;
  ball.targetX = world.shotSpot.x;
  ball.targetY = world.shotSpot.y;
  ball.inHands = false;
  game.shotActive = false;
}

function resetKeeperAnimation() {
  keeper.diveX = 0;
  keeper.diveY = 0;
  keeper.stretch = 1;
  keeper.holdDive = 0;
  keeper.grabSide = 0;
}

function prepareRound() {
  resetBall();
  resetKeeperAnimation();
  game.shotCooldown = 0;
  game.kickPose = 0;
  hideBanner();
  game.bannerTimer = 0;
  setScene(SCENE.PLAYING);
}

function saveHighScore() {
  if (game.score > game.highScore) {
    game.highScore = game.score;
    localStorage.setItem(HIGH_SCORE_KEY, String(game.highScore));
  }
}

function startMatch() {
  unlockAudio();
  startMusicLoop();
  playButtonSound();

  game.score = 0;
  game.misses = 0;
  game.difficulty = 1;
  game.flash = 0;
  keeper.x = canvas.width / 2;
  keeper.direction = 1;
  keeper.feintCooldown = 1.1;
  keeper.feintTimer = 0;
  syncHud();
  prepareRound();
}

function finishMatch() {
  game.shotCooldown = 0;
  hideBanner();
  game.bannerTimer = 0;
  updateReplayCard();
  setScene(SCENE.GAME_OVER);
}

function initAudio() {
  if (audio.ctx) {
    return;
  }

  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) {
    return;
  }

  audio.ctx = new AudioContextCtor();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.12;
  audio.master.connect(audio.ctx.destination);
}

function unlockAudio() {
  initAudio();
  if (audio.ctx && audio.ctx.state === "suspended") {
    audio.ctx.resume();
  }
}

function playTone(frequency, duration, options = {}) {
  if (!audio.ctx || !audio.master) {
    return;
  }

  const oscillator = audio.ctx.createOscillator();
  const gainNode = audio.ctx.createGain();
  const start = audio.ctx.currentTime + (options.delay || 0);
  const endFrequency = options.endFrequency || frequency;
  const volume = options.volume || 0.1;

  oscillator.type = options.type || "sine";
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.linearRampToValueAtTime(endFrequency, start + duration);

  gainNode.gain.setValueAtTime(0.0001, start);
  gainNode.gain.linearRampToValueAtTime(volume, start + 0.02);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gainNode);
  gainNode.connect(audio.master);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function playButtonSound() {
  playTone(440, 0.08, { type: "triangle", volume: 0.08 });
  playTone(660, 0.1, { type: "triangle", delay: 0.05, volume: 0.07 });
}

function playGoalSound() {
  playTone(440, 0.1, { type: "triangle", volume: 0.07 });
  playTone(554, 0.12, { type: "triangle", delay: 0.05, volume: 0.08 });
  playTone(740, 0.25, { type: "sine", delay: 0.1, volume: 0.08 });
  playTone(220, 0.4, { type: "sine", delay: 0.08, endFrequency: 180, volume: 0.025 });
}

function playSaveSound() {
  playTone(190, 0.11, { type: "square", volume: 0.055, endFrequency: 124 });
  playTone(115, 0.17, { type: "triangle", delay: 0.04, volume: 0.055, endFrequency: 82 });
}

function startMusicLoop() {
  if (!audio.ctx || audio.musicTimer) {
    return;
  }

  const phrases = [
    [392, 440, 494, 440, 392, 330, 294, 330],
    [392, 440, 523, 494, 392, 330, 349, 330],
  ];

  const playPhrase = () => {
    const phrase = phrases[audio.musicStep % phrases.length];
    audio.musicStep += 1;

    phrase.forEach((note, index) => {
      playTone(note, 0.18, {
        type: "triangle",
        delay: index * 0.2,
        volume: 0.018,
      });

      if (index % 2 === 0) {
        playTone(note / 2, 0.16, {
          type: "sine",
          delay: index * 0.2,
          volume: 0.012,
        });
      }
    });
  };

  playPhrase();
  audio.musicTimer = window.setInterval(playPhrase, 1600);
}

function shootAt(targetX, targetY) {
  if (game.scene !== SCENE.PLAYING || game.shotActive || game.shotCooldown > 0) {
    return;
  }

  unlockAudio();

  const edgeMargin = 44 + Math.min((game.difficulty - 1) * 6, 28);
  const clampedX = clamp(targetX, world.goal.x + edgeMargin, world.goal.x + world.goal.width - edgeMargin);
  const heightRatio = clamp((targetY - world.goal.y) / world.goal.height, 0.14, 0.88);
  const finalY = world.goal.y + world.goal.height * heightRatio;
  const dx = clampedX - world.shotSpot.x;
  const dy = finalY - world.shotSpot.y;
  const distance = Math.hypot(dx, dy) || 1;
  const speed = 1180 + game.difficulty * 34;

  ball.x = world.shotSpot.x;
  ball.y = world.shotSpot.y;
  ball.targetX = clampedX;
  ball.targetY = finalY;
  ball.vx = (dx / distance) * speed;
  ball.vy = (dy / distance) * speed;
  ball.inHands = false;
  game.shotActive = true;
  game.kickPose = 0.24;
}

function startKeeperSavePose() {
  const side = ball.x < keeper.x - 22 ? -1 : ball.x > keeper.x + 22 ? 1 : 0;
  const wideDive = Math.random() > 0.5;

  keeper.diveX = side * (wideDive ? 52 : 34);
  keeper.diveY = side === 0 ? -6 : 10;
  keeper.stretch = side === 0 ? 1.08 : 1.14;
  keeper.holdDive = 0.34;
  keeper.grabSide = side;
}

function onGoal() {
  game.shotActive = false;
  game.score += 1;
  game.difficulty += 0.18;
  game.flash = 0.34;
  saveHighScore();
  syncHud();
  showBanner('GOAL! <span class="accent">(+1)</span>', 0.4);
  playGoalSound();
  resetBall();
}

function onSave() {
  game.shotActive = false;
  game.misses += 1;
  game.difficulty += 0.1;
  game.flash = -0.34;
  startKeeperSavePose();
  ball.inHands = true;
  game.shotCooldown = 0.65;
  syncHud();
  showBanner('SAVE! <span class="accent">(+0)</span>', 0.65);
  playSaveSound();
}

function keeperHitbox() {
  const reach = 96 + Math.min((game.difficulty - 1) * 10, 42);
  return {
    x: keeper.x - reach + keeper.diveX * 0.35,
    y: keeper.y - 84 + keeper.diveY * 0.2,
    width: reach * 2,
    height: 214 * keeper.stretch,
  };
}

function doesBallHitKeeper() {
  const box = keeperHitbox();
  const nearestX = clamp(ball.x, box.x, box.x + box.width);
  const nearestY = clamp(ball.y, box.y, box.y + box.height);
  const dx = ball.x - nearestX;
  const dy = ball.y - nearestY;

  return (dx * dx) + (dy * dy) <= (ball.radius * ball.scale) ** 2;
}

function updateKeeper(dt) {
  const canMove = game.scene === SCENE.START || game.scene === SCENE.PLAYING;
  const leftBound = world.goal.x + 110;
  const rightBound = world.goal.x + world.goal.width - 110;

  if (canMove && game.shotCooldown === 0) {
    keeper.feintCooldown -= dt;

    if (game.scene === SCENE.PLAYING && keeper.feintCooldown <= 0) {
      const feintChance = 0.18 + Math.min((game.difficulty - 1) * 0.035, 0.2);
      if (Math.random() < feintChance) {
        keeper.feintTimer = 0.16 + Math.random() * 0.1;
        keeper.direction *= -1;
      }
      keeper.feintCooldown = 0.95 + Math.random() * 1.2;
    }

    if (keeper.feintTimer > 0) {
      keeper.feintTimer = Math.max(0, keeper.feintTimer - dt);
      if (keeper.feintTimer === 0) {
        keeper.direction *= -1;
      }
    }

    const speedFactor = game.scene === SCENE.START ? 0.9 : game.difficulty;
    keeper.x += keeper.direction * keeper.baseSpeed * speedFactor * dt;

    if (keeper.x <= leftBound) {
      keeper.x = leftBound;
      keeper.direction = 1;
    } else if (keeper.x >= rightBound) {
      keeper.x = rightBound;
      keeper.direction = -1;
    }
  }

  if (keeper.holdDive > 0) {
    keeper.holdDive = Math.max(0, keeper.holdDive - dt);
  } else {
    keeper.diveX += (0 - keeper.diveX) * Math.min(1, dt * 12);
    keeper.diveY += (0 - keeper.diveY) * Math.min(1, dt * 12);
    keeper.stretch += (1 - keeper.stretch) * Math.min(1, dt * 12);
  }
}

function updateBall(dt) {
  if (!game.shotActive) {
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const travel = clamp((world.shotSpot.y - ball.y) / (world.shotSpot.y - world.goal.y), 0, 1);
  ball.scale = 1 - travel * 0.55;

  if (doesBallHitKeeper()) {
    onSave();
    return;
  }

  if (ball.y <= ball.targetY) {
    ball.x = ball.targetX;
    ball.y = ball.targetY;
    onGoal();
  }
}

function updateState(dt) {
  if (game.kickPose > 0) {
    game.kickPose = Math.max(0, game.kickPose - dt);
  }

  if (game.flash > 0) {
    game.flash = Math.max(0, game.flash - dt);
  } else if (game.flash < 0) {
    game.flash = Math.min(0, game.flash + dt);
  }

  if (game.bannerTimer > 0) {
    game.bannerTimer = Math.max(0, game.bannerTimer - dt);
    if (game.bannerTimer === 0) {
      hideBanner();
    }
  }

  if (game.shotCooldown > 0) {
    game.shotCooldown = Math.max(0, game.shotCooldown - dt);
    if (game.shotCooldown === 0) {
      if (game.misses >= game.maxMisses) {
        finishMatch();
      } else {
        prepareRound();
      }
    }
  }
}

function roundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCloud(x, y, scale) {
  ctx.fillStyle = "rgba(227, 240, 255, 0.42)";
  ctx.beginPath();
  ctx.ellipse(x, y, 76 * scale, 28 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 58 * scale, y + 8 * scale, 64 * scale, 24 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 52 * scale, y + 6 * scale, 62 * scale, 24 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawStands() {
  const standGradient = ctx.createLinearGradient(0, 206, 0, world.horizonY + 60);
  standGradient.addColorStop(0, "#5178c7");
  standGradient.addColorStop(1, "#22539b");

  ctx.fillStyle = standGradient;
  ctx.beginPath();
  ctx.moveTo(0, 226);
  ctx.lineTo(360, 290);
  ctx.lineTo(360, 438);
  ctx.lineTo(0, 428);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(canvas.width, 226);
  ctx.lineTo(920, 290);
  ctx.lineTo(920, 438);
  ctx.lineTo(canvas.width, 428);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(187, 216, 255, 0.74)";
  ctx.lineWidth = 6;
  for (let i = 0; i < 7; i += 1) {
    const leftX = 40 + i * 96;
    const rightX = canvas.width - 40 - i * 96;

    ctx.beginPath();
    ctx.moveTo(leftX, 260);
    ctx.lineTo(leftX, 344);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(rightX, 260);
    ctx.lineTo(rightX, 344);
    ctx.stroke();
  }

  crowd.left.forEach((fan) => {
    ctx.globalAlpha = fan.alpha;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y, fan.r, 0, Math.PI * 2);
    ctx.fill();
  });

  crowd.right.forEach((fan) => {
    ctx.globalAlpha = fan.alpha;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y, fan.r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.globalAlpha = 1;
}

function drawField() {
  const sky = ctx.createLinearGradient(0, 0, 0, world.horizonY + 30);
  sky.addColorStop(0, "#4f82f7");
  sky.addColorStop(0.68, "#83c8ff");
  sky.addColorStop(1, "#a0defb");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawCloud(98, 170, 1.28);
  drawCloud(1192, 168, 1.46);
  drawStands();

  ctx.fillStyle = "#46ad50";
  ctx.fillRect(0, world.horizonY, canvas.width, canvas.height - world.horizonY);

  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(104, 197, 88, 0.88)" : "rgba(61, 163, 74, 0.88)";
    ctx.beginPath();
    ctx.moveTo((canvas.width / 8) * i, world.horizonY);
    ctx.lineTo((canvas.width / 8) * (i + 1), world.horizonY);
    ctx.lineTo((canvas.width / 8) * (i + 0.86), canvas.height);
    ctx.lineTo((canvas.width / 8) * (i - 0.05), canvas.height);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = 6;

  ctx.beginPath();
  ctx.moveTo(0, 488);
  ctx.lineTo(canvas.width, 488);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(canvas.width, 560);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(world.shotSpot.x, world.shotSpot.y - 18, 110, Math.PI, 0, false);
  ctx.stroke();
}

function drawGoal() {
  const { x, y, width, height, depth } = world.goal;

  ctx.strokeStyle = "rgba(232, 234, 239, 0.98)";
  ctx.lineWidth = 13;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(x - depth, y + 24);
  ctx.lineTo(x, y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width + depth, y + 24);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + height);
  ctx.lineTo(x + width, y + height);
  ctx.lineTo(x + width, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x - depth, y + 24);
  ctx.lineTo(x - depth, y + height + 26);
  ctx.lineTo(x, y + height);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + width + depth, y + 24);
  ctx.lineTo(x + width + depth, y + height + 26);
  ctx.lineTo(x + width, y + height);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.58)";
  ctx.lineWidth = 3;

  for (let i = 0; i <= 10; i += 1) {
    const progress = i / 10;
    const frontX = x + width * progress;
    const backX = x - depth + (width + depth * 2) * progress;

    ctx.beginPath();
    ctx.moveTo(frontX, y);
    ctx.lineTo(backX, y + 24);
    ctx.lineTo(backX, y + height + 24);
    ctx.lineTo(frontX, y + height);
    ctx.stroke();
  }

  for (let i = 0; i <= 6; i += 1) {
    const frontY = y + (height / 6) * i;
    const backY = y + 24 + (height / 6) * i;
    ctx.beginPath();
    ctx.moveTo(x, frontY);
    ctx.lineTo(x - depth, backY);
    ctx.moveTo(x + width, frontY);
    ctx.lineTo(x + width + depth, backY);
    ctx.moveTo(x, frontY);
    ctx.lineTo(x + width, frontY);
    ctx.stroke();
  }
}

function getKeeperPose() {
  const sway = game.scene === SCENE.START || game.scene === SCENE.PLAYING
    ? Math.sin(performance.now() / 140) * 5
    : 0;

  return {
    x: keeper.x + keeper.diveX,
    y: keeper.y + sway + keeper.diveY,
    stretch: keeper.stretch,
  };
}

function getHeldBallPosition(pose) {
  const gripX = keeper.grabSide === 0 ? 0 : keeper.grabSide * 104;
  const gripY = keeper.grabSide === 0 ? 18 : 30;

  return {
    x: pose.x + gripX,
    y: pose.y + gripY,
  };
}

function drawKeeper() {
  const pose = getKeeperPose();
  const px = pose.x;
  const py = pose.y;
  const stretch = pose.stretch;

  ctx.fillStyle = "rgba(10, 63, 30, 0.24)";
  ctx.beginPath();
  ctx.ellipse(px, py + 156, 130, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffd347";
  roundedRect(px - 66, py - 58, 132, 114 * stretch, 34);
  ctx.fill();

  ctx.fillStyle = "#1e53ad";
  ctx.beginPath();
  ctx.moveTo(px - 52, py + 40);
  ctx.lineTo(px + 52, py + 40);
  ctx.lineTo(px + 72, py + 110 * stretch);
  ctx.lineTo(px - 72, py + 110 * stretch);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffc58c";
  ctx.beginPath();
  ctx.arc(px, py - 92, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#12161a";
  ctx.beginPath();
  ctx.moveTo(px - 40, py - 108);
  ctx.quadraticCurveTo(px - 8, py - 140, px + 42, py - 116);
  ctx.lineTo(px + 24, py - 76);
  ctx.lineTo(px - 38, py - 78);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#7d2f2c";
  ctx.lineWidth = 16;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(px - 58, py - 24);
  ctx.lineTo(px - 134, py + 24);
  ctx.moveTo(px + 58, py - 24);
  ctx.lineTo(px + 134, py + 24);
  ctx.stroke();

  ctx.strokeStyle = "#ffc58c";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(px - 64, py - 8);
  ctx.lineTo(px - 130, py + 32);
  ctx.moveTo(px + 64, py - 8);
  ctx.lineTo(px + 130, py + 32);
  ctx.stroke();

  ctx.fillStyle = "#c63a37";
  roundedRect(px - 152, py + 8, 34, 42, 12);
  ctx.fill();
  roundedRect(px + 118, py + 8, 34, 42, 12);
  ctx.fill();

  ctx.strokeStyle = "#ffc58c";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(px - 30, py + 108);
  ctx.lineTo(px - 46, py + 180);
  ctx.moveTo(px + 30, py + 108);
  ctx.lineTo(px + 46, py + 180);
  ctx.stroke();

  ctx.strokeStyle = "#173d80";
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(px - 34, py + 108);
  ctx.lineTo(px - 58, py + 192);
  ctx.moveTo(px + 34, py + 108);
  ctx.lineTo(px + 58, py + 192);
  ctx.stroke();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(px - 58, py + 160);
  ctx.lineTo(px - 64, py + 186);
  ctx.moveTo(px + 58, py + 160);
  ctx.lineTo(px + 64, py + 186);
  ctx.stroke();

  ctx.strokeStyle = "#48161b";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(px - 64, py + 190);
  ctx.lineTo(px - 34, py + 190);
  ctx.moveTo(px + 64, py + 190);
  ctx.lineTo(px + 34, py + 190);
  ctx.stroke();
}

function drawPlayer() {
  if (game.scene === SCENE.START) {
    return;
  }

  const { x, y } = world.player;
  const lean = game.kickPose > 0 ? Math.sin((0.24 - game.kickPose) * 16) * 16 : 0;
  const kickingLeg = game.kickPose > 0 ? 28 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean * 0.004);

  ctx.fillStyle = "rgba(7, 38, 27, 0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 24, 92, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f6f8fc";
  roundedRect(-46, -170, 92, 108, 26);
  ctx.fill();

  ctx.fillStyle = "#dbe4f2";
  ctx.beginPath();
  ctx.moveTo(-46, -64);
  ctx.lineTo(46, -64);
  ctx.lineTo(68, 16);
  ctx.lineTo(-68, 16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#1c1f24";
  ctx.font = "700 26px Arial Rounded MT Bold";
  ctx.textAlign = "center";
  ctx.fillText("AMAN", 0, -126);
  ctx.fillText("7", 0, -92);

  ctx.strokeStyle = "#ced9ea";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-18, 12);
  ctx.lineTo(-24, 110);
  ctx.moveTo(18, 12);
  ctx.lineTo(22 + kickingLeg, 110);
  ctx.stroke();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(-18, 16);
  ctx.lineTo(-26, 114);
  ctx.moveTo(18, 16);
  ctx.lineTo(22 + kickingLeg, 114);
  ctx.stroke();

  ctx.strokeStyle = "#f6f8fc";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-38, -150);
  ctx.lineTo(-78, -66);
  ctx.moveTo(38, -150);
  ctx.lineTo(78, -60);
  ctx.stroke();

  ctx.strokeStyle = "#ffc38c";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-76, -64);
  ctx.lineTo(-86, -16);
  ctx.moveTo(78, -58);
  ctx.lineTo(90, -8);
  ctx.stroke();

  ctx.fillStyle = "#ffc38c";
  ctx.beginPath();
  ctx.arc(0, -202, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#12161b";
  ctx.beginPath();
  ctx.moveTo(-34, -218);
  ctx.quadraticCurveTo(0, -252, 34, -218);
  ctx.lineTo(24, -180);
  ctx.lineTo(-24, -180);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#1a1d22";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(-26, 116);
  ctx.lineTo(-2, 116);
  ctx.moveTo(24 + kickingLeg, 116);
  ctx.lineTo(50 + kickingLeg, 108);
  ctx.stroke();

  ctx.restore();
}

function drawBall() {
  const pose = getKeeperPose();
  const held = ball.inHands ? getHeldBallPosition(pose) : null;
  const renderX = held ? held.x : ball.x;
  const renderY = held ? held.y : ball.y;
  const renderScale = ball.inHands ? 0.76 : ball.scale;
  const radius = ball.radius * renderScale;

  if (!ball.inHands) {
    const shadowScale = Math.max(0.34, renderScale);
    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    ctx.beginPath();
    ctx.ellipse(renderX, world.shotSpot.y + 26, 44 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const gradient = ctx.createRadialGradient(renderX - 8, renderY - 12, 4, renderX, renderY, radius + 6);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(1, "#d7e0e8");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(renderX, renderY, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#162d3d";
  ctx.lineWidth = Math.max(2, 3 * renderScale);
  ctx.stroke();

  [
    { dx: 0, dy: -8, r: 12 },
    { dx: -18, dy: 8, r: 10 },
    { dx: 18, dy: 8, r: 10 },
  ].forEach((patch) => {
    ctx.fillStyle = "#17252f";
    ctx.beginPath();
    ctx.arc(
      renderX + patch.dx * renderScale,
      renderY + patch.dy * renderScale,
      patch.r * renderScale,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  });
}

function drawKeeperGrip() {
  if (!ball.inHands) {
    return;
  }

  const pose = getKeeperPose();
  const held = getHeldBallPosition(pose);
  const rotation = keeper.grabSide === 0 ? 0 : keeper.grabSide * 0.35;
  const gloveSpread = keeper.grabSide === 0 ? 28 : 34;

  ctx.fillStyle = "#c63a37";
  ctx.beginPath();
  ctx.ellipse(held.x - gloveSpread, held.y + 2, 20, 16, -rotation, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(held.x + gloveSpread, held.y + 2, 20, 16, rotation, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(104, 20, 28, 0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(held.x, held.y, ball.radius * 0.76, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
}

function drawFlash() {
  if (game.flash === 0) {
    return;
  }

  const alpha = Math.min(Math.abs(game.flash), 0.22);
  ctx.fillStyle = game.flash > 0 ? `rgba(255, 220, 90, ${alpha})` : `rgba(217, 58, 58, ${alpha})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawField();
  drawGoal();
  drawKeeper();
  drawPlayer();
  drawBall();
  drawKeeperGrip();
  drawFlash();
}

function loop(timestamp) {
  const dt = Math.min((timestamp - game.lastTime) / 1000 || 0, 0.03);
  game.lastTime = timestamp;

  updateKeeper(dt);
  updateBall(dt);
  updateState(dt);
  render();

  requestAnimationFrame(loop);
}

function getPointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const point = "touches" in event ? event.touches[0] : event;

  return {
    x: (point.clientX - rect.left) * scaleX,
    y: (point.clientY - rect.top) * scaleY,
  };
}

function mapTapToGoal(point) {
  const x = point.x;
  const yProgress = clamp((point.y - world.horizonY) / (world.shotSpot.y - world.horizonY), 0, 1);
  const y = world.goal.y + world.goal.height * (0.18 + yProgress * 0.68);
  return { x, y };
}

function handleCanvasTap(event) {
  event.preventDefault();

  if (game.scene !== SCENE.PLAYING) {
    return;
  }

  const point = getPointerPosition(event);
  const aim = mapTapToGoal(point);
  shootAt(aim.x, aim.y);
}

canvas.addEventListener("click", handleCanvasTap);
canvas.addEventListener("touchstart", handleCanvasTap, { passive: false });
playButton.addEventListener("click", startMatch);
replayButton.addEventListener("click", startMatch);

setScene(SCENE.START);
syncHud();
render();
requestAnimationFrame(loop);
