// Derby Senja — match.js
// Satu tugas: keadaan pertandingan — jam, skor, status (title/play/goal/fulltime),
// kickoff, gol, dan restart. Tidak menggambar apa pun dan tidak memainkan suara;
// ia hanya memberi tahu pemanggil lewat event yang dikembalikan.

import {
  MATCH_SECONDS, WIN_GOALS, GOAL_BANNER_SECONDS,
  PITCH_CENTER_X, PITCH_CENTER_Y, TEAMS,
} from './config.js';
import { createBall } from './physics.js';
import { createPlayers, resetPositions } from './players.js';

export function createMatch(seed = 1) {
  // RNG lokal match (dipakai untuk variasi kecil, mis. siapa kickoff).
  let rngState = (seed * 2654435761) >>> 0;
  const rng = () => {
    rngState = (rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const match = {
    seed,
    rng,
    state: 'title', // 'title' | 'play' | 'goal' | 'fulltime'
    players: createPlayers(rng),
    ball: createBall(PITCH_CENTER_X, PITCH_CENTER_Y),
    score: [0, 0],
    clock: MATCH_SECONDS, // detik tersisa, mundur
    elapsed: 0,
    goalTimer: 0,
    lastGoalTeam: null,
    lastScorer: null,
    scorers: [], // { team, name, minute } urutan pencetak gol
    kickoffTeam: 0,
    message: '',
    events: [], // event frame ini: 'whistle' | 'kick' | 'goal' | 'fulltime' | 'post'
    time: 0, // waktu total berjalan (untuk animasi penonton)
  };
  return match;
}

export function startMatch(match) {
  match.state = 'play';
  match.score = [0, 0];
  match.clock = MATCH_SECONDS;
  match.elapsed = 0;
  match.scorers = [];
  match.lastGoalTeam = null;
  match.lastScorer = null;
  match.kickoffTeam = 0;
  resetPositions(match.players, 0);
  match.ball = createBall(PITCH_CENTER_X, PITCH_CENTER_Y);
  match.ball.owner = match.players.find((p) => p.team === 0 && p.role === 'forward');
  if (match.ball.owner) match.ball.owner.hasBall = true;
  match.events.push('whistle');
}

export function kickoffAfterGoal(match, concedingTeam) {
  match.kickoffTeam = concedingTeam;
  resetPositions(match.players, concedingTeam);
  match.ball = createBall(PITCH_CENTER_X, PITCH_CENTER_Y);
  const kicker = match.players.find((p) => p.team === concedingTeam && p.role === 'forward');
  if (kicker) {
    kicker.hasBall = true;
    match.ball.owner = kicker;
  }
  match.state = 'play';
}

// Dipanggil physics saat bola melewati garis gawang.
// `side` = 'goal-left' (gawang kiri kebobolan) atau 'goal-right'.
export function registerGoal(match, side) {
  const scoringTeam = side === 'goal-left' ? 1 : 0;
  const scorer = match.ball.lastTouch
    && match.ball.lastTouch.team === scoringTeam
    ? match.ball.lastTouch
    : match.players.find((p) => p.team === scoringTeam && p.role === 'forward');
  match.score[scoringTeam] += 1;
  match.lastGoalTeam = scoringTeam;
  match.lastScorer = scorer;
  match.scorers.push({
    team: scoringTeam,
    name: scorer ? scorer.name : TEAMS[scoringTeam].name,
    minute: Math.floor(match.elapsed / 60) + 1,
  });
  match.state = 'goal';
  match.goalTimer = GOAL_BANNER_SECONDS;
  match.events.push('goal');
}

// Satu langkah pertandingan. Mengembalikan event frame ini (lalu dikosongkan).
export function stepMatch(match, dt, goalSide) {
  match.time += dt;
  match.events.length = 0;

  if (match.state === 'goal') {
    match.goalTimer -= dt;
    if (match.goalTimer <= 0) {
      if (match.score[0] >= WIN_GOALS || match.score[1] >= WIN_GOALS) {
        endMatch(match);
      } else {
        kickoffAfterGoal(match, 1 - match.lastGoalTeam);
      }
    }
    return match.events;
  }

  if (match.state !== 'play') return match.events;

  match.elapsed += dt;
  match.clock = Math.max(0, MATCH_SECONDS - match.elapsed);

  if (goalSide) {
    registerGoal(match, goalSide);
    return match.events;
  }

  if (match.clock <= 0) {
    endMatch(match);
  }
  return match.events;
}

export function endMatch(match) {
  match.state = 'fulltime';
  match.events.push('fulltime');
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function leadingTeam(match) {
  if (match.score[0] > match.score[1]) return 0;
  if (match.score[1] > match.score[0]) return 1;
  return null;
}

export function resultText(match) {
  const lead = leadingTeam(match);
  if (lead === null) return 'Hasil imbang — Derby Senja berakhir seri!';
  return `${TEAMS[lead].name} memenangi Derby Senja!`;
}
