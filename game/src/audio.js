// Derby Senja — audio.js
// Satu tugas: semua suara, disintesis dengan WebAudio (tanpa file audio).
// Peluit, tendangan, pantulan tiang, dan sorakan penonton. Aman dipanggil
// sebelum ada gestur pengguna: AudioContext dibuat malas dan dibungkus try.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    enabled: true,
  };

  function ensureContext() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
      return audio.ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
    } catch {
      audio.ctx = null;
    }
    return audio.ctx;
  }

  // Dipanggil dari gestur pertama (klik / tombol) agar suara diizinkan browser.
  audio.unlock = function unlock() {
    ensureContext();
  };

  function tone(freq, duration, type, gainValue, when = 0) {
    const ctx = ensureContext();
    if (!ctx || !audio.master) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + when;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(gainValue, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
    } catch {
      // Suara tidak pernah boleh mematikan game.
    }
  }

  function noiseBurst(duration, gainValue, filterFreq) {
    const ctx = ensureContext();
    if (!ctx || !audio.master) return;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      const t0 = ctx.currentTime;
      gain.gain.setValueAtTime(gainValue, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(audio.master);
      source.start(t0);
      source.stop(t0 + duration);
    } catch {
      // Abaikan.
    }
  }

  // Peluit: dua tiupan (pendek lalu panjang), seperti kickoff / full-time.
  audio.whistle = function whistle(long = false) {
    tone(2350, 0.28, 'square', 0.12);
    tone(2350, long ? 0.9 : 0.28, 'square', 0.12, 0.34);
    if (long) tone(2350, 0.5, 'square', 0.1, 1.3);
  };

  // Tendangan: bunyi "thump" rendah + desis singkat.
  audio.kick = function kick(power = 1) {
    tone(140, 0.12, 'sine', 0.35 * power);
    noiseBurst(0.08, 0.18 * power, 900);
  };

  // Tiang gawang: denting logam.
  audio.post = function post() {
    tone(1180, 0.25, 'triangle', 0.2);
    tone(790, 0.3, 'triangle', 0.12, 0.02);
  };

  // Sorakan penonton: derau lebar yang membengkak lalu mereda.
  audio.cheer = function cheer() {
    noiseBurst(2.2, 0.5, 1100);
    noiseBurst(1.4, 0.25, 2400);
    tone(523, 0.4, 'sine', 0.05, 0.1);
    tone(659, 0.4, 'sine', 0.05, 0.25);
    tone(784, 0.6, 'sine', 0.06, 0.4);
  };

  // Siulan penonton kecewa (opsional, saat full-time imbang) — dipakai hemat.
  audio.softWhistle = function softWhistle() {
    tone(2100, 0.2, 'sine', 0.06);
  };

  return audio;
}
