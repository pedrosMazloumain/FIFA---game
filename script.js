const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
canvas.width = 600;
canvas.height = 600;

const CENTER = 300;
const ARENA = 240;

let balls = [];
let goals = [];
let running = false;
let paused = false;
let scores = [0, 0];
let timeLeft = 60;
let maxGoals = 5;
let goalSpeedBase = 0.05;
let goalSpeed = goalSpeedBase;
let goalSpeedTarget = goalSpeedBase;
let goalText = 0;
let matchStarted = false;
let currentTeam1 = "argentina";
let currentTeam2 = "brazil";
let currentStadiumTheme = "classic";
let soundEnabled = true;
let timerInterval = null;

let stats = { shots: [0, 0], possession: [0, 0], goals: [0, 0] };
let possessionFrameCount = 0;
let frameCount = 0;

let tournamentMode = false;
let tournamentBracket = [];
let tournamentRound = 0;
let tournamentMatchIndex = 0;

let penaltyMode = false;
let penaltyScores = [0, 0];
let penaltyKicks = [0, 0];
let penaltyMaxKicks = 5;
let penaltyTurn = 0;
let penaltyActive = false;

const teams = {
  argentina:   { primary: "#75AADB", secondary: "#FFFFFF", flag: "\u{1F1E6}\u{1F1F7}", label: "Argentina",   logo: "Argentina-removebg-preview.png" },
  brazil:      { primary: "#009C3B", secondary: "#FFDF00", flag: "\u{1F1E7}\u{1F1F7}", label: "Brazil",      logo: "Brazil-removebg-preview.png" },
  france:      { primary: "#0055A4", secondary: "#EF4135", flag: "\u{1F1EB}\u{1F1F7}", label: "France",      logo: "France-removebg-preview.png" },
  germany:     { primary: "#000000", secondary: "#DD0000", flag: "\u{1F1E9}\u{1F1EA}", label: "Germany",     logo: "gremany-removebg-preview.png" },
  spain:       { primary: "#AA151B", secondary: "#F1BF00", flag: "\u{1F1EA}\u{1F1F8}", label: "Spain",       logo: "spain-removebg-preview.png" },
  italy:       { primary: "#008C45", secondary: "#FFFFFF", flag: "\u{1F1EE}\u{1F1F9}", label: "Italy",       logo: "italy-removebg-preview.png" },
  portugal:    { primary: "#046A38", secondary: "#DA291C", flag: "\u{1F1F5}\u{1F1F9}", label: "Portugal",    logo: "Portugal-removebg-preview.png" },
  england:     { primary: "#FFFFFF", secondary: "#CF142B", flag: "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}", label: "England",     logo: "England-removebg-preview.png" },
  netherlands: { primary: "#F36C21", secondary: "#21468B", flag: "\u{1F1F3}\u{1F1F1}", label: "Netherlands", logo: "netherlands-removebg-preview.png" }
};

for (let key in teams) {
  let img = new Image();
  img.src = teams[key].logo;
  teams[key].img = img;
}

let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}
function playTone(freq, duration, type, vol) {
  if (!soundEnabled) return;
  try {
    const ac = getAudioCtx();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.15, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  } catch(e) {}
}
function playGoalSound() {
  playTone(523, 0.15, "sine", 0.2);
  setTimeout(() => playTone(659, 0.15, "sine", 0.2), 100);
  setTimeout(() => playTone(784, 0.3, "sine", 0.25), 200);
  setTimeout(() => playTone(1047, 0.5, "sine", 0.2), 350);
}
function playWhistle() {
  if (!soundEnabled) return;
  try {
    const c = getAudioCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1800, c.currentTime);
    osc.frequency.linearRampToValueAtTime(2200, c.currentTime + 0.1);
    osc.frequency.linearRampToValueAtTime(1800, c.currentTime + 0.2);
    gain.gain.setValueAtTime(0.12, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.4);
    osc.connect(gain); gain.connect(c.destination);
    osc.start(); osc.stop(c.currentTime + 0.4);
  } catch(e) {}
}
function playWinSound() {
  const notes = [523, 659, 784, 1047, 784, 1047, 1319];
  notes.forEach((n, i) => setTimeout(() => playTone(n, 0.25, "sine", 0.15), i * 150));
}
function playCountdownBeep() { playTone(880, 0.15, "square", 0.1); }

class Ball {
  constructor(x, y, team, id) {
    this.x = x;
    this.y = y;
    this.radius = 26;
    this.team = team;
    this.id = id;
    this.vx = Math.random() * 6 - 3;
    this.vy = -8 - Math.random() * 2;
    this.onWall = false;
    this.scored = false;
  }

  limitSpeed() {
    let max = 16;
    let speed = Math.hypot(this.vx, this.vy);
    if (speed > max) {
      this.vx = (this.vx / speed) * max;
      this.vy = (this.vy / speed) * max;
    }
  }

