// Derby Senja — shots.js
// Satu tugas: adegan screenshot (?shot=start|play|goal|end&seed=N).
// Setiap adegan menjalankan SIMULASI NYATA dari world segar dengan seed tetap
// dan autopilot sederhana (semua pemain dikendalikan AI), sejumlah langkah
// tetap, lalu me-render SATU frame. Seed sama -> frame sama.

import { createMatch, startMatch, stepMatch } from './match.js';
import { updateAIPlayer, resolvePossession, passToTeammate, shootAt, pickControlledPlayer } from './players.js';
import { stepBall } from './physics.js';
import { makeSeededRandom, MATCH_SECONDS } from './config.js';
import { drawWorld } from './render.js';

// Autopilot: kendalikan SEMUA pemain lewat AI, termasuk "pemain manusia".
// Pembawa bola autopilot menggiring ke gawang lawan dan menembak dari dekat,
// supaya adegan gol dan full-time benar-benar terjadi dalam simulasi.
function autopilotStep(match, dt) {
  const rng = match.rng;
  const ball = match.ball;
  const controlled = pickControlledPlayer(match.players, 0, ball);
  match.controlledId = controlled ? controlled.id : null;

  for (const p of match.players) {
    if (p === controlled && ball.owner === p) {
      // Giring autopilot: maju ke gawang lawan, tembak bila sudah dekat.
      const oppGoalX = p.team === 0 ? 1210 : 70;
      const goalY = 370;
      const dist = Math.hypot(oppGoalX - p.x, goalY - p.y);
      if (dist < 210) {
        const aimY = goalY + (rng() - 0.5) * 96;
        shootAt(ball, p, oppGoalX, aimY, 1);
        match.events.push('kick');
      } else {
        // Giring: kejar titik di depan, dengan sedikit zig-zag deterministik.
        const tx = p.x + (p.team === 0 ? 1 : -1) * 130;
        const ty = Math.max(150, Math.min(590, p.y + Math.sin(match.time * 1.7 + p.number) * 40));
        const dx = tx - p.x;
        const dy = ty - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const speed = 175;
        p.x += (dx / d) * speed * dt;
        p.y += (dy / d) * speed * dt;
        p.vx = (dx / d) * speed;
        p.vy = (dy / d) * speed;
        p.x = Math.max(84, Math.min(1196, p.x));
        p.y = Math.max(132, Math.min(608, p.y));
        p.stamina = Math.max(40, p.stamina - 4 * dt);
      }
      continue;
    }
    if (p === controlled) {
      // Pemain manusia saat bertahan: kejar bola seperti AI.
      updateAIPlayer(p, match.players, ball, rng, dt, true);
      continue;
    }
    updateAIPlayer(p, match.players, ball, rng, dt, true);
  }

  resolvePossession(match.players, ball, dt);
  let goalSide = null;
  const postHits = [];
  goalSide = stepBall(ball, dt, () => postHits.push('post'));
  if (postHits.length > 0) match.events.push('post');
  stepMatch(match, dt, goalSide);
}

// Tembakan jarak dekat yang dipanggung (cadangan deterministik): penyerang
// Senja menembak ke sudut jauh gawang Bulan dari dalam kotak penalti, kiper
// di sisi berlawanan. Gol tetap lahir dari fisika nyata (shootAt + stepBall
// + deteksi gol), bukan skor yang ditulis langsung.
function stagedCloseShot(match) {
  const shooter = match.players.find((p) => p.team === 0 && p.role === 'forward');
  const keeper = match.players.find((p) => p.team === 1 && p.role === 'keeper');
  const ball = match.ball;
  ball.owner = null;
  shooter.hasBall = false;
  shooter.x = 1010;
  shooter.y = 400;
  shooter.vx = 0;
  shooter.vy = 0;
  ball.x = shooter.x + 22;
  ball.y = shooter.y;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  if (keeper) {
    keeper.x = 1184;
    keeper.y = 300;
  }
  shootAt(ball, shooter, 1215, 418, 1);
  for (let i = 0; i < 90 && match.state !== 'goal'; i++) {
    autopilotStep(match, 1 / 60);
  }
}
function simulate(match, steps) {
  for (let i = 0; i < steps; i++) {
    if (match.state === 'fulltime') break;
    autopilotStep(match, 1 / 60);
  }
  return match;
}

// Bangun satu adegan dan gambar ke ctx. Mengembalikan match-nya (untuk debug).
export function renderShot(ctx, shot, seed) {
  const match = createMatch(seed);
  match.controlledId = null;

  if (shot === 'start') {
    // Layar title/kickoff: world segar, belum mulai.
    match.state = 'title';
    match.time = 0.6;
    drawWorld(ctx, match);
    return match;
  }

  startMatch(match);

  if (shot === 'play') {
    // ~7 detik permainan: kedua tim sudah bergerak, bola diperebutkan.
    simulate(match, 420);
    if (match.state === 'goal') {
      // Tunggu banner selesai agar frame play menampilkan permainan, bukan banner.
      simulate(match, 200);
    }
    if (match.state === 'fulltime') startMatch(match);
    match.time = 7.4;
    drawWorld(ctx, match);
    return match;
  }

  if (shot === 'goal') {
    // Main sampai gol pertama terjadi (maks. ~40 detik simulasi), lalu bekukan
    // di tengah banner gol: penonton melompat, confetti jatuh, skor berubah.
    let steps = 0;
    while (match.state !== 'goal' && steps < 2400) {
      autopilotStep(match, 1 / 60);
      steps++;
    }
    if (match.state !== 'goal') {
      stagedCloseShot(match);
    }
    // Bekukan ~0.7 detik ke dalam banner agar banner + confetti terlihat penuh.
    if (match.state === 'goal') {
      match.goalTimer = 2.4 - 0.7;
      match.time += 0.7;
    }
    drawWorld(ctx, match);
    return match;
  }

  if (shot === 'end') {
    // Main sampai ada gol, lalu percepat jam ke akhir pertandingan.
    let steps = 0;
    while (match.state !== 'goal' && steps < 2400) {
      autopilotStep(match, 1 / 60);
      steps++;
    }
    if (match.state !== 'goal' && match.scorers.length === 0) {
      stagedCloseShot(match);
    }
    if (match.state === 'goal') {
      // Lewati banner, lanjutkan permainan sebentar.
      simulate(match, 200);
    }
    // Percepat: sisa waktu 2 detik, lalu mainkan sampai full-time.
    match.elapsed = MATCH_SECONDS - 2;
    match.clock = 2;
    let guard = 0;
    while (match.state !== 'fulltime' && guard < 600) {
      autopilotStep(match, 1 / 60);
      guard++;
    }
    match.time += 1.2;
    drawWorld(ctx, match);
    return match;
  }

  // Shot tak dikenal: tampilkan title.
  match.state = 'title';
  drawWorld(ctx, match);
  return match;
}
