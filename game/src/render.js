// Derby Senja — render.js
// Satu tugas: menggambar semuanya ke canvas 2D — langit senja, tribun + penonton,
// lapangan bergaris, pemain bernomor, bola melambung, HUD, banner gol, layar
// title dan full-time. Tidak mengubah state pertandingan.

import {
  CANVAS_WIDTH, CANVAS_HEIGHT, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y,
  COLORS, TEAMS, PLAYER_RADIUS, BALL_RADIUS, makeSeededRandom,
} from './config.js';
import { formatClock, leadingTeam } from './match.js';

// Penonton tribun: titik-titik dengan warna baju acak, dibuat sekali per seed.
const crowdCache = new Map();
function crowdDots(seed) {
  if (crowdCache.has(seed)) return crowdCache.get(seed);
  const rng = makeSeededRandom(seed * 7919 + 13);
  const palette = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#ff9f1c', '#8ecae6', '#e07a5f', '#b5179e'];
  const dots = [];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 150; i++) {
      dots.push({
        x: 40 + rng() * (CANVAS_WIDTH - 80),
        y: (row === 0 ? 66 : 0) + 0, // diisi di bawah sesuai tribun
        row,
        color: palette[Math.floor(rng() * palette.length)],
        phase: rng() * Math.PI * 2,
        size: 2.5 + rng() * 2.5,
      });
    }
  }
  // Baris tribun atas (y 66..112) dan bawah (y 632..712).
  for (const d of dots) {
    d.y = d.row < 2
      ? 70 + d.row * 20 + (d.phase % 1) * 8
      : 634 + (d.row - 2) * 20 + (d.phase % 1) * 8;
    if (d.row === 1) d.y = 92 + (d.phase % 1) * 8;
    if (d.row === 2) d.y = 640 + (d.phase % 1) * 26;
  }
  crowdCache.set(seed, dots);
  return dots;
}

// Confetti gol: partikel warna-warni yang jatuh dari atas gawang.
const confettiCache = new Map();
function confettiPieces(seed) {
  if (confettiCache.has(seed)) return confettiCache.get(seed);
  const rng = makeSeededRandom(seed * 104729 + 7);
  const palette = ['#ff7a1a', '#ffd166', '#06d6a0', '#ef476f', '#ffffff', '#1d4ed8'];
  const pieces = [];
  for (let i = 0; i < 130; i++) {
    pieces.push({
      x: rng() * CANVAS_WIDTH,
      y: -rng() * 200,
      vx: (rng() - 0.5) * 40,
      vy: 90 + rng() * 130,
      size: 4 + rng() * 5,
      color: palette[Math.floor(rng() * palette.length)],
      spin: (rng() - 0.5) * 6,
      rot: rng() * Math.PI,
    });
  }
  confettiCache.set(seed, pieces);
  return pieces;
}

export function drawWorld(ctx, match) {
  drawSkyAndStands(ctx, match);
  drawPitch(ctx);
  drawPlayers(ctx, match);
  drawBall(ctx, match);
  if (match.state === 'goal') drawGoalConfetti(ctx, match);
  drawHud(ctx, match);
  if (match.state === 'title') drawTitleScreen(ctx, match);
  if (match.state === 'goal') drawGoalBanner(ctx, match);
  if (match.state === 'fulltime') drawFullTimeScreen(ctx, match);
}