  update() {
    if (paused) return;
    this.vy += 0.42;
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.992;
    this.vy *= 0.992;

    let dx = this.x - CENTER;
    let dy = this.y - CENTER;
    let distance = Math.hypot(dx, dy);

    if (distance + this.radius > ARENA) {
      let nx = dx / distance;
      let ny = dy / distance;
      this.x = CENTER + nx * (ARENA - this.radius);
      this.y = CENTER + ny * (ARENA - this.radius);
      let dot = this.vx * nx + this.vy * ny;
      let restitution = 0.72;
      let randomness = 0.9 + Math.random() * 0.2;
      this.vx = this.vx - (1 + restitution) * dot * nx * randomness;
      this.vy = this.vy - (1 + restitution) * dot * ny * randomness;
      this.onWall = true;
    } else {
      this.onWall = false;
    }
    this.limitSpeed();
  }

  draw() {
    const c = teams[this.team];
    const r = this.radius;
    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.beginPath();
    ctx.arc(r * 0.18, r * 0.22, r * 0.88, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    drawFlagOnBall(ctx, this.team, r);

    ctx.strokeStyle = "rgba(0,0,0,0.38)";
    ctx.lineWidth = 1.4;

    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r * 0.3;
      const py = Math.sin(a) * r * 0.3;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const a  = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const a2 = ((i + 0.5) / 5) * Math.PI * 2 - Math.PI / 2;
      const a3 = ((i + 1) / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
      ctx.quadraticCurveTo(
        Math.cos(a2) * r * 0.62, Math.sin(a2) * r * 0.62,
        Math.cos(a3) * r * 0.3, Math.sin(a3) * r * 0.3
      );
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
      ctx.quadraticCurveTo(
        Math.cos(a2) * r * 0.72, Math.sin(a2) * r * 0.72,
        Math.cos(a3) * r * 0.92, Math.sin(a3) * r * 0.92
      );
      ctx.stroke();
    }

    const shade = ctx.createRadialGradient(-r * 0.3, -r * 0.38, r * 0.04, 0, 0, r * 1.05);
    shade.addColorStop(0,   "rgba(255,255,255,0.55)");
    shade.addColorStop(0.3, "rgba(255,255,255,0.05)");
    shade.addColorStop(1,   "rgba(0,0,0,0.48)");
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = shade;
    ctx.fill();

    ctx.restore();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }
}

function drawFlagOnBall(ctx, team, r) {
  const d = r * 2;
  switch (team) {
    case 'argentina':
      ctx.fillStyle = "#74ACDF"; ctx.fillRect(-r, -r, d, r * 0.667);
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(-r, -r * 0.333, d, r * 0.666);
      ctx.fillStyle = "#74ACDF"; ctx.fillRect(-r, r * 0.333, d, r * 0.667);
      break;
    case 'brazil':
      ctx.fillStyle = "#009C3B"; ctx.fillRect(-r, -r, d, d);
      ctx.fillStyle = "#FFDF00";
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72); ctx.lineTo(r * 0.9, 0);
      ctx.lineTo(0, r * 0.72); ctx.lineTo(-r * 0.9, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#002776";
      ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
      break;
    case 'france':
      ctx.fillStyle = "#0055A4"; ctx.fillRect(-r, -r, d / 3, d);
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(-r + d / 3, -r, d / 3, d);
      ctx.fillStyle = "#EF4135"; ctx.fillRect(-r + 2 * d / 3, -r, d / 3, d);
      break;
    case 'germany':
      ctx.fillStyle = "#000000"; ctx.fillRect(-r, -r, d, d / 3);
      ctx.fillStyle = "#DD0000"; ctx.fillRect(-r, -r + d / 3, d, d / 3);
      ctx.fillStyle = "#FFCE00"; ctx.fillRect(-r, -r + 2 * d / 3, d, d / 3);
      break;
    case 'spain':
      ctx.fillStyle = "#AA151B"; ctx.fillRect(-r, -r, d, d * 0.25);
      ctx.fillStyle = "#F1BF00"; ctx.fillRect(-r, -r + d * 0.25, d, d * 0.5);
      ctx.fillStyle = "#AA151B"; ctx.fillRect(-r, -r + d * 0.75, d, d * 0.25);
      break;
    case 'italy':
      ctx.fillStyle = "#009246"; ctx.fillRect(-r, -r, d / 3, d);
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(-r + d / 3, -r, d / 3, d);
      ctx.fillStyle = "#CE2B37"; ctx.fillRect(-r + 2 * d / 3, -r, d / 3, d);
      break;
    case 'portugal':
      ctx.fillStyle = "#006600"; ctx.fillRect(-r, -r, d * 0.4, d);
      ctx.fillStyle = "#FF0000"; ctx.fillRect(-r + d * 0.4, -r, d * 0.6, d);
      break;
    case 'england':
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(-r, -r, d, d);
      ctx.fillStyle = "#CF142B";
      ctx.fillRect(-r, -r * 0.18, d, r * 0.36);
      ctx.fillRect(-r * 0.18, -r, r * 0.36, d);
      break;
    case 'netherlands':
      ctx.fillStyle = "#AE1C28"; ctx.fillRect(-r, -r, d, d / 3);
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(-r, -r + d / 3, d, d / 3);
      ctx.fillStyle = "#21468B"; ctx.fillRect(-r, -r + 2 * d / 3, d, d / 3);
      break;
    default:
      ctx.fillStyle = teams[team].primary; ctx.fillRect(-r, -r, d, d);
  }
}

class Goal {
  constructor(angle) {
    this.angle = angle;
  }

