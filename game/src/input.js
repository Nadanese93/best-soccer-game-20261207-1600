// Derby Senja — input.js
// Satu tugas: membaca keyboard + mouse dan menyajikannya sebagai state bersih.
// Modul ini tidak tahu soal aturan sepak bola; ia hanya mencatat tombol.

export function createInput(canvas) {
  const input = {
    keys: new Set(), // kode tombol yang sedang ditekan, mis. 'KeyW', 'ArrowUp'
    mouseX: 640,
    mouseY: 360,
    passQueued: false, // klik kiri: oper ke arah kursor
    shootQueued: false, // Shift atau klik kanan: tembak ke arah kursor
    shootPower: 1,
    enterQueued: false, // Enter: mulai / main lagi
    anyKeyQueued: false,
    sprintHeld: false,
  };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'Enter') input.enterQueued = true;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') input.shootQueued = true;
    if (event.code === 'Space') input.sprintHeld = true;
    input.anyKeyQueued = true;
  }

  function onKeyUp(event) {
    input.keys.delete(event.code);
    if (event.code === 'Space') input.sprintHeld = false;
  }

  function onMouseMove(event) {
    const p = canvasPoint(event.clientX, event.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
  }

  function onMouseDown(event) {
    const p = canvasPoint(event.clientX, event.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
    if (event.button === 0) input.passQueued = true;
    if (event.button === 2) input.shootQueued = true;
    input.anyKeyQueued = true;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onBlur() {
    input.keys.clear();
    input.sprintHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('blur', onBlur);

  // Arah gerak dari WASD / panah, dinormalisasi. {x, y} bernilai -1..1.
  input.moveDirection = function moveDirection() {
    let x = 0;
    let y = 0;
    if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
    if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  };

  // Ambil + kosongkan antrean aksi sekali pakai (dipanggil tiap frame oleh main.js).
  input.consumeActions = function consumeActions() {
    const actions = {
      pass: input.passQueued,
      shoot: input.shootQueued,
      enter: input.enterQueued,
      anyKey: input.anyKeyQueued,
    };
    input.passQueued = false;
    input.shootQueued = false;
    input.enterQueued = false;
    input.anyKeyQueued = false;
    return actions;
  };

  return input;
}
