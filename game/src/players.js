// Derby Senja — players.js
// Satu tugas: pemain — pembentukan tim, stamina, AI rekan & lawan, perebutan bola,
// operan dan tembakan. Tidak tahu skor, jam, atau tampilan.

import {
  PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, TEAMS, FORMATION,
  PLAYER_RADIUS, WALK_SPEED, SPRINT_SPEED, AI_SPEED, KEEPER_SPEED,
  PASS_SPEED, SHOT_SPEED, DRIBBLE_OFFSET, TACKLE_RADIUS, POSSESSION_RADIUS,
  STAMINA_MAX, STAMINA_SPRINT_DRAIN, STAMINA_RECOVER, STAMINA_WALK_RECOVER,
  TIRED_BELOW,
} from './config.js';
import { kickBall, passBall } from './physics.js';

export function createPlayers(rng) {
  const players = [];
  for (const team of TEAMS) {
    team.players.forEach((def, i) => {
      const home = homePosition(team, def.role, i);
      players.push({
        id: `${team.id}-${i}`,
        team: team.id,
        name: def.name,
        number: def.number,
        role: def.role,
        x: home.x,
        y: home.y,
        homeX: home.x,
        homeY: home.y,
        vx: 0,
        vy: 0,
        stamina: STAMINA_MAX,
        sprinting: false,
        tired: false,
        hasBall: false,
        tackleCooldown: 0,
        decideTimer: rng() * 0.4,
        targetX: home.x,
        targetY: home.y,
        facing: team.attackDir,
      });
    });
  }
  return players;
}

// Posisi formasi: tim 0 menyerang ke kanan, tim 1 dicerminkan ke kiri.
function homePosition(team, role, index) {
  let spot;
  if (role === 'keeper') spot = FORMATION.keeper;
  else if (role === 'defender') spot = FORMATION.defender[index - 1];
  else spot = FORMATION.forward[index - 3];
  const fx = team.attackDir === 1 ? spot.x : 1 - spot.x;
  return {
    x: PITCH.left + fx * (PITCH.right - PITCH.left),
    y: PITCH.top + spot.y * (PITCH.bottom - PITCH.top),
  };
}

export function resetPositions(players, attackingTeam = 0) {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.tackleCooldown = 0;
    p.stamina = Math.max(p.stamina, 55);
  }
  // Penyerang tim yang kickoff berdiri di lingkaran tengah dekat bola.
  const kickers = players.filter((p) => p.team === attackingTeam && p.role === 'forward');
  if (kickers[0]) {
    kickers[0].x = PITCH_CENTER_X - 26 * TEAMS[attackingTeam].attackDir;
    kickers[0].y = PITCH_CENTER_Y;
  }
  if (kickers[1]) {
    kickers[1].x = PITCH_CENTER_X + 30;
    kickers[1].y = PITCH_CENTER_Y + 46;
  }
}

// Kecepatan efektif: pemain lelah (stamina rendah) bergerak lebih lambat.
export function effectiveSpeed(player, base) {
  if (player.stamina < TIRED_BELOW) return base * 0.62;
  if (player.stamina < 60) return base * 0.85;
  return base;
}

function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
  player.facing = dx >= 0 ? 1 : -1;
}

function clampToPitch(player) {
  player.x = Math.max(PITCH.left + PLAYER_RADIUS, Math.min(PITCH.right - PLAYER_RADIUS, player.x));
  player.y = Math.max(PITCH.top + PLAYER_RADIUS, Math.min(PITCH.bottom - PLAYER_RADIUS, player.y));
}

// Stamina: sprint menguras, diam/berjalan memulihkan.
export function updateStamina(player, dt, sprinting, moving) {
  player.sprinting = sprinting;
  if (sprinting && moving && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - STAMINA_SPRINT_DRAIN * dt);
  } else if (moving) {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_WALK_RECOVER * dt);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_RECOVER * dt);
  }
  player.tired = player.stamina < TIRED_BELOW;
}

// Pemain yang dikendalikan manusia: gerakkan pembawa bola (atau bek terdekat
// saat bertahan), dengan sprint bila Spasi ditekan dan stamina masih ada.
export function updateHumanControlled(player, dir, sprintHeld, dt) {
  const moving = dir.x !== 0 || dir.y !== 0;
  const wantSprint = sprintHeld && player.stamina > 1;
  const speed = effectiveSpeed(player, wantSprint ? SPRINT_SPEED : WALK_SPEED);
  if (moving) {
    player.x += dir.x * speed * dt;
    player.y += dir.y * speed * dt;
    player.vx = dir.x * speed;
    player.vy = dir.y * speed;
    player.facing = dir.x !== 0 ? Math.sign(dir.x) : player.facing;
  } else {
    player.vx = 0;
    player.vy = 0;
  }
  clampToPitch(player);
  updateStamina(player, dt, wantSprint, moving);
  return moving;
}