  update() {
    goalSpeed += (goalSpeedTarget - goalSpeed) * 0.08;
    this.angle += goalSpeed;
  }

  draw() {
    let x = CENTER + Math.cos(this.angle) * ARENA;
    let y = CENTER + Math.sin(this.angle) * ARENA;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.angle);

    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-42, -54, 84, 108);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 4.5;
    ctx.strokeRect(-42, -54, 84, 108);

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-42, -54); ctx.lineTo(-42, 54);
    ctx.moveTo(42, -54);  ctx.lineTo(42, 54);
    ctx.moveTo(-42, -54); ctx.lineTo(42, -54);
    ctx.moveTo(-42, 54);  ctx.lineTo(42, 54);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 1.25;
    for (let i = -28; i <= 28; i += 14) {
      ctx.beginPath(); ctx.moveTo(i, -50); ctx.lineTo(i, 50); ctx.stroke();
    }
    for (let j = -44; j <= 44; j += 22) {
      ctx.beginPath(); ctx.moveTo(-38, j); ctx.lineTo(38, j); ctx.stroke();
    }

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-30, -42); ctx.lineTo(-30, 42); ctx.lineTo(30, 42); ctx.lineTo(30, -42);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-24, -36); ctx.lineTo(-24, 36); ctx.lineTo(24, 36); ctx.lineTo(24, -36);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-18, -30); ctx.lineTo(-18, 30); ctx.lineTo(18, 30); ctx.lineTo(18, -30);
    ctx.stroke();

    ctx.fillStyle = "rgba(15,23,42,0.86)";
    ctx.fillRect(-28, -40, 56, 80);
    ctx.fillStyle = "rgba(148,163,184,0.24)";
    ctx.fillRect(-20, -32, 40, 64);

    ctx.strokeStyle = "rgba(248,250,252,0.9)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-28, -40); ctx.lineTo(0, -58); ctx.lineTo(28, -40);
    ctx.moveTo(-28, 40);  ctx.lineTo(0, 58);  ctx.lineTo(28, 40);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-28, -40); ctx.quadraticCurveTo(0, -24, 28, -40);
    ctx.moveTo(-28, 40);  ctx.quadraticCurveTo(0, 24, 28, 40);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 1;
    for (let i = -20; i <= 20; i += 10) {
      ctx.beginPath(); ctx.moveTo(i, -32); ctx.lineTo(i, 32); ctx.stroke();
    }

    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-28, -40); ctx.lineTo(-28, 40);
    ctx.stroke();

    ctx.restore();
  }
}

function ballCollision() {
  if (paused) return;
  let a = balls[0];
  let b = balls[1];
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let distance = Math.hypot(dx, dy);
  let minDist = a.radius + b.radius;

  if (distance < minDist && distance > 0) {
    let nx = dx / distance;
    let ny = dy / distance;
    let relVel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (relVel > 0) return;

    let restitution = 1.05;
    let randomness = 0.85 + Math.random() * 0.3;
    let impulse = -((1 + restitution) * relVel * 1.45 * randomness);
    let twist = (Math.random() - 0.5) * 0.45;
    a.vx -= impulse * nx + twist * (-ny);
    a.vy -= impulse * ny + twist * nx;
    b.vx += impulse * nx + twist * (-ny);
    b.vy += impulse * ny + twist * nx;

    let overlap = minDist - distance;
    a.x -= nx * overlap / 2;
    a.y -= ny * overlap / 2;
    b.x += nx * overlap / 2;
    b.y += ny * overlap / 2;

    a.limitSpeed();
    b.limitSpeed();
    stats.shots[0]++;
    stats.shots[1]++;
  }
}

function isBallInGoalZone(ball, goal) {
  let gx = CENTER + Math.cos(goal.angle) * ARENA;
  let gy = CENTER + Math.sin(goal.angle) * ARENA;
  let inwardX = -Math.cos(goal.angle);
  let inwardY = -Math.sin(goal.angle);
  let tangentX = -Math.sin(goal.angle);
  let tangentY = Math.cos(goal.angle);

  let dx = ball.x - gx;
  let dy = ball.y - gy;
  let depth = dx * inwardX + dy * inwardY;
  let side = Math.abs(dx * tangentX + dy * tangentY);

  return depth < 54 && side < 42;
}