function drawSkyAndStands(ctx, match) {
  // Langit senja di luar lapangan.
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, '#7a2d5e');
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Lampu sorot: empat lingkaran cahaya di sudut.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#fff7cc';
  for (const [x, y] of [[90, 40], [1190, 40], [90, 700], [1190, 700]]) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, 130);
    g.addColorStop(0, '#fff7cc');
    g.addColorStop(1, 'rgba(255,247,204,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 130, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Tribun atas dan bawah.
  for (const [y0, y1] of [[58, 118], [622, 720]]) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, COLORS.standTop);
    g.addColorStop(1, COLORS.standBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, CANVAS_WIDTH, y1 - y0);
  }

  // Penonton: titik-titik yang melompat saat gol.
  const jumping = match.state === 'goal';
  const t = match.time;
  for (const d of crowdDots(match.seed)) {
    const jump = jumping ? Math.abs(Math.sin(t * 7 + d.phase)) * 9 : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Papan iklan di pinggir lapangan.
  ctx.fillStyle = '#12233d';
  ctx.fillRect(PITCH.left - 46, PITCH.top - 14, PITCH.right - PITCH.left + 92, 10);
  ctx.fillRect(PITCH.left - 46, PITCH.bottom + 4, PITCH.right - PITCH.left + 92, 10);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DERBY SENJA  •  SENJA FC vs BULAN FC  •  MAKE.FUN', PITCH_CENTER_X, PITCH.top - 9);
  ctx.fillText('DERBY SENJA  •  SENJA FC vs BULAN FC  •  MAKE.FUN', PITCH_CENTER_X, PITCH.bottom + 9);
}

function drawPitch(ctx) {
  const { left, top, right, bottom } = PITCH;
  const w = right - left;
  const h = bottom - top;

  // Rumput belang (strip vertikal).
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.pitchLight : COLORS.pitchDark;
    ctx.fillRect(left + (w / 10) * i, top, w / 10 + 1, h);
  }

  // Garis lapangan.
  ctx.strokeStyle = COLORS.pitchLine;
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, w, h);

  // Garis tengah + lingkaran tengah + titik tengah.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, top);
  ctx.lineTo(PITCH_CENTER_X, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.pitchLine;
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Kotak penalti + kotak gawang + titik penalti + busur, kiri dan kanan.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? left : right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(x0, PITCH_CENTER_Y - 110, dir * 130, 220);
    ctx.strokeRect(x0, PITCH_CENTER_Y - 62, dir * 56, 124);
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Busur penalti.
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, PITCH_CENTER_Y, 52, side === 1 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 1 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
  }

  // Titik sudut.
  for (const [x, y] of [[left, top], [right, top], [left, bottom], [right, bottom]]) {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Gawang: bingkai + jaring di luar garis.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? left : right;
    const gx = x0 + (side === 1 ? -PITCH.goalDepth : 0);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(gx, PITCH_CENTER_Y - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, PITCH_CENTER_Y - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
    // Jaring: garis-garis tipis.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = PITCH_CENTER_Y - PITCH.goalHalf + (PITCH.goalHalf * 2 * i) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx + PITCH.goalDepth, y);
      ctx.stroke();
    }
    // Tiang.
    ctx.fillStyle = '#ffffff';
    for (const py of [PITCH_CENTER_Y - PITCH.goalHalf, PITCH_CENTER_Y + PITCH.goalHalf]) {
      ctx.beginPath();
      ctx.arc(x0, py, PITCH.postRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayers(ctx, match) {
  // Bayangan dulu, lalu pemain — agar yang di depan menutupi yang di belakang.
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayerShadow(ctx, p);
  for (const p of sorted) drawPlayer(ctx, match, p);
}

function drawPlayerShadow(ctx, p) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS * 0.85, PLAYER_RADIUS * 0.95, PLAYER_RADIUS * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, match, p) {
  const team = TEAMS[p.team];
  const isControlled = match.controlledId === p.id;

  // Lingkaran penanda pemain yang dikendalikan.
  if (isControlled && match.state === 'play') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Badan: lingkaran kostum + garis trim.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS - 1, 0, Math.PI * 2);
  ctx.stroke();
  // Kepala (bola kecil di atas badan) — figur bundar sederhana.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - PLAYER_RADIUS * 0.55, PLAYER_RADIUS * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Nomor punggung yang terbaca.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 4);

  // Indikator stamina kecil di bawah pemain (hijau -> merah saat lelah).
  const barW = 30;
  const barX = p.x - barW / 2;
  const barY = p.y + PLAYER_RADIUS + 5;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, 5);
  ctx.fillStyle = p.stamina < 30 ? '#ef4444' : p.stamina < 60 ? '#f59e0b' : '#22c55e';
  ctx.fillRect(barX, barY, barW * (p.stamina / 100), 3);

  // Nama kecil di atas pemain yang menguasai bola.
  if (p.hasBall) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(p.name, p.x, p.y - PLAYER_RADIUS - 12);
  }
}