// Pilih pemain manusia: pembawa bola bila timnya menguasai bola, kalau tidak
// pemain terdekat dari bola (bertahan).
export function pickControlledPlayer(players, team, ball) {
  const carrier = players.find((p) => p.hasBall && p.team === team);
  if (carrier) return carrier;
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'keeper') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// Oper ke rekan paling segaris dengan arah (tx, ty) dari pembawa bola.
export function passToTeammate(ball, carrier, players, tx, ty) {
  const angle = Math.atan2(ty - carrier.y, tx - carrier.x);
  let best = null;
  let bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== carrier.team || p === carrier) continue;
    const dx = p.x - carrier.x;
    const dy = p.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const alignment = (dx * Math.cos(angle) + dy * Math.sin(angle)) / dist;
    if (alignment < 0.25) continue;
    // Utamakan yang segaris, lalu yang lebih dekat dan lebih ke depan.
    const score = alignment * 2 - dist / 900 + (p.x - carrier.x) * TEAMS[carrier.team].attackDir / 1400;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  if (!best) return null;
  const targetAngle = Math.atan2(best.y - carrier.y, best.x - carrier.x);
  const dist = Math.hypot(best.x - carrier.x, best.y - carrier.y);
  const curve = (TEAMS[carrier.team].attackDir * 0.05);
  passBall(ball, carrier.x, carrier.y, targetAngle, PASS_SPEED, curve);
  ball.lastTouch = carrier;
  carrier.hasBall = false;
  return best;
}

// Tembak ke arah (tx, ty): bola melambung (lift) dan melaju kencang.
export function shootAt(ball, shooter, tx, ty, power = 1) {
  const angle = Math.atan2(ty - shooter.y, tx - shooter.x);
  const speed = SHOT_SPEED * (0.85 + 0.3 * power);
  kickBall(ball, angle, speed, 260 + 140 * power);
  ball.lastTouch = shooter;
  shooter.hasBall = false;
  shooter.stamina = Math.max(0, shooter.stamina - 6);
}

// AI satu pemain lawan / rekan yang tidak dikendalikan manusia.
export function updateAIPlayer(player, players, ball, rng, dt, autopilot) {
  player.decideTimer -= dt;
  const team = TEAMS[player.team];
  const myGoalX = player.team === 0 ? PITCH.left : PITCH.right;
  const oppGoalX = player.team === 0 ? PITCH.right : PITCH.left;
  const goalY = PITCH_CENTER_Y;
  const ballOwnedByMe = ball.owner && ball.owner.team === player.team;
  const ballOwnedByFoe = ball.owner && ball.owner.team !== player.team;
  const iHaveBall = player.hasBall;

  // Keeper: jaga garis gawang, geser mengikuti bola, terjun saat tembakan dekat.
  if (player.role === 'keeper') {
    const guardX = myGoalX + (player.team === 0 ? 26 : -26);
    const guardY = PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.32;
    if (!ball.owner && Math.hypot(ball.x - player.x, ball.y - player.y) < 170
      && Math.hypot(ball.vx, ball.vy) > 200) {
      moveToward(player, ball.x, ball.y, KEEPER_SPEED, dt);
    } else {
      moveToward(player, guardX, guardY, KEEPER_SPEED * 0.8, dt);
    }
    clampToPitch(player);
    updateStamina(player, dt, false, false);
    return;
  }

  if (iHaveBall) {
    // Pembawa bola AI: giring ke depan, oper bila ditekan, tembak bila dekat gawang.
    const distToGoal = Math.hypot(oppGoalX - player.x, goalY - player.y);
    const presser = nearestFoe(player, players, 100);
    if (distToGoal < 230 && (!presser || rng() < 0.5)) {
      // Tembak ke sudut, dengan sedikit kesalahan arah — kadang meleset.
      const aimY = goalY + (rng() - 0.5) * 96;
      shootAt(ball, player, oppGoalX, aimY, 0.9);
      return;
    }
    if (presser && rng() < 0.55) {
      const mate = bestPassTarget(player, players);
      if (mate) {
        passToTeammate(ball, player, players, mate.x, mate.y);
        return;
      }
    }
    // Giring: maju menyerong ke ruang kosong.
    const aheadX = player.x + team.attackDir * 120;
    const aheadY = player.y + (player.y < PITCH_CENTER_Y ? 26 : -26);
    const speed = effectiveSpeed(player, AI_SPEED);
    moveToward(player, aheadX, aheadY, speed, dt);
    clampToPitch(player);
    updateStamina(player, dt, false, true);
    return;
  }

  if (ballOwnedByMe) {
    // Rekan tanpa bola: cari ruang — maju ke depan dan melebar dari pembawa bola.
    if (player.decideTimer <= 0) {
      player.decideTimer = 0.5 + rng() * 0.5;
      const carrier = ball.owner;
      const spread = player.homeY < PITCH_CENTER_Y ? -70 : 70;
      player.targetX = Math.max(PITCH.left + 40, Math.min(PITCH.right - 40,
        carrier.x + team.attackDir * (90 + rng() * 110)));
      player.targetY = Math.max(PITCH.top + 30, Math.min(PITCH.bottom - 30,
        carrier.y + spread + (rng() - 0.5) * 60));
    }
    moveToward(player, player.targetX, player.targetY, effectiveSpeed(player, AI_SPEED * 0.9), dt);
    clampToPitch(player);
    updateStamina(player, dt, false, true);
    return;
  }

  if (ballOwnedByFoe || !ball.owner) {
    // Bertahan / bola bebas: pemain terdekat mengejar bola, sisanya menutup jalur.
    const carrier = ball.owner;
    const chaseTarget = carrier || ball;
    const distToBall = Math.hypot(chaseTarget.x - player.x, chaseTarget.y - player.y);
    const mates = players.filter((p) => p.team === player.team && p.role !== 'keeper');
    const closest = mates.reduce((a, b) =>
      (Math.hypot(chaseTarget.x - a.x, chaseTarget.y - a.y)
        < Math.hypot(chaseTarget.x - b.x, chaseTarget.y - b.y) ? a : b));
    if (closest === player) {
      // Bek pengejar tercepat: sedikit lebih cepat dari pembawa bola supaya
      // giring lurus ke gawang tidak selalu berhasil — harus oper atau mengecoh.
      const speed = effectiveSpeed(player, AI_SPEED * 1.2);
      moveToward(player, chaseTarget.x, chaseTarget.y, speed, dt);
      updateStamina(player, dt, true, true);
    } else {
      // Menutup jalur operan: berdiri di antara bola dan gawang sendiri,
      // masing-masing pemain bergeser cukup jauh agar tidak menumpuk.
      const spreadY = ((player.number * 53) % 160) - 80;
      const spreadX = ((player.number % 3) - 1) * 34;
      const midX = (chaseTarget.x + myGoalX) / 2 + spreadX;
      const midY = (chaseTarget.y + PITCH_CENTER_Y) / 2 + spreadY;
      moveToward(player, midX, midY, effectiveSpeed(player, AI_SPEED * 0.8), dt);
      updateStamina(player, dt, false, true);
    }
    clampToPitch(player);
    return;
  }

  // Cadangan: kembali ke posisi formasi.
  moveToward(player, player.homeX, player.homeY, effectiveSpeed(player, AI_SPEED * 0.8), dt);
  clampToPitch(player);
  updateStamina(player, dt, false, true);
}