function checkGoal() {
  if (paused) return;

  let scoredThisFrame = [false, false];

  goals.forEach(goal => {
    balls.forEach(ball => {
      if (isBallInGoalZone(ball, goal)) {
        if (ball.scored) return;
        if (scoredThisFrame[ball.id]) return;

        ball.scored = true;
        scoredThisFrame[ball.id] = true;
        scores[ball.id]++;
        stats.goals[ball.id]++;

        document.getElementById("sbScore1").textContent = scores[0];
        document.getElementById("sbScore2").textContent = scores[1];
        document.getElementById("sbScore1").classList.add("pop");
        document.getElementById("sbScore2").classList.add("pop");
        setTimeout(() => {
          document.getElementById("sbScore1").classList.remove("pop");
          document.getElementById("sbScore2").classList.remove("pop");
        }, 500);

        if (scores[ball.id] >= maxGoals) {
          let winKey = ball.id === 0 ? currentTeam1 : currentTeam2;
          setTimeout(() => showEndMatch(winKey), 500);
          return;
        }

        celebrateGoal(ball, goal);
      }
    });
  });

  balls.forEach(ball => {
    let inAnyGoal = goals.some(goal => isBallInGoalZone(ball, goal));
    if (!inAnyGoal) {
      ball.scored = false;
    }
  });
}

function resetKickoff() {
  balls[0].x = CENTER - 80;
  balls[0].y = CENTER;
  balls[0].vx = 4 + Math.random() * 2;
  balls[0].vy = -4 + Math.random() * 2;

  balls[1].x = CENTER + 80;
  balls[1].y = CENTER;
  balls[1].vx = -4 - Math.random() * 2;
  balls[1].vy = -4 + Math.random() * 2;

  balls[0].limitSpeed();
  balls[1].limitSpeed();
}

function celebrateGoal(ball, goal) {
  paused = true;
  goalText = 180;
  goalSpeedTarget = 0;

  let gx = CENTER + Math.cos(goal.angle) * ARENA;
  let gy = CENTER + Math.sin(goal.angle) * ARENA;
  let inwardX = -Math.cos(goal.angle);
  let inwardY = -Math.sin(goal.angle);
  let dx = ball.x - gx;
  let dy = ball.y - gy;
  let currentDepth = dx * inwardX + dy * inwardY;
  let error = 54 - currentDepth;
  ball.x += error * inwardX;
  ball.y += error * inwardY;

  balls.forEach(b => { b.vx = 0; b.vy = 0; b.scored = false; });

  playGoalSound();
  showGoalOverlay(ball.id);
  screenShake();
  launchConfetti();

  setTimeout(() => {
    hideGoalOverlay();
    resetKickoff();
    paused = false;
    goalSpeedTarget = goalSpeedBase;
  }, 3000);
}

function showGoalOverlay(teamId) {
  let key = teamId === 0 ? currentTeam1 : currentTeam2;
  let t = teams[key];
  document.getElementById("goalLogo").src = t.logo;
  document.getElementById("goalTeamName").textContent = t.flag + " " + t.label;
  document.getElementById("goalScoreDisplay").textContent = scores[0] + " : " + scores[1];
  document.getElementById("goalOverlay").classList.remove("hidden");
}
function hideGoalOverlay() {
  document.getElementById("goalOverlay").classList.add("hidden");
}

const stadiumThemes = {
  classic: { stripe1: "#3a9e52", stripe2: "#339148", border: "rgba(255,255,255,0.9)" },
  night:   { stripe1: "#1e5a30", stripe2: "#184a28", border: "rgba(150,180,255,0.6)" },
  sunset:  { stripe1: "#4a8e3a", stripe2: "#3f7e30", border: "rgba(255,200,100,0.7)" },
  neon:    { stripe1: "#2a8e52", stripe2: "#229148", border: "rgba(100,255,200,0.6)" }
};

