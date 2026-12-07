// Derby Senja — main.js
// Satu tugas: loop game + wiring — menghubungkan input, pemain, fisika,
// pertandingan, audio, dan render. Juga mode ?shot= untuk screenshot.

import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, startMatch, stepMatch } from './match.js';
import {
  updateAIPlayer, updateHumanControlled, pickControlledPlayer,
  resolvePossession, passToTeammate, shootAt,
} from './players.js';
import { stepBall } from './physics.js';
import { drawWorld } from './render.js';
import { renderShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

// Mode screenshot: render SATU frame deterministik, lalu berhenti.
// Dipakai headless Chrome untuk mengambil screenshots/ entri.
if (shot) {
  renderShot(ctx, shot, seed);
  document.title = `Derby Senja — shot ${shot} seed ${seed}`;
  // Screenshot 1280x720 murni dari canvas: sembunyikan status line di bawahnya.
  if (statusEl) statusEl.style.display = 'none';
  canvas.style.width = '1280px';
  canvas.style.height = '720px';
} else {
  startInteractiveGame();
}

function startInteractiveGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  const match = createMatch(1);
  match.controlledId = null;

  let lastTime = performance.now();
  let statusTimer = 0;

  function playSoundForEvents(events) {
    for (const event of events) {
      if (event === 'whistle') audio.whistle(false);
      else if (event === 'goal') {
        audio.cheer();
        audio.whistle(true);
      } else if (event === 'fulltime') audio.whistle(true);
      else if (event === 'kick') audio.kick(1);
      else if (event === 'post') audio.post();
    }
  }

  function updateStatus() {
    statusTimer -= 1;
    if (statusTimer > 0 || !statusEl) return;
    statusTimer = 30;
    const score = `${match.score[0]} - ${match.score[1]}`;
    if (match.state === 'title') {
      statusEl.textContent = 'Derby Senja — Senja FC vs Bulan FC. Tekan Enter untuk kickoff.';
    } else if (match.state === 'play') {
      statusEl.textContent = `Derby Senja — Senja FC ${score} Bulan FC. WASD gerak, klik oper, Shift tembak, Spasi sprint.`;
    } else if (match.state === 'goal') {
      statusEl.textContent = `GOOOL! ${match.lastScorer ? match.lastScorer.name : ''} — Senja FC ${score} Bulan FC.`;
    } else {
      statusEl.textContent = `Full-time — Senja FC ${score} Bulan FC. Tekan Enter untuk main lagi.`;
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const actions = input.consumeActions();
    if (actions.anyKey) audio.unlock();

    // Title: Enter memulai pertandingan.
    if (match.state === 'title') {
      match.time += dt;
      if (actions.enter) {
        startMatch(match);
        playSoundForEvents(match.events);
      }
      drawWorld(ctx, match);
      updateStatus();
      requestAnimationFrame(frame);
      return;
    }

    // Full-time: Enter mereset state dan memulai lagi.
    if (match.state === 'fulltime') {
      match.time += dt;
      if (actions.enter) {
        startMatch(match);
        playSoundForEvents(match.events);
      }
      drawWorld(ctx, match);
      updateStatus();
      requestAnimationFrame(frame);
      return;
    }

    // Play / goal: jalankan simulasi.
    const ball = match.ball;
    const controlled = pickControlledPlayer(match.players, 0, ball);
    match.controlledId = controlled ? controlled.id : null;

    if (match.state === 'play') {
      // Pemain manusia.
      if (controlled) {
        const dir = input.moveDirection();
        updateHumanControlled(controlled, dir, input.sprintHeld, dt);
        if (controlled.hasBall) {
          if (actions.pass) {
            const mate = passToTeammate(ball, controlled, match.players, input.mouseX, input.mouseY);
            if (mate) audio.kick(0.6);
          } else if (actions.shoot) {
            shootAt(ball, controlled, input.mouseX, input.mouseY, 1);
            audio.kick(1);
          }
        }
      }
      // Semua pemain lain dikendalikan AI.
      for (const p of match.players) {
        if (p === controlled) continue;
        updateAIPlayer(p, match.players, ball, match.rng, dt, false);
      }

      resolvePossession(match.players, ball, dt);
      let goalSide = null;
      let postHit = false;
      goalSide = stepBall(ball, dt, () => { postHit = true; });
      const events = stepMatch(match, dt, goalSide);
      if (postHit) events.push('post');
      playSoundForEvents(events);
    } else if (match.state === 'goal') {
      // Saat banner gol: pemain diam di tempat, bola berhenti, penonton melompat.
      const events = stepMatch(match, dt, null);
      playSoundForEvents(events);
    }

    drawWorld(ctx, match);
    updateStatus();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