function nearestFoe(player, players, radius) {
  let best = null;
  let bestDist = radius;
  for (const p of players) {
    if (p.team === player.team) continue;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function bestPassTarget(player, players) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== player.team || p === player) continue;
    const dx = p.x - player.x;
    const dist = Math.hypot(dx, p.y - player.y);
    const forward = dx * TEAMS[player.team].attackDir;
    const score = forward - dist * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

// Perebutan bola tiap frame: pemain tanpa bola yang sangat dekat dengan pembawa
// bola bisa merebutnya (dengan cooldown agar tidak berulang tiap frame).
// Bola bebas diambil pemain terdekat yang menyentuhnya.
export function resolvePossession(players, ball, dt) {
  for (const p of players) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);

  if (ball.owner) {
    const carrier = ball.owner;
    // Bola mengikuti pembawa bola, sedikit di depannya.
    const dirX = carrier.vx !== 0 || carrier.vy !== 0
      ? carrier.vx / Math.max(1, Math.hypot(carrier.vx, carrier.vy))
      : carrier.facing;
    const dirY = carrier.vx !== 0 || carrier.vy !== 0
      ? carrier.vy / Math.max(1, Math.hypot(carrier.vx, carrier.vy))
      : 0;
    ball.x = carrier.x + dirX * DRIBBLE_OFFSET;
    ball.y = carrier.y + dirY * DRIBBLE_OFFSET;
    ball.z = 0;
    for (const p of players) {
      if (p.team === carrier.team || p.tackleCooldown > 0) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < TACKLE_RADIUS) {
        // Rebut! Bola berpindah ke penackle, pembawa lama kehilangan bola.
        carrier.hasBall = false;
        p.hasBall = true;
        p.tackleCooldown = 0.7;
        ball.owner = p;
        ball.lastTouch = p;
        return p;
      }
    }
    return null;
  }

  // Bola bebas: pemain terdekat dalam radius mengambilnya — tapi hanya bila
  // bola pelan dan rendah. Tembakan keras yang melambung tidak bisa ditangkap
  // di tengah jalan; ia hanya bisa diblokir sebelum dilepas (tackle) atau
  // diselamatkan kiper dari bola liar yang pelan.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (ballSpeed > 420 || ball.z > 14) return null;
  let best = null;
  let bestDist = POSSESSION_RADIUS;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best) {
    best.hasBall = true;
    ball.owner = best;
    ball.lastTouch = best;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    return best;
  }
  return null;
}
