from pathlib import Path

content = '''const canvas = document.getElementById("gameCanvas");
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

const teams = {
  argentina: { primary: "#75AADB", secondary: "#FFFFFF", flag: "🇦🇷", label: "Argentina" },
  brazil: { primary: "#009C3B", secondary: "#FFDF00", flag: "🇧🇷", label: "Brazil" },
  france: { primary: "#0055A4", secondary: "#EF4135", flag: "🇫🇷", label: "France" },
  germany: { primary: "#000000", secondary: "#DD0000", flag: "🇩🇪", label: "Germany" },
  spain: { primary: "#AA151B", secondary: "#F1BF00", flag: "🇪🇸", label: "Spain" },
  italy: { primary: "#008C45", secondary: "#FFFFFF", flag: "🇮🇹", label: "Italy" },
  portugal: { primary: "#046A38", secondary: "#DA291C", flag: "🇵🇹", label: "Portugal" },
  england: { primary: "#FFFFFF", secondary: "#CF142B", flag: "🏴", label: "England" },
  netherlands: { primary: "#F36C21", secondary: "#21468B", flag: "🇳🇱", label: "Netherlands" }
};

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

    this.vy += 0.25;
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.995;
    this.vy *= 0.998;

    let dx = this.x - CENTER;
    let dy = this.y - CENTER;
    let distance = Math.hypot(dx, dy);

    if (distance + this.radius > ARENA) {
      let nx = dx / distance;
      let ny = dy / distance;
      this.x = CENTER + nx * (ARENA - this.radius);
      this.y = CENTER + ny * (ARENA - this.radius);
      let dot = this.vx * nx + this.vy * ny;
      let restitution = 0.82;
      this.vx = this.vx - (1 + restitution) * dot * nx;
      this.vy = this.vy - (1 + restitution) * dot * ny;
      this.vx *= 0.9;
      this.vy *= 0.9;
      this.onWall = true;
    } else {
      this.onWall = false;
    }

    this.limitSpeed();
  }

  draw() {
    let c = teams[this.team];
    let gradient = ctx.createRadialGradient(this.x - 12, this.y - 12, 8, this.x, this.y, this.radius);
    gradient.addColorStop(0.1, "#ffffff");
    gradient.addColorStop(0.4, c.primary);
    gradient.addColorStop(1, "#111");

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = c.secondary;
    ctx.stroke();

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.moveTo(0, -12);
    for (let i = 1; i < 6; i++) {
      let angle = i * Math.PI * 2 / 5 - Math.PI / 2;
      ctx.lineTo(12 * Math.cos(angle), 12 * Math.sin(angle));
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    ctx.font = "22px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "black";
    ctx.fillText(c.flag, this.x, this.y + 2);

    ctx.beginPath();
    ctx.arc(this.x - 10, this.y - 10, 5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fill();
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
    ctx.fillStyle = "white";
    ctx.fillRect(-35, -45, 70, 90);
    ctx.fillStyle = "rgba(0,0,0,.5)";
    ctx.fillRect(-25, -35, 50, 70);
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

    let restitution = 0.88;
    let impulse = -(1 + restitution) * relVel / 2;
    a.vx -= impulse * nx;
    a.vy -= impulse * ny;
    b.vx += impulse * nx;
    b.vy += impulse * ny;

    let overlap = minDist - distance;
    a.x -= nx * overlap / 2;
    a.y -= ny * overlap / 2;
    b.x += nx * overlap / 2;
    b.y += ny * overlap / 2;

    a.limitSpeed();
    b.limitSpeed();
  }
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

function checkGoal() {
  if (paused) return;

  goals.forEach(goal => {
    let gx = CENTER + Math.cos(goal.angle) * ARENA;
    let gy = CENTER + Math.sin(goal.angle) * ARENA;

    balls.forEach(ball => {
      let distance = Math.hypot(ball.x - gx, ball.y - gy);

      if (distance < 45) {
        scores[ball.id]++;
        document.getElementById("score1").innerHTML = scores[0];
        document.getElementById("score2").innerHTML = scores[1];
        celebrateGoal(ball);
      }
    });
  });
}

function celebrateGoal(ball) {
  paused = true;
  goalText = 120;
  goalSpeedTarget = 0;
  document.getElementById("message").innerHTML = "⚽ GOAL!";

  balls.forEach(b => {
    b.vx = 0;
    b.vy = 0;
  });

  setTimeout(() => {
    resetKickoff();
    document.getElementById("message").innerHTML = "";
    paused = false;
    goalSpeedTarget = goalSpeedBase;
  }, 1800);
}

function draw() {
  ctx.clearRect(0, 0, 600, 600);

  ctx.beginPath();
  ctx.arc(CENTER, CENTER, ARENA, 0, Math.PI * 2);
  ctx.strokeStyle = "white";
  ctx.lineWidth = 6;
  ctx.stroke();

  goals.forEach(g => {
    g.update();
    g.draw();
  });

  balls.forEach(b => {
    b.update();
    b.draw();
  });

  ballCollision();
  checkGoal();

  if (goalText > 0) {
    ctx.font = "70px Arial";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.fillText("⚽ GOAL!", CENTER, CENTER - 15);
    ctx.font = "24px Arial";
    ctx.fillText("Kickoff coming up...", CENTER, CENTER + 25);
    goalText--;
  }

  if (running) {
    requestAnimationFrame(draw);
  }
}

function startGame() {
  scores = [0, 0];
  timeLeft = Number(document.getElementById("matchTime").value);
  maxGoals = Number(document.getElementById("maxGoals").value);
  goalSpeedBase = Number(document.getElementById("rotationSpeed").value) / 100;
  goalSpeed = goalSpeedBase;
  goalSpeedTarget = goalSpeedBase;

  let select1 = document.getElementById("team1");
  let select2 = document.getElementById("team2");

  let team1Label = teams[select1.value].label;
  let team2Label = teams[select2.value].label;
  let team1Flag = teams[select1.value].flag;
  let team2Flag = teams[select2.value].flag;

  document.getElementById("teamName1").innerHTML = `${team1Flag} ${team1Label}`;
  document.getElementById("teamName2").innerHTML = `${team2Flag} ${team2Label}`;

  balls = [
    new Ball(200, 300, select1.value, 0),
    new Ball(400, 300, select2.value, 1)
  ];

  goals = [new Goal(0), new Goal(Math.PI)];

  document.getElementById("score1").innerHTML = 0;
  document.getElementById("score2").innerHTML = 0;
  document.getElementById("timer").innerHTML = timeLeft;
  document.getElementById("message").innerHTML = "READY!";

  running = true;
  paused = false;
  draw();
}

document.getElementById("startBtn").onclick = startGame;

setInterval(() => {
  if (running && !paused) {
    timeLeft--;
    document.getElementById("timer").innerHTML = timeLeft;

    if (timeLeft <= 0) {
      running = false;
      document.getElementById("message").innerHTML = "🏆 MATCH FINISHED";
    }
  }
}, 1000);
'''

output = Path(r'c:\Users\FirstTek\Desktop\fifa game\script.js')
output.write_text(content, encoding='utf-8')
print('wrote', output)
