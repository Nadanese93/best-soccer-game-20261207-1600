// Derby Senja — config.js
// Satu tugas: semua angka, ukuran, warna, dan nama yang dipakai game lain.
// Tidak ada logika game di sini, hanya konstanta dan pembuat RNG ber-seed.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// Lapangan (koordinat canvas 1280x720).
export const PITCH = {
  left: 70,
  top: 118,
  right: 1210,
  bottom: 622,
  goalHalf: 56, // setengah tinggi mulut gawang
  goalDepth: 20,
  postRadius: 5,
};
export const PITCH_CENTER_X = (PITCH.left + PITCH.right) / 2;
export const PITCH_CENTER_Y = (PITCH.top + PITCH.bottom) / 2;

// Pertandingan.
export const MATCH_SECONDS = 120; // jam mundur 2:00
export const WIN_GOALS = 3; // capai 3 gol -> full-time
export const GOAL_BANNER_SECONDS = 2.4;

// Pemain dan bola.
export const PLAYER_RADIUS = 14;
export const BALL_RADIUS = 8;
export const WALK_SPEED = 165; // px/detik
export const SPRINT_SPEED = 245;
export const AI_SPEED = 158;
export const KEEPER_SPEED = 185;
export const PASS_SPEED = 520;
export const SHOT_SPEED = 760;
export const BALL_FRICTION = 0.92; // per detik (pengali kecepatan)
export const BALL_STOP_SPEED = 6;
export const DRIBBLE_OFFSET = 20; // bola di depan pembawa bola
export const TACKLE_RADIUS = 30;
export const POSSESSION_RADIUS = 24;
export const STAMINA_MAX = 100;
export const STAMINA_SPRINT_DRAIN = 34; // per detik
export const STAMINA_RECOVER = 16; // per detik saat tidak sprint
export const STAMINA_WALK_RECOVER = 8;
export const TIRED_BELOW = 30; // di bawah ini pemain melambat

// Tim.
export const TEAMS = [
  {
    id: 0,
    name: 'Senja FC',
    short: 'SEN',
    shirt: '#ff7a1a',
    shirtDark: '#d95f00',
    trim: '#ffffff',
    shorts: '#ffffff',
    socks: '#ff7a1a',
    attackDir: 1, // menyerang ke kanan
    players: [
      { name: 'Raka', number: 1, role: 'keeper' },
      { name: 'Dimas', number: 4, role: 'defender' },
      { name: 'Bima', number: 5, role: 'defender' },
      { name: 'Arga', number: 9, role: 'forward' },
      { name: 'Seno', number: 10, role: 'forward' },
    ],
  },
  {
    id: 1,
    name: 'Bulan FC',
    short: 'BUL',
    shirt: '#1d4ed8',
    shirtDark: '#123a9e',
    trim: '#ffffff',
    shorts: '#0f2a6b',
    socks: '#dbeafe',
    attackDir: -1, // menyerang ke kiri
    players: [
      { name: 'Luna', number: 1, role: 'keeper' },
      { name: 'Nara', number: 3, role: 'defender' },
      { name: 'Tara', number: 6, role: 'defender' },
      { name: 'Mira', number: 8, role: 'forward' },
      { name: 'Sari', number: 11, role: 'forward' },
    ],
  },
];

// Warna suasana senja.
export const COLORS = {
  skyTop: '#2b1a4d',
  skyBottom: '#ff8c42',
  standTop: '#3a2b52',
  standBottom: '#241a38',
  pitchLight: '#3f9e4d',
  pitchDark: '#35873f',
  pitchLine: 'rgba(255,255,255,0.92)',
  hudBg: '#160f2e',
  hudText: '#ffffff',
  hudAccent: '#ffb347',
  ball: '#ffffff',
  ballPanel: '#1f2937',
};

// RNG deterministik (mulberry32) agar scene screenshot bisa diulang.
export function makeSeededRandom(seed) {
  let a = seed >>> 0;
  return function seededRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Formasi awal (fraksi posisi relatif terhadap lapangan, dari sisi tim sendiri).
// Keeper di dekat gawang sendiri, bek di sepertiga pertama, penyerang di tengah.
export const FORMATION = {
  keeper: { x: 0.045, y: 0.5 },
  defender: [
    { x: 0.2, y: 0.28 },
    { x: 0.2, y: 0.72 },
  ],
  forward: [
    { x: 0.38, y: 0.32 },
    { x: 0.38, y: 0.68 },
  ],
};