function draw() {
  ctx.clearRect(0, 0, 600, 600);
  let theme = stadiumThemes[currentStadiumTheme] || stadiumThemes.classic;

  ctx.save();
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, ARENA, 0, Math.PI * 2);
  ctx.clip();
  const stripeW = 40;
  for (let x = CENTER - ARENA; x < CENTER + ARENA; x += stripeW) {
    ctx.fillStyle = (Math.floor((x - (CENTER - ARENA)) / stripeW) % 2 === 0)
      ? theme.stripe1 : theme.stripe2;
    ctx.fillRect(x, CENTER - ARENA, stripeW, ARENA * 2);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(CENTER, CENTER, ARENA, 0, Math.PI * 2);
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 6;
  ctx.stroke();

  if (currentStadiumTheme === "neon") {
    for (let i = 0; i < 8; i++) {
      let angle = (frameCount * 0.003 + i * Math.PI / 4) % (Math.PI * 2);
      let px = CENTER + Math.cos(angle) * (ARENA - 15);
      let py = CENTER + Math.sin(angle) * (ARENA - 15);
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = "hsla(" + ((frameCount * 2 + i * 45) % 360) + ", 100%, 70%, 0.6)";
      ctx.fill();
    }
  }

  if (currentStadiumTheme === "night") {
    for (let i = 0; i < 12; i++) {
      let a = (frameCount * 0.001 + i * Math.PI / 6) % (Math.PI * 2);
      let px = CENTER + Math.cos(a) * (ARENA - 8);
      let py = CENTER + Math.sin(a) * (ARENA - 8);
      ctx.beginPath();
      ctx.arc(px, py, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(200,220,255," + (0.3 + 0.3 * Math.sin(frameCount * 0.05 + i)) + ")";
      ctx.fill();
    }
  }

  if (matchStarted && balls.length === 2) {
    goals.forEach((g, gi) => {
      let gx = CENTER + Math.cos(g.angle) * ARENA;
      let gy = CENTER + Math.sin(g.angle) * ARENA;
      let logoKey = gi === 0 ? currentTeam1 : currentTeam2;
      let logoImg = teams[logoKey].img;
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.translate(gx, gy);
        ctx.rotate(g.angle);
        let s = 28;
        ctx.drawImage(logoImg, -s, -s - 30, s * 2, s * 2);
        ctx.restore();
      }
    });
  }

  goals.forEach(g => { g.update(); g.draw(); });
  balls.forEach(b => { b.update(); b.draw(); });

  ballCollision();
  checkGoal();

  if (matchStarted && !paused) {
    possessionFrameCount++;
    if (possessionFrameCount % 60 === 0) {
      let b0 = balls[0], b1 = balls[1];
      let d0 = Math.hypot(b0.x - CENTER, b0.y - CENTER);
      let d1 = Math.hypot(b1.x - CENTER, b1.y - CENTER);
      if (d0 < d1) { stats.possession[0]++; }
      else { stats.possession[1]++; }
    }
  }
  frameCount++;

  if (goalText > 0) {
    ctx.font = "70px Arial";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.fillText("GOAL!", CENTER, CENTER - 15);
    ctx.font = "24px Arial";
    ctx.fillText("Kickoff coming up...", CENTER, CENTER + 25);
    goalText--;
  }

  if (running) {
    requestAnimationFrame(draw);
  }
}

function endMatch(message) {
  if (!running) return;
  running = false;
  paused = true;
}

function showEndMatch(winKey) {
  running = false;
  paused = true;
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }

  let t = teams[winKey];
  document.getElementById("endLogo").src = t.logo;
  document.getElementById("endWinner").textContent = t.flag + " " + t.label + " Wins!";
  document.getElementById("endScore").textContent = scores[0] + " - " + scores[1];

  let totalPoss = stats.possession[0] + stats.possession[1];
  let p1 = totalPoss > 0 ? Math.round(stats.possession[0] / totalPoss * 100) : 50;
  let p2 = 100 - p1;
  let statsHtml = "";
  statsHtml += "Possession: " + p1 + "% - " + p2 + "%<br>";
  statsHtml += "Goals: " + stats.goals[0] + " - " + stats.goals[1] + "<br>";
  statsHtml += "Shots: " + Math.floor(stats.shots[0] / 2) + " - " + Math.floor(stats.shots[1] / 2);
  document.getElementById("endStats").innerHTML = statsHtml;

  document.getElementById("gameUI").classList.add("hidden");
  document.getElementById("endOverlay").classList.remove("hidden");

  playWinSound();
  launchConfetti();

  if (tournamentMode) {
    advanceTournament(winKey);
  }
}

function startCountdown(callback) {
  let overlay = document.getElementById("countdownOverlay");
  let numEl = document.getElementById("countdownNum");
  overlay.classList.remove("hidden");

  let count = 3;
  numEl.textContent = count;
  playCountdownBeep();

  let interval = setInterval(() => {
    count--;
    if (count > 0) {
      numEl.textContent = count;
      playCountdownBeep();
    } else if (count === 0) {
      numEl.textContent = "KICK OFF!";
      numEl.style.fontSize = "4rem";
      playWhistle();
    } else {
      clearInterval(interval);
      overlay.classList.add("hidden");
      numEl.style.fontSize = "";
      callback();
    }
  }, 1000);
}

