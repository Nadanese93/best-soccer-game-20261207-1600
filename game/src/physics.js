// Derby Senja — physics.js
// Satu tugas: fisika bola — gerak, gesekan, pantulan tiang dan garis, deteksi gol,
// serta tembakan melambung (ketinggian z). Tidak tahu skor atau giliran main.

import { PITCH, BALL_RADIUS, BALL_FRICTION, BALL_STOP_SPEED } from './config.js';

export function createBall(x, y) {
  return {
    x,
    y,
    z: 0, // ketinggian di udara; 0 = menyentuh rumput
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // pemain yang sedang menggiring, atau null saat bola bebas
    lastTouch: null, // pemain terakhir yang menyentuh bola
    spin: 0, // putaran visual untuk operan melengkung
  };
}

// Tendang bola dari (x, y) ke arah sudut `angle` dengan kecepatan `speed`.
// `lift` memberi kecepatan vertikal sehingga bola melambung (untuk tembakan).
export function kickBall(ball, angle, speed, lift = 0) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.spin = lift > 0 ? 2.2 : 0.6;
}

// Operan melengkung ringan: arah awal sedikit menyimpang, lalu diluruskan gesekan.
export function passBall(ball, fromX, fromY, angle, speed, curve = 0) {
  kickBall(ball, angle + curve, speed, 0);
  ball.x = fromX;
  ball.y = fromY;
  ball.spin = curve * 6;
}

// Satu langkah fisika. Mengembalikan 'goal-left' | 'goal-right' | null.
// `onPost` dipanggil saat bola memantul tiang (untuk bunyi).
export function stepBall(ball, dt, onPost) {
  if (ball.owner) {
    // Bola menempel pada pembawa bola; posisi diatur players.js.
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    return null;
  }

  // Ketinggian: gravitasi menarik bola kembali ke rumput.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 980 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      // Pendaratan meredam kecepatan mendatar sedikit.
      ball.vx *= 0.82;
      ball.vy *= 0.82;
    }
  }

  // Gesekan rumput (bola di udara lebih sedikit bergesekan).
  const friction = ball.z > 0 ? Math.pow(0.985, dt * 60) : Math.pow(BALL_FRICTION, dt * 60);
  ball.vx *= friction;
  ball.vy *= friction;
  if (Math.hypot(ball.vx, ball.vy) < BALL_STOP_SPEED) {
    ball.vx = 0;
    ball.vy = 0;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Tiang gawang: dua lingkaran kecil di ujung mulut gawang.
  for (const side of [-1, 1]) {
    const postX = side < 0 ? PITCH.left : PITCH.right;
    for (const postY of [PITCH.top + (PITCH.bottom - PITCH.top) / 2 - PITCH.goalHalf,
      PITCH.top + (PITCH.bottom - PITCH.top) / 2 + PITCH.goalHalf]) {
      const dx = ball.x - postX;
      const dy = ball.y - postY;
      const dist = Math.hypot(dx, dy);
      const minDist = BALL_RADIUS + PITCH.postRadius;
      if (dist > 0 && dist < minDist) {
        // Pantulkan kecepatan terhadap normal tiang.
        const nx = dx / dist;
        const ny = dy / dist;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.72;
          ball.vy *= 0.72;
        }
        ball.x = postX + nx * minDist;
        ball.y = postY + ny * minDist;
        if (onPost) onPost();
      }
    }
  }

  const midY = (PITCH.top + PITCH.bottom) / 2;
  const inMouth = Math.abs(ball.y - midY) < PITCH.goalHalf - 2;

  // Garis gawang: bola melewati garis di dalam mulut gawang = gol.
  if (ball.x < PITCH.left - 4 && inMouth) return 'goal-left';
  if (ball.x > PITCH.right + 4 && inMouth) return 'goal-right';

  // Dinding lapangan: pantul di semua sisi kecuali mulut gawang.
  if (ball.x < PITCH.left + BALL_RADIUS) {
    if (inMouth && ball.x < PITCH.left - 2) {
      // Sudah ditangani sebagai gol di atas; jangan pantulkan.
    } else {
      ball.x = PITCH.left + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.x > PITCH.right - BALL_RADIUS) {
    if (!inMouth) {
      ball.x = PITCH.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.y < PITCH.top + BALL_RADIUS) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.bottom - BALL_RADIUS) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }

  // Bola di dalam gawang (di luar garis tapi masih di mulut) diredam agar tidak lari jauh.
  if ((ball.x < PITCH.left - 4 || ball.x > PITCH.right + 4) && inMouth) {
    ball.vx *= 0.9;
    ball.vy *= 0.9;
  }
  return null;
}
