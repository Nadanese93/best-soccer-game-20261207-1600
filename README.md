# Derby Senja

[![bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Nadanese93/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Nadanese93/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Game sepak bola top-down 5 lawan 5 di bawah langit senja: **Senja FC** (oranye)
melawan **Bulan FC** (biru) di lapangan berlampu sorot dengan tribun penonton
yang melompat saat gol. Pertandingan 2 menit, tim pertama yang mencapai 3 gol
— atau yang unggul saat jam habis — memenangi derby.

## Cara main

- **WASD / panah** — gerakkan pemain yang sedang menguasai bola (atau pemain
  terdekat saat bertahan).
- **Klik kiri** — oper ke rekan yang paling segaris dengan arah kursor.
- **Shift / klik kanan** — tembak ke arah kursor; tembakan melambung.
- **Spasi** — sprint (menguras stamina; pemain lelah bergerak lebih lambat,
  terlihat dari bilah kecil di bawah pemain).
- **Enter** — kickoff dari layar title, dan main lagi dari layar full-time.

Rekan setimmu mencari ruang, lawan menekan dan menutup jalur operan, kiper
menjaga gawang dan menerjang tembakan dekat. Gol disambut banner "GOOOL!",
sorakan penonton, dan confetti. Suara (peluit, tendangan, sorakan) disintesis
dengan WebAudio — tanpa file audio eksternal.

## Cara menjalankan

```sh
node serve.ts
# buka http://localhost:8080
```

Game ini file statis murni (canvas 2D + ES module, tanpa build step, tanpa
network request, tanpa font atau aset eksternal). Semua kode game ditulis
dari nol untuk kontes ini; struktur source satu tugas per file:

- `game/src/config.js` — ukuran lapangan, durasi, kecepatan, warna tim
- `game/src/input.js` — keyboard + mouse
- `game/src/physics.js` — gerakan bola, gesekan, pantulan tiang, deteksi gol
- `game/src/players.js` — AI rekan + lawan, stamina, positioning
- `game/src/match.js` — jam, skor, status title/play/goal/fulltime, restart
- `game/src/audio.js` — WebAudio: peluit, tendangan, sorakan
- `game/src/render.js` — lapangan, pemain, bola, HUD, banner, penonton
- `game/src/shots.js` — adegan screenshot dari simulasi nyata ber-seed tetap
- `game/src/main.js` — loop game, wiring, mode `?shot=`

## Menyerahkan entri

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` menyalin `game/` dan `screenshots/` ke direktori output dan menulis
`dossier.json` dengan `buildDossier` dari `vendor/makefun-game.ts`.

## Lisensi

MIT — lihat `LICENSE`.