function startGame() {
  scores = [0, 0];
  stats = { shots: [0, 0], possession: [0, 0], goals: [0, 0] };
  possessionFrameCount = 0;
  frameCount = 0;
  timeLeft = Number(document.getElementById("matchTime").value);
  maxGoals = Number(document.getElementById("maxGoals").value);
  goalSpeedBase = Number(document.getElementById("rotationSpeed").value) / 100;
  goalSpeed = goalSpeedBase;
  goalSpeedTarget = goalSpeedBase;
  currentStadiumTheme = document.getElementById("stadiumTheme").value;

  currentTeam1 = selectedTeam1;
  currentTeam2 = selectedTeam2;

  balls = [
    new Ball(200, 300, currentTeam1, 0),
    new Ball(400, 300, currentTeam2, 1)
  ];
  goals = [new Goal(0), new Goal(Math.PI)];

  let t1 = teams[currentTeam1];
  let t2 = teams[currentTeam2];

  document.getElementById("sbLogo1").src = t1.logo;
  document.getElementById("sbName1").textContent = t1.label;
  document.getElementById("sbLogo2").src = t2.logo;
  document.getElementById("sbName2").textContent = t2.label;
  document.getElementById("sbScore1").textContent = "0";
  document.getElementById("sbScore2").textContent = "0";
  document.getElementById("sbTimer").textContent = timeLeft;

  applyTheme(currentStadiumTheme);

  document.getElementById("settingsModal").classList.add("hidden");
  document.getElementById("mainMenu").classList.add("hidden");
  document.getElementById("gameUI").classList.remove("hidden");

  playWhistle();

  startCountdown(() => {
    matchStarted = true;
    running = true;
    paused = false;
    draw();

    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (running && !paused) {
        timeLeft--;
        document.getElementById("sbTimer").textContent = timeLeft;
        if (timeLeft <= 0) {
          let winKey;
          if (scores[0] > scores[1]) winKey = currentTeam1;
          else if (scores[1] > scores[0]) winKey = currentTeam2;
          else winKey = scores[0] >= scores[1] ? currentTeam1 : currentTeam2;
          showEndMatch(winKey);
        }
      }
    }, 1000);

    saveSettings();
  });
}

function applyTheme(theme) {
  document.body.classList.remove("theme-night", "theme-sunset", "theme-neon");
  if (theme === "night") document.body.classList.add("theme-night");
  else if (theme === "sunset") document.body.classList.add("theme-sunset");
  else if (theme === "neon") document.body.classList.add("theme-neon");
}

function screenShake() {
  let wrap = document.getElementById("canvasWrap");
  wrap.classList.remove("shake");
  void wrap.offsetWidth;
  wrap.classList.add("shake");
  setTimeout(() => wrap.classList.remove("shake"), 500);
}

function launchConfetti() {
  let cCanvas = document.getElementById("confettiCanvas");
  let cCtx = cCanvas.getContext("2d");
  cCanvas.width = window.innerWidth;
  cCanvas.height = window.innerHeight;
  cCanvas.classList.remove("hidden");

  let particles = [];
  let colors = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#8b5cf6", "#ec4899", "#fff"];
  for (let i = 0; i < 80; i++) {
    particles.push({
      x: Math.random() * cCanvas.width,
      y: -20 - Math.random() * 100,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 4,
      vx: (Math.random() - 0.5) * 4,
      vy: 2 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      rotV: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1
    });
  }

  function animateConfetti() {
    cCtx.clearRect(0, 0, cCanvas.width, cCanvas.height);
    let alive = false;
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.rot += p.rotV;
      p.life -= 0.008;
      if (p.life > 0 && p.y < cCanvas.height + 20) {
        alive = true;
        cCtx.save();
        cCtx.translate(p.x, p.y);
        cCtx.rotate(p.rot);
        cCtx.fillStyle = p.color;
        cCtx.globalAlpha = Math.max(0, p.life);
        cCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        cCtx.restore();
      }
    });
    if (alive) {
      requestAnimationFrame(animateConfetti);
    } else {
      cCanvas.classList.add("hidden");
    }
  }
  animateConfetti();
}

let selectedTeam1 = "argentina";
let selectedTeam2 = "brazil";

function buildTeamCards(containerId, selectedVar, onSelect) {
  let container = document.getElementById(containerId);
  container.innerHTML = "";
  let keys = Object.keys(teams);
  keys.forEach(key => {
    let t = teams[key];
    let card = document.createElement("div");
    card.className = "team-card" + (key === selectedVar ? " selected" : "");
    card.innerHTML = '<img src="' + t.logo + '" alt="' + t.label + '"><div class="team-card-name">' + t.label + '</div>';
    card.addEventListener("click", () => {
      container.querySelectorAll(".team-card").forEach(c => c.classList.remove("selected"));
      card.classList.add("selected");
      onSelect(key);
    });
    container.appendChild(card);
  });
}

function openSettings() {
  document.getElementById("mainMenu").classList.add("hidden");
  document.getElementById("settingsModal").classList.remove("hidden");
  buildTeamCards("team1Cards", selectedTeam1, (k) => { selectedTeam1 = k; });
  buildTeamCards("team2Cards", selectedTeam2, (k) => { selectedTeam2 = k; });
}

function goToMenu() {
  running = false;
  paused = false;
  matchStarted = false;
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }

  document.getElementById("gameUI").classList.add("hidden");
  document.getElementById("endOverlay").classList.add("hidden");
  document.getElementById("settingsModal").classList.add("hidden");
  document.getElementById("pauseOverlay").classList.add("hidden");
  document.getElementById("tournamentOverlay").classList.add("hidden");
  document.getElementById("penaltyOverlay").classList.add("hidden");
  document.getElementById("countdownOverlay").classList.add("hidden");
  document.getElementById("goalOverlay").classList.add("hidden");
  document.getElementById("mainMenu").classList.remove("hidden");
  document.body.classList.remove("theme-night", "theme-sunset", "theme-neon");
  tournamentMode = false;
  penaltyMode = false;
}