function drawBall(ctx, match) {
  const ball = match.ball;
  // Bayangan di rumput (tetap di tanah walau bola melambung).
  const shadowScale = Math.max(0.4, 1 - ball.z / 260);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS * 0.8, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bola membesar saat di udara.
  const lift = ball.z / 260;
  const r = BALL_RADIUS * (1 + lift * 0.55);
  const bx = ball.x;
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(31,41,55,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Panel hitam + garis gerak saat cepat.
  ctx.fillStyle = COLORS.ballPanel;
  ctx.beginPath();
  ctx.arc(bx - r * 0.25, by - r * 0.2, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx + r * 0.35, by + r * 0.3, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - (ball.vx / speed) * r * 3.2, by - (ball.vy / speed) * r * 3.2);
    ctx.lineTo(bx - (ball.vx / speed) * r * 1.2, by - (ball.vy / speed) * r * 1.2);
    ctx.stroke();
  }
}

function drawGoalConfetti(ctx, match) {
  const pieces = confettiPieces(match.seed);
  const age = GOAL_AGE(match);
  for (const pc of pieces) {
    const y = pc.y + pc.vy * age + 60;
    if (y < -10 || y > CANVAS_HEIGHT + 10) continue;
    ctx.save();
    ctx.translate(pc.x + pc.vx * age, y);
    ctx.rotate(pc.rot + pc.spin * age);
    ctx.fillStyle = pc.color;
    ctx.fillRect(-pc.size / 2, -pc.size / 4, pc.size, pc.size / 2);
    ctx.restore();
  }
}

function GOAL_AGE(match) {
  // Waktu sejak gol: dari sisa goalTimer.
  return 2.4 - match.goalTimer;
}

function drawHud(ctx, match) {
  // Bilah skor atas tengah.
  ctx.fillStyle = COLORS.hudBg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 58);
  ctx.fillStyle = COLORS.hudAccent;
  ctx.fillRect(0, 58, CANVAS_WIDTH, 3);

  const cx = CANVAS_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Nama tim + skor.
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText('SENJA FC', cx - 210, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.score[0]}  -  ${match.score[1]}`, cx, 22);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText('BULAN FC', cx + 210, 22);

  // Jam pertandingan + status.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  const stateLabel = match.state === 'fulltime' ? 'FULL-TIME'
    : match.state === 'goal' ? 'GOOOL!'
    : match.state === 'title' ? 'KICKOFF' : formatClock(match.clock);
  ctx.fillText(stateLabel, cx, 46);

  // Info kiri: pencetak gol terakhir / petunjuk kontrol.
  ctx.textAlign = 'left';
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  const hint = match.state === 'play'
    ? 'WASD gerak • Klik oper • Shift tembak • Spasi sprint'
    : match.state === 'title'
      ? 'Tekan Enter untuk kickoff'
      : 'Derby Senja — 2:00, pertama ke 3 gol menang';
  ctx.fillText(hint, 16, 22);
  if (match.lastScorer && match.state !== 'title') {
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`Gol terakhir: ${match.lastScorer.name} (${TEAMS[match.lastGoalTeam].short})`, 16, 44);
  }

  // Info kanan: pencetak gol terbanyak / skor ringkas.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`Gol: ${match.scorers.map((s) => s.name).join(', ') || '—'}`, CANVAS_WIDTH - 16, 22);
  ctx.fillText(match.state === 'play' ? 'Pertandingan berjalan' : 'Derby Senja', CANVAS_WIDTH - 16, 44);
}

function drawTitleScreen(ctx, match) {
  ctx.fillStyle = 'rgba(10,6,26,0.72)';
  ctx.fillRect(0, 58, CANVAS_WIDTH, CANVAS_HEIGHT - 58);
  const cx = CANVAS_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('DERBY SENJA', cx, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Senja FC  vs  Bulan FC  •  5 lawan 5  •  2 menit, pertama ke 3 gol', cx, 268);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px sans-serif';
  const lines = [
    'WASD / panah — gerakkan pemain yang menguasai bola',
    'Klik kiri — oper ke arah kursor  •  Shift / klik kanan — tembak ke arah kursor',
    'Spasi — sprint (menguras stamina, pulih saat berjalan)',
    'Rekanmu mencari ruang, lawan menekan dan menutup jalur operan.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 330 + i * 32));

  // Tombol kickoff berdenyut.
  const pulse = 1 + Math.sin(match.time * 4) * 0.06;
  ctx.save();
  ctx.translate(cx, 500);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ff7a1a';
  roundRect(ctx, -190, -34, 380, 68, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('TEKAN ENTER — KICKOFF', 0, 1);
  ctx.restore();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px sans-serif';
  ctx.fillText('Game sepak bola top-down 5v5 — dibuat dari nol untuk Make.fun', cx, 580);
}

function drawGoalBanner(ctx, match) {
  const team = TEAMS[match.lastGoalTeam];
  const cx = CANVAS_WIDTH / 2;
  // Banner membesar di awal lalu menetap.
  const age = GOAL_AGE(match);
  const scale = age < 0.25 ? 0.6 + (age / 0.25) * 0.4 : 1;
  ctx.save();
  ctx.translate(cx, 300);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(10,6,26,0.82)';
  roundRect(ctx, -330, -58, 660, 116, 16);
  ctx.fill();
  ctx.strokeStyle = team.shirt;
  ctx.lineWidth = 4;
  roundRect(ctx, -330, -58, 660, 116, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('GOOOL!', 0, -14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`${match.lastScorer ? match.lastScorer.name : team.name} — ${team.name}  (${match.score[0]} - ${match.score[1]})`, 0, 32);
  ctx.restore();
}

function drawFullTimeScreen(ctx, match) {
  ctx.fillStyle = 'rgba(10,6,26,0.78)';
  ctx.fillRect(0, 58, CANVAS_WIDTH, CANVAS_HEIGHT - 58);
  const cx = CANVAS_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('FULL-TIME', cx, 180);

  const lead = leadingTeam(match);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${TEAMS[0].name}  ${match.score[0]} - ${match.score[1]}  ${TEAMS[1].name}`, cx, 240);
  ctx.fillStyle = lead === null ? '#e2e8f0' : TEAMS[lead].shirt;
  ctx.font = 'bold 24px sans-serif';
  const winnerText = lead === null
    ? 'Hasil imbang — Derby Senja berakhir seri!'
    : `${TEAMS[lead].name} memenangi Derby Senja!`;
  ctx.fillText(winnerText, cx, 286);

  // Daftar pencetak gol.
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px sans-serif';
  if (match.scorers.length === 0) {
    ctx.fillText('Tidak ada gol — pertahanan kedua tim terlalu rapat.', cx, 340);
  } else {
    ctx.fillText('Pencetak gol:', cx, 336);
    match.scorers.forEach((s, i) => {
      ctx.fillStyle = TEAMS[s.team].shirt;
      ctx.fillText(`${s.name} (${TEAMS[s.team].short}) — menit ${s.minute}`, cx, 368 + i * 28);
    });
  }

  const pulse = 1 + Math.sin(match.time * 4) * 0.06;
  ctx.save();
  ctx.translate(cx, 520);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ff7a1a';
  roundRect(ctx, -170, -32, 340, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('MAIN LAGI — ENTER', 0, 1);
  ctx.restore();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px sans-serif';
  ctx.fillText('Tekan Enter untuk mengulang Derby Senja dari kickoff.', cx, 600);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