function togglePause() {
  if (!matchStarted || !running) return;
  if (!running && !paused) return;
  if (document.getElementById("endOverlay").classList.contains("hidden") === false) return;
  if (document.getElementById("goalOverlay").classList.contains("hidden") === false) return;

  paused = !paused;
  if (paused) {
    document.getElementById("pauseOverlay").classList.remove("hidden");
  } else {
    document.getElementById("pauseOverlay").classList.add("hidden");
  }
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  let btns = document.querySelectorAll("#soundToggle, #menuSoundBtn");
  btns.forEach(b => {
    b.textContent = soundEnabled ? "\u{1F50A}" : "\u{1F507}";
  });
  saveSettings();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
}

function saveSettings() {
  try {
    let s = {
      team1: selectedTeam1,
      team2: selectedTeam2,
      matchTime: document.getElementById("matchTime").value,
      maxGoals: document.getElementById("maxGoals").value,
      rotationSpeed: document.getElementById("rotationSpeed").value,
      stadiumTheme: document.getElementById("stadiumTheme").value,
      sound: soundEnabled
    };
    localStorage.setItem("fifaSettings", JSON.stringify(s));
  } catch(e) {}
}

function loadSettings() {
  try {
    let s = JSON.parse(localStorage.getItem("fifaSettings"));
    if (s) {
      if (s.team1 && teams[s.team1]) selectedTeam1 = s.team1;
      if (s.team2 && teams[s.team2]) selectedTeam2 = s.team2;
      if (s.matchTime) document.getElementById("matchTime").value = s.matchTime;
      if (s.maxGoals) document.getElementById("maxGoals").value = s.maxGoals;
      if (s.rotationSpeed) document.getElementById("rotationSpeed").value = s.rotationSpeed;
      if (s.stadiumTheme) document.getElementById("stadiumTheme").value = s.stadiumTheme;
      if (typeof s.sound === "boolean") {
        soundEnabled = s.sound;
        let btns = document.querySelectorAll("#soundToggle, #menuSoundBtn");
        btns.forEach(b => { b.textContent = soundEnabled ? "\u{1F50A}" : "\u{1F507}"; });
      }
    }
  } catch(e) {}
}

function startTournament() {
  let allTeams = Object.keys(teams);
  let shuffled = allTeams.sort(() => Math.random() - 0.5);
  let qf = shuffled.slice(0, 8);

  tournamentBracket = [
    { name: "Quarter Finals", matches: [
      [qf[0], qf[1]], [qf[2], qf[3]], [qf[4], qf[5]], [qf[6], qf[7]]
    ]},
    { name: "Semi Finals", matches: [[null, null], [null, null]] },
    { name: "Final", matches: [[null, null]] }
  ];
  tournamentRound = 0;
  tournamentMatchIndex = 0;
  tournamentMode = true;

  document.getElementById("mainMenu").classList.add("hidden");
  document.getElementById("tournamentOverlay").classList.remove("hidden");
  renderBracket();
}

function renderBracket() {
  let container = document.getElementById("bracketDisplay");
  container.innerHTML = "";
  tournamentBracket.forEach((round, ri) => {
    let div = document.createElement("div");
    div.className = "bracket-round";
    let title = document.createElement("div");
    title.className = "bracket-round-title";
    title.textContent = round.name;
    div.appendChild(title);

    round.matches.forEach((m, mi) => {
      let mdiv = document.createElement("div");
      mdiv.className = "bracket-match";
      if (ri === tournamentRound && mi === tournamentMatchIndex) mdiv.classList.add("current");

      let t1 = m[0] ? teams[m[0]] : null;
      let t2 = m[1] ? teams[m[1]] : null;

      let html = "";
      if (t1 && t2) {
        html += '<div class="teams">';
        html += '<img class="team-logo-sm" src="' + t1.logo + '" alt=""> ' + t1.label;
        html += ' vs ';
        html += t2.label + ' <img class="team-logo-sm" src="' + t2.logo + '" alt="">';
        html += '</div>';
      } else if (t1) {
        html += '<div class="teams">' + t1.label + ' (bye)</div>';
      } else {
        html += '<div class="teams">TBD</div>';
      }
      mdiv.innerHTML = html;
      div.appendChild(mdiv);
    });
    container.appendChild(div);
  });

  let nextBtn = document.getElementById("nextMatchBtn");
  if (tournamentRound >= tournamentBracket.length) {
    nextBtn.textContent = "Tournament Complete!";
    nextBtn.disabled = true;
  } else {
    let round = tournamentBracket[tournamentRound];
    if (round && round.matches[tournamentMatchIndex]) {
      let m = round.matches[tournamentMatchIndex];
      if (m[0] && m[1]) {
        nextBtn.textContent = "Play: " + teams[m[0]].label + " vs " + teams[m[1]].label;
        nextBtn.disabled = false;
      } else {
        nextBtn.textContent = "Skip (bye)";
        nextBtn.disabled = false;
      }
    }
  }
}

function playTournamentMatch() {
  if (tournamentRound >= tournamentBracket.length) return;

  let round = tournamentBracket[tournamentRound];
  let m = round.matches[tournamentMatchIndex];

  if (!m[0] || !m[1]) {
    advanceTournament(m[0] || m[1]);
    return;
  }

  selectedTeam1 = m[0];
  selectedTeam2 = m[1];
  document.getElementById("tournamentOverlay").classList.add("hidden");
  startGame();
}

function advanceTournament(winner) {
  let round = tournamentBracket[tournamentRound];
  let nextRoundIdx = tournamentRound + 1;
  let matchInNext = Math.floor(tournamentMatchIndex / 2);

  if (nextRoundIdx < tournamentBracket.length) {
    tournamentBracket[nextRoundIdx].matches[matchInNext][tournamentMatchIndex % 2] = winner;
  }

  tournamentMatchIndex++;
  if (tournamentMatchIndex >= round.matches.length) {
    tournamentRound++;
    tournamentMatchIndex = 0;
  }

  renderBracket();
  document.getElementById("tournamentOverlay").classList.remove("hidden");
}

function startPenaltyShootout() {
  penaltyMode = true;
  penaltyScores = [0, 0];
  penaltyKicks = [0, 0];
  penaltyTurn = 0;
  penaltyActive = true;

  selectedTeam1 = "argentina";
  selectedTeam2 = "brazil";

  openSettings();
}

function handleEndMatchForTournament() {
  if (tournamentMode) {
    let winKey;
    if (scores[0] > scores[1]) winKey = currentTeam1;
    else if (scores[1] > scores[0]) winKey = currentTeam2;
    else winKey = currentTeam1;

    advanceTournament(winKey);
  }
}

function showToast(msg) {
  let container = document.getElementById("toastContainer");
  let toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "p" || e.key === "P") togglePause();
  if (e.key === "m" || e.key === "M") toggleSound();
  if (e.key === "f" || e.key === "F") toggleFullscreen();
  if (e.key === "Escape") {
    if (!document.getElementById("pauseOverlay").classList.contains("hidden")) {
      togglePause();
    }
  }
});

document.getElementById("rotationSpeed").addEventListener("input", (e) => {
  document.getElementById("speedVal").textContent = e.target.value;
});

function init() {
  loadSettings();

  setTimeout(() => {
    document.getElementById("loadingScreen").classList.add("fade-out");
    setTimeout(() => {
      document.getElementById("loadingScreen").classList.add("hidden");
      document.getElementById("mainMenu").classList.remove("hidden");
    }, 600);
  }, 2200);

  document.getElementById("playBtn").addEventListener("click", openSettings);
  document.getElementById("tournamentBtn").addEventListener("click", startTournament);
  document.getElementById("penaltyBtn").addEventListener("click", startPenaltyShootout);
  document.getElementById("closeSettingsBtn").addEventListener("click", () => {
    document.getElementById("settingsModal").classList.add("hidden");
    document.getElementById("mainMenu").classList.remove("hidden");
  });
  document.getElementById("startMatchBtn").addEventListener("click", startGame);
  document.getElementById("pauseBtn").addEventListener("click", togglePause);
  document.getElementById("soundToggle").addEventListener("click", toggleSound);
  document.getElementById("fsBtn").addEventListener("click", toggleFullscreen);
  document.getElementById("menuSoundBtn").addEventListener("click", toggleSound);
  document.getElementById("menuFSBtn").addEventListener("click", toggleFullscreen);
  document.getElementById("resumeBtn").addEventListener("click", togglePause);
  document.getElementById("restartBtn").addEventListener("click", () => {
    document.getElementById("pauseOverlay").classList.add("hidden");
    paused = false;
    startGame();
  });
  document.getElementById("exitMenuBtn").addEventListener("click", goToMenu);
  document.getElementById("playAgainBtn").addEventListener("click", () => {
    document.getElementById("endOverlay").classList.add("hidden");
    if (tournamentMode) {
      document.getElementById("tournamentOverlay").classList.remove("hidden");
    } else {
      startGame();
    }
  });
  document.getElementById("backMenuBtn").addEventListener("click", goToMenu);
  document.getElementById("nextMatchBtn").addEventListener("click", playTournamentMatch);
  document.getElementById("exitTournamentBtn").addEventListener("click", goToMenu);

  let btns = document.querySelectorAll("#soundToggle, #menuSoundBtn");
  btns.forEach(b => { b.textContent = soundEnabled ? "\u{1F50A}" : "\u{1F507}"; });
}

init();
