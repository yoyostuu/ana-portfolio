/* ═══════════════════════════════════════════════════
   ANANYA'S ADVENTURE — Portfolio Game Engine
   Pure Canvas | Procedural Pixel Art | No Dependencies
   ═══════════════════════════════════════════════════ */

// ─── CONFIG ──────────────────────────────────────
const CFG = {
    MAP_W: 3200, MAP_H: 2400,
    SPEED: 4, INTERACT_R: 140,
    CAM_LERP: 0.08,
    PX: 4 // pixel block size
};
const C = {
    BG:'#0a0a1a', GRID:'#0f0f28', GRIDL:'#18183a',
    PINK:'#ff00ff', CYAN:'#00ffff', GREEN:'#39ff14',
    ORANGE:'#ff6b35', GOLD:'#ffd700',
    SKIN:'#ffcc99', HAIR:'#4a2800',
    SHIRT:'#0088dd', PANTS:'#334466', SHOE:'#222',
    BROWN:'#6b4226', DBROWN:'#4a2e14', ROOF:'#8b2500',
    GRAY:'#556', LGRAY:'#889', DGRAY:'#333',
    WALL:'#2a2a50', WALL2:'#353568',
};

// ─── CANVAS ──────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
resize(); window.addEventListener('resize', resize);

// ─── STATE ───────────────────────────────────────
let started = false, inPopup = false, gameTime = 0;
let nearBuilding = null, activeDialogue = null;
let eggsFound = 0;
const cam = { x: 0, y: 0 };
const player = {
    x: CFG.MAP_W / 2, y: CFG.MAP_H / 2,
    w: 40, h: 56, dir: 'down', moving: false
};
const keys = {};

// ─── STARS (Parallax) ────────────────────────────
const starLayers = [[], [], []];
const starSpeeds = [0.05, 0.15, 0.3];
const starSizes = [1, 1.5, 2.5];
for (let l = 0; l < 3; l++)
    for (let i = 0; i < (120 - l * 30); i++)
        starLayers[l].push({
            x: Math.random() * CFG.MAP_W * 1.5,
            y: Math.random() * CFG.MAP_H * 1.5,
            b: 0.3 + Math.random() * 0.7,
            tw: Math.random() * Math.PI * 2
        });

// ─── PARTICLES ───────────────────────────────────
const particles = [];
for (let i = 0; i < 40; i++)
    particles.push({
        x: Math.random() * CFG.MAP_W, y: Math.random() * CFG.MAP_H,
        vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4,
        c: [C.PINK, C.CYAN, C.GREEN][i % 3],
        s: 1 + Math.random() * 2, a: 0.2 + Math.random() * 0.4
    });

// ─── BUILDINGS ───────────────────────────────────
const buildings = [
    { id:'content-home', name:'HOME', draw:drawHome, x:1600, y:650, hw:85, hh:55, sc:C.CYAN },
    { id:'content-lab', name:'INNOVATION LAB', draw:drawLab, x:2350, y:1100, hw:95, hh:55, sc:C.PINK },
    { id:'content-workshop', name:'WORKSHOP', draw:drawWorkshop, x:850, y:1100, hw:80, hh:55, sc:C.ORANGE },
    { id:'content-fame', name:'HALL OF FAME', draw:drawFame, x:1600, y:1850, hw:100, hh:60, sc:C.GOLD },
    { id:'content-mail', name:'MAILBOX', draw:drawMail, x:2200, y:480, hw:55, hh:65, sc:C.GREEN },
];

// ─── NPCs ────────────────────────────────────────
const npcs = [
    { x:1450, y:1050, c1:'#ff6699', c2:'#cc3366', msg:"Welcome to Ananya's World!\nUse WASD to move, E to interact!" },
    { x:2100, y:1300, c1:'#66ccff', c2:'#3399cc', msg:"The Innovation Lab has\namazing projects inside!" },
    { x:1050, y:1400, c1:'#99ff66', c2:'#66cc33', msg:"Visit the Hall of Fame\nfor some cool achievements!" },
];

// ─── EASTER EGGS ─────────────────────────────────
const eggs = [
    { x:180, y:180, found:false }, { x:3020, y:180, found:false },
    { x:180, y:2220, found:false }, { x:3020, y:2220, found:false },
    { x:1600, y:2320, found:false },
];

// ─── DECORATIONS ─────────────────────────────────
const trees = [];
for (let i = 0; i < 25; i++) {
    let tx, ty, ok;
    do {
        tx = 150 + Math.random() * (CFG.MAP_W - 300);
        ty = 150 + Math.random() * (CFG.MAP_H - 300);
        ok = true;
        for (const b of buildings)
            if (Math.abs(tx - b.x) < b.hw + 120 && Math.abs(ty - b.y) < b.hh + 120) ok = false;
    } while (!ok);
    trees.push({ x: tx, y: ty });
}

// ─── INPUT ───────────────────────────────────────
window.addEventListener('keydown', e => {
    keys[e.key] = true;
    if (!started) { startGame(); return; }
    if (e.key === 'e' || e.key === 'E') handleInteract();
    if (e.key === 'Escape') { if (inPopup) closePopup(); if (activeDialogue) dismissDialogue(); }
});
window.addEventListener('keyup', e => { keys[e.key] = false; });

// Mobile
if ('ontouchstart' in window) {
    document.getElementById('mobile-controls').classList.remove('hidden');
    document.querySelectorAll('.dpad-btn').forEach(btn => {
        const d = btn.dataset.dir;
        const kmap = { up:'w', down:'s', left:'a', right:'d' };
        btn.addEventListener('touchstart', e => { e.preventDefault(); keys[kmap[d]] = true; });
        btn.addEventListener('touchend', e => { keys[kmap[d]] = false; });
    });
    document.getElementById('mobile-interact').addEventListener('touchstart', e => {
        e.preventDefault(); handleInteract();
    });
}

// ─── DRAWING HELPERS ─────────────────────────────
function px(x, y, w, h) { ctx.fillRect(x, y, w || CFG.PX, h || CFG.PX); }

function drawNeonSign(x, y, text, color, t) {
    const g = 0.6 + 0.4 * Math.sin(t * 3);
    ctx.save();
    ctx.font = '10px "Press Start 2P"';
    ctx.textAlign = 'center';
    ctx.shadowColor = color;
    ctx.shadowBlur = 16 * g;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.7 + 0.3 * g;
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.restore();
}

// ─── BUILDING RENDERERS ─────────────────────────
function drawHome(cx, cy, t) {
    const P = CFG.PX, w = 160, h = 100;
    const x = cx - w / 2, y = cy - h / 2;
    // Chimney
    ctx.fillStyle = C.DBROWN;
    ctx.fillRect(x + w - 35, y - 45, 20, 35);
    // Roof
    ctx.fillStyle = C.ROOF;
    ctx.beginPath();
    ctx.moveTo(x - 12, y); ctx.lineTo(cx, y - 55); ctx.lineTo(x + w + 12, y);
    ctx.fill();
    // Walls
    ctx.fillStyle = C.BROWN;
    ctx.fillRect(x, y, w, h);
    // Brick pattern
    ctx.fillStyle = C.DBROWN;
    for (let r = 0; r < h; r += 12)
        for (let c = (r % 24 === 0 ? 0 : 15); c < w; c += 30)
            ctx.fillRect(x + c, y + r, 1, 12);
    // Door
    ctx.fillStyle = '#1a0e05';
    ctx.fillRect(cx - 14, cy + 10, 28, 40);
    ctx.fillStyle = C.GOLD;
    ctx.fillRect(cx + 8, cy + 28, 4, 4);
    // Windows
    const glow = 0.4 + 0.6 * Math.sin(t * 2);
    ctx.shadowColor = C.CYAN; ctx.shadowBlur = 12 * glow;
    ctx.fillStyle = `rgba(0,255,255,${0.25 + 0.35 * glow})`;
    ctx.fillRect(x + 18, y + 22, 30, 26);
    ctx.fillRect(x + w - 48, y + 22, 30, 26);
    ctx.shadowBlur = 0;
    // Window frames
    ctx.strokeStyle = C.DBROWN; ctx.lineWidth = 2;
    ctx.strokeRect(x + 18, y + 22, 30, 26);
    ctx.strokeRect(x + w - 48, y + 22, 30, 26);
    ctx.fillStyle = C.DBROWN;
    ctx.fillRect(x + 32, y + 22, 2, 26);
    ctx.fillRect(x + w - 34, y + 22, 2, 26);
    // Sign
    drawNeonSign(cx, y - 65, 'HOME', C.CYAN, t);
}

function drawLab(cx, cy, t) {
    const w = 190, h = 110;
    const x = cx - w / 2, y = cy - h / 2;
    // Main structure
    ctx.fillStyle = C.WALL;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = C.WALL2;
    ctx.fillRect(x + 2, y + 2, w - 4, 6);
    ctx.fillRect(x + 2, y + h - 8, w - 4, 6);
    // Antenna
    ctx.fillStyle = C.LGRAY;
    ctx.fillRect(cx - 2, y - 40, 4, 40);
    ctx.fillStyle = C.PINK;
    const blink = Math.sin(t * 5) > 0 ? 1 : 0.3;
    ctx.globalAlpha = blink;
    ctx.shadowColor = C.PINK; ctx.shadowBlur = 10;
    ctx.fillRect(cx - 4, y - 44, 8, 6);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    // Windows (screens)
    const sg = 0.5 + 0.5 * Math.sin(t * 1.5);
    ctx.shadowColor = C.CYAN; ctx.shadowBlur = 10 * sg;
    ctx.fillStyle = `rgba(0,255,255,${0.2 + 0.3 * sg})`;
    for (let i = 0; i < 3; i++)
        ctx.fillRect(x + 18 + i * 58, y + 20, 42, 35);
    ctx.shadowBlur = 0;
    // Window frames
    ctx.strokeStyle = C.LGRAY; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++)
        ctx.strokeRect(x + 18 + i * 58, y + 20, 42, 35);
    // Door
    ctx.fillStyle = C.DGRAY;
    ctx.fillRect(cx - 18, cy + 10, 36, h / 2 - 10);
    ctx.fillStyle = C.CYAN;
    ctx.fillRect(cx - 1, cy + 10, 2, h / 2 - 10);
    drawNeonSign(cx, y - 55, 'INNOVATION LAB', C.PINK, t);
}

function drawWorkshop(cx, cy, t) {
    const w = 160, h = 100;
    const x = cx - w / 2, y = cy - h / 2;
    // Body
    ctx.fillStyle = C.GRAY;
    ctx.fillRect(x, y, w, h);
    // Corrugated roof
    ctx.fillStyle = '#445';
    for (let i = 0; i < w; i += 10) {
        const rh = 15 + Math.sin(i * 0.3) * 4;
        ctx.fillRect(x + i, y - rh, 9, rh);
    }
    // Garage door
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(cx - 30, cy - 5, 60, 55);
    ctx.strokeStyle = C.ORANGE; ctx.lineWidth = 1;
    for (let r = 0; r < 55; r += 11)
        ctx.strokeRect(cx - 30, cy - 5 + r, 60, 11);
    // Gear symbol
    const gg = 0.5 + 0.5 * Math.sin(t * 2);
    ctx.save(); ctx.translate(x + 30, y + 35);
    ctx.rotate(t * 0.5);
    ctx.shadowColor = C.ORANGE; ctx.shadowBlur = 8 * gg;
    ctx.strokeStyle = C.ORANGE; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
    for (let a = 0; a < 6; a++) {
        const angle = a * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 10, Math.sin(angle) * 10);
        ctx.lineTo(Math.cos(angle) * 20, Math.sin(angle) * 20);
        ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.restore();
    drawNeonSign(cx, y - 30, 'WORKSHOP', C.ORANGE, t);
}

function drawFame(cx, cy, t) {
    const w = 200, h = 120;
    const x = cx - w / 2, y = cy - h / 2;
    // Base
    ctx.fillStyle = '#2a1a3a';
    ctx.fillRect(x, y, w, h);
    // Pediment (triangle top)
    ctx.fillStyle = '#3a2a50';
    ctx.beginPath();
    ctx.moveTo(x - 5, y); ctx.lineTo(cx, y - 40); ctx.lineTo(x + w + 5, y);
    ctx.fill();
    // Columns
    ctx.fillStyle = '#9988aa';
    ctx.fillRect(x + 15, y, 18, h);
    ctx.fillRect(x + w - 33, y, 18, h);
    ctx.fillRect(x + 60, y, 12, h);
    ctx.fillRect(x + w - 72, y, 12, h);
    // Door
    ctx.fillStyle = '#1a0a2a';
    ctx.fillRect(cx - 22, cy, 44, h / 2);
    // Trophy glow
    const tg = 0.5 + 0.5 * Math.sin(t * 2.5);
    ctx.shadowColor = C.GOLD; ctx.shadowBlur = 15 * tg;
    ctx.fillStyle = C.GOLD; ctx.globalAlpha = 0.8 + 0.2 * tg;
    ctx.fillRect(cx - 8, y - 36, 16, 12);
    ctx.fillRect(cx - 12, y - 30, 24, 4);
    ctx.fillRect(cx - 4, y - 24, 8, 8);
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    drawNeonSign(cx, y - 52, 'HALL OF FAME', C.GOLD, t);
}

function drawMail(cx, cy, t) {
    const w = 90, h = 140;
    const x = cx - w / 2, y = cy - h / 2;
    // Tower body
    ctx.fillStyle = C.WALL;
    ctx.fillRect(x, y, w, h);
    // Horizontal bands
    ctx.fillStyle = C.GREEN;
    ctx.globalAlpha = 0.3;
    ctx.fillRect(x, y + 30, w, 3);
    ctx.fillRect(x, y + 70, w, 3);
    ctx.fillRect(x, y + 110, w, 3);
    ctx.globalAlpha = 1;
    // Satellite dish
    ctx.strokeStyle = C.LGRAY; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, y - 8, 22, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = C.LGRAY;
    ctx.fillRect(cx - 2, y - 30, 4, 22);
    // Blinking light
    const bl = Math.sin(t * 4) > 0 ? 1 : 0.2;
    ctx.fillStyle = C.GREEN; ctx.globalAlpha = bl;
    ctx.shadowColor = C.GREEN; ctx.shadowBlur = 12;
    ctx.fillRect(cx - 3, y - 33, 6, 5);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    // Mail slot
    ctx.fillStyle = C.DGRAY;
    ctx.fillRect(cx - 15, cy + 10, 30, 8);
    ctx.fillStyle = C.GREEN;
    ctx.fillRect(cx - 12, cy + 12, 24, 3);
    drawNeonSign(cx, y - 42, 'MAILBOX', C.GREEN, t);
}

// ─── PLAYER RENDERER ─────────────────────────────
function drawPlayer(px_, py_, dir, moving, t) {
    const P = CFG.PX, cx = px_ - 20, cy = py_ - 56;
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(px_, py_, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Glow
    ctx.shadowColor = C.CYAN; ctx.shadowBlur = 6;
    // Hair
    ctx.fillStyle = C.HAIR;
    ctx.fillRect(cx + P, cy, P * 8, P * 3);
    // Head
    ctx.fillStyle = C.SKIN;
    ctx.fillRect(cx + P, cy + P * 3, P * 8, P * 3);
    // Eyes
    ctx.fillStyle = '#111';
    if (dir === 'down') {
        ctx.fillRect(cx + P * 3, cy + P * 4, P, P);
        ctx.fillRect(cx + P * 6, cy + P * 4, P, P);
    } else if (dir === 'left') {
        ctx.fillRect(cx + P * 2, cy + P * 4, P, P);
        ctx.fillRect(cx + P * 4, cy + P * 4, P, P);
    } else if (dir === 'right') {
        ctx.fillRect(cx + P * 5, cy + P * 4, P, P);
        ctx.fillRect(cx + P * 7, cy + P * 4, P, P);
    }
    // Body
    ctx.fillStyle = C.SHIRT;
    ctx.fillRect(cx + P, cy + P * 6, P * 8, P * 4);
    // Arms
    ctx.fillStyle = C.SKIN;
    const aSwing = moving ? Math.sin(t * 10) * P * 1.5 : 0;
    ctx.fillRect(cx - P, cy + P * 6 + aSwing, P * 2, P * 3);
    ctx.fillRect(cx + P * 9, cy + P * 6 - aSwing, P * 2, P * 3);
    // Legs
    ctx.fillStyle = C.PANTS;
    const lSwing = moving ? Math.sin(t * 10) * P : 0;
    ctx.fillRect(cx + P * 2, cy + P * 10, P * 3, P * 3 + lSwing);
    ctx.fillRect(cx + P * 5, cy + P * 10, P * 3, P * 3 - lSwing);
    // Shoes
    ctx.fillStyle = C.SHOE;
    ctx.fillRect(cx + P * 2, cy + P * 13 + lSwing, P * 3, P);
    ctx.fillRect(cx + P * 5, cy + P * 13 - lSwing, P * 3, P);
    ctx.shadowBlur = 0;
}

// ─── NPC RENDERER ────────────────────────────────
function drawNPC(npc, t) {
    const P = CFG.PX, cx = npc.x - 16, cy = npc.y - 48;
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(npc.x, npc.y, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Glow
    ctx.shadowColor = npc.c1; ctx.shadowBlur = 5;
    // Head (box robot)
    ctx.fillStyle = npc.c1;
    ctx.fillRect(cx, cy, P * 8, P * 5);
    // Eyes
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx + P * 2, cy + P * 2, P, P * 2);
    ctx.fillRect(cx + P * 5, cy + P * 2, P, P * 2);
    // Antenna
    ctx.fillStyle = npc.c2;
    ctx.fillRect(cx + P * 3.5, cy - P * 2, P, P * 2);
    const ab = 0.5 + 0.5 * Math.sin(t * 6);
    ctx.fillStyle = '#fff'; ctx.globalAlpha = ab;
    ctx.fillRect(cx + P * 3, cy - P * 3, P * 2, P);
    ctx.globalAlpha = 1;
    // Body
    ctx.fillStyle = npc.c2;
    ctx.fillRect(cx + P, cy + P * 5, P * 6, P * 5);
    // Legs
    ctx.fillStyle = npc.c1;
    const bob = Math.sin(t * 3) * 2;
    ctx.fillRect(cx + P * 2, cy + P * 10 + bob, P * 2, P * 2);
    ctx.fillRect(cx + P * 4, cy + P * 10 - bob, P * 2, P * 2);
    ctx.shadowBlur = 0;
    // Floating indicator
    if (dist(player.x, player.y, npc.x, npc.y) < CFG.INTERACT_R) {
        const bounce = Math.sin(t * 4) * 4;
        ctx.fillStyle = '#fff'; ctx.font = '14px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.fillText('?', npc.x, npc.y - 58 + bounce);
    }
}

// ─── TREE RENDERER ───────────────────────────────
function drawTree(tx, ty, t) {
    ctx.fillStyle = '#2a1a0a';
    ctx.fillRect(tx - 4, ty - 20, 8, 24);
    const sway = Math.sin(t * 1.5 + tx) * 2;
    ctx.fillStyle = '#0a4a0a';
    ctx.beginPath(); ctx.moveTo(tx - 22 + sway, ty - 18); ctx.lineTo(tx + sway, ty - 60); ctx.lineTo(tx + 22 + sway, ty - 18); ctx.fill();
    ctx.fillStyle = '#0d5a0d';
    ctx.beginPath(); ctx.moveTo(tx - 18 + sway, ty - 32); ctx.lineTo(tx + sway, ty - 68); ctx.lineTo(tx + 18 + sway, ty - 32); ctx.fill();
}

// ─── EASTER EGG RENDERER ────────────────────────
function drawEgg(egg, t) {
    if (egg.found) return;
    const g = 0.4 + 0.6 * Math.sin(t * 3 + egg.x);
    ctx.save();
    ctx.translate(egg.x, egg.y);
    ctx.rotate(t * 0.5);
    ctx.shadowColor = C.GOLD; ctx.shadowBlur = 12 * g;
    ctx.fillStyle = C.GOLD; ctx.globalAlpha = 0.6 + 0.4 * g;
    // Star shape
    for (let i = 0; i < 5; i++) {
        const a = (i * 72 - 90) * Math.PI / 180;
        const a2 = ((i * 72) + 36 - 90) * Math.PI / 180;
        if (i === 0) ctx.beginPath();
        ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
        ctx.lineTo(Math.cos(a2) * 5, Math.sin(a2) * 5);
    }
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    ctx.restore();
}

// ─── UTILITY ─────────────────────────────────────
function dist(x1, y1, x2, y2) { return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2); }

// ─── INTERACTION ─────────────────────────────────
const promptEl = document.getElementById('interaction-prompt');
const popupContainer = document.getElementById('popup-container');
const popupContent = document.getElementById('popup-content');
const npcDialogueEl = document.getElementById('npc-dialogue');
const npcTextEl = document.getElementById('npc-text');

document.getElementById('close-btn').addEventListener('click', closePopup);
popupContainer.addEventListener('click', e => { if (e.target === popupContainer) closePopup(); });

function handleInteract() {
    if (inPopup) return;
    if (activeDialogue !== null) { dismissDialogue(); return; }
    if (nearBuilding) { openPopup(nearBuilding.id); return; }
    for (const npc of npcs) {
        if (dist(player.x, player.y, npc.x, npc.y) < CFG.INTERACT_R) {
            showDialogue(npc.msg); return;
        }
    }
}

function openPopup(id) {
    const el = document.getElementById(id);
    if (!el) return;
    popupContent.innerHTML = el.innerHTML;
    popupContainer.classList.remove('hidden');
    inPopup = true;
}
function closePopup() {
    popupContainer.classList.add('hidden');
    popupContent.innerHTML = '';
    setTimeout(() => { inPopup = false; }, 80);
}
function showDialogue(msg) {
    npcTextEl.innerText = msg;
    npcDialogueEl.classList.remove('hidden');
    activeDialogue = msg;
}
function dismissDialogue() {
    npcDialogueEl.classList.add('hidden');
    activeDialogue = null;
}

// ─── CONTACT FORM ────────────────────────────────
document.getElementById('contact-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const status = document.getElementById('form-status');
    status.textContent = '✅ Message sent! Thanks for reaching out!';
    status.classList.remove('hidden');
    status.style.color = C.GREEN;
    e.target.reset();
    setTimeout(() => status.classList.add('hidden'), 4000);
});

// ─── MUSIC (Web Audio Synth) ─────────────────────
let audioCtx = null, musicOn = false;
const musicBtn = document.getElementById('music-btn');

function toggleMusic() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (!musicOn) {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        musicOn = true;
        musicBtn.innerHTML = '&#128266;';
        scheduleMusic();
    } else {
        musicOn = false;
        musicBtn.innerHTML = '&#128263;';
    }
}
musicBtn.addEventListener('click', toggleMusic);

function scheduleMusic() {
    if (!musicOn) return;
    const now = audioCtx.currentTime;
    const bpm = 100, beat = 60 / bpm;
    const bassNotes = [110, 110, 146.83, 130.81, 110, 164.81, 146.83, 130.81];
    bassNotes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.06, now + i * beat);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (i + 0.7) * beat);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now + i * beat);
        osc.stop(now + (i + 1) * beat);
    });
    // Lead melody
    const leadNotes = [440, 0, 523.25, 0, 392, 440, 349.23, 0];
    leadNotes.forEach((freq, i) => {
        if (freq === 0) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.03, now + i * beat);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (i + 0.5) * beat);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(now + i * beat);
        osc.stop(now + (i + 1) * beat);
    });
    const loopLen = bassNotes.length * beat * 1000;
    setTimeout(scheduleMusic, loopLen - 100);
}

// ─── RESUME ──────────────────────────────────────
document.getElementById('resume-btn').addEventListener('click', () => {
    alert('Resume download will be available soon!');
});

// ─── UPDATE ──────────────────────────────────────
function update(dt) {
    if (inPopup || !started) return;

    // Movement
    let dx = 0, dy = 0;
    if (keys['w'] || keys['W'] || keys['ArrowUp']) dy = -1;
    if (keys['s'] || keys['S'] || keys['ArrowDown']) dy = 1;
    if (keys['a'] || keys['A'] || keys['ArrowLeft']) dx = -1;
    if (keys['d'] || keys['D'] || keys['ArrowRight']) dx = 1;
    if (dx && dy) { const l = Math.SQRT2; dx /= l; dy /= l; }

    player.moving = dx !== 0 || dy !== 0;
    if (dx < 0) player.dir = 'left';
    else if (dx > 0) player.dir = 'right';
    else if (dy < 0) player.dir = 'up';
    else if (dy > 0) player.dir = 'down';

    let nx = player.x + dx * CFG.SPEED;
    let ny = player.y + dy * CFG.SPEED;

    // Building collision
    for (const b of buildings) {
        const ph = 20, pw = 16;
        if (nx + pw > b.x - b.hw && nx - pw < b.x + b.hw &&
            ny > b.y - b.hh && ny - ph < b.y + b.hh) {
            nx = player.x; ny = player.y;
        }
    }

    // Map bounds
    nx = Math.max(30, Math.min(CFG.MAP_W - 30, nx));
    ny = Math.max(30, Math.min(CFG.MAP_H - 30, ny));
    player.x = nx; player.y = ny;

    // Nearest building
    nearBuilding = null;
    let closestD = CFG.INTERACT_R;
    for (const b of buildings) {
        const d = dist(player.x, player.y, b.x, b.y);
        if (d < closestD) { closestD = d; nearBuilding = b; }
    }

    // Prompt
    let showPrompt = false;
    if (nearBuilding && !activeDialogue) {
        promptEl.innerHTML = `Press <span class="prompt-key">E</span> — ${nearBuilding.name}`;
        showPrompt = true;
    } else if (!activeDialogue) {
        for (const npc of npcs) {
            if (dist(player.x, player.y, npc.x, npc.y) < CFG.INTERACT_R) {
                promptEl.innerHTML = 'Press <span class="prompt-key">E</span> to talk';
                showPrompt = true; break;
            }
        }
    }
    promptEl.classList.toggle('hidden', !showPrompt);

    // Easter eggs
    for (const egg of eggs) {
        if (!egg.found && dist(player.x, player.y, egg.x, egg.y) < 40) {
            egg.found = true;
            eggsFound++;
            document.getElementById('egg-counter').textContent = `⭐ ${eggsFound} / 5`;
        }
    }

    // Particles
    for (const p of particles) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = CFG.MAP_W; if (p.x > CFG.MAP_W) p.x = 0;
        if (p.y < 0) p.y = CFG.MAP_H; if (p.y > CFG.MAP_H) p.y = 0;
    }

    // Camera (smooth lerp)
    const tx = player.x - canvas.width / 2;
    const ty = player.y - canvas.height / 2;
    cam.x += (tx - cam.x) * CFG.CAM_LERP;
    cam.y += (ty - cam.y) * CFG.CAM_LERP;
    cam.x = Math.max(0, Math.min(CFG.MAP_W - canvas.width, cam.x));
    cam.y = Math.max(0, Math.min(CFG.MAP_H - canvas.height, cam.y));
}

// ─── RENDER ──────────────────────────────────────
function render() {
    const t = gameTime;
    ctx.fillStyle = C.BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Parallax stars
    for (let l = 0; l < 3; l++) {
        for (const s of starLayers[l]) {
            const sx = s.x - cam.x * starSpeeds[l];
            const sy = s.y - cam.y * starSpeeds[l];
            const tw = 0.5 + 0.5 * Math.sin(t * 2 + s.tw);
            ctx.fillStyle = `rgba(255,255,255,${s.b * tw})`;
            ctx.fillRect(sx % canvas.width, sy % canvas.height, starSizes[l], starSizes[l]);
        }
    }

    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    // Ground grid
    const gs = 64;
    const sx = Math.floor(cam.x / gs) * gs;
    const sy = Math.floor(cam.y / gs) * gs;
    ctx.strokeStyle = C.GRIDL; ctx.lineWidth = 0.5;
    for (let gx = sx; gx < cam.x + canvas.width + gs; gx += gs) {
        ctx.beginPath(); ctx.moveTo(gx, cam.y); ctx.lineTo(gx, cam.y + canvas.height); ctx.stroke();
    }
    for (let gy = sy; gy < cam.y + canvas.height + gs; gy += gs) {
        ctx.beginPath(); ctx.moveTo(cam.x, gy); ctx.lineTo(cam.x + canvas.width, gy); ctx.stroke();
    }

    // Map border
    ctx.strokeStyle = C.PINK; ctx.lineWidth = 4;
    ctx.shadowColor = C.PINK; ctx.shadowBlur = 15;
    ctx.strokeRect(2, 2, CFG.MAP_W - 4, CFG.MAP_H - 4);
    ctx.shadowBlur = 0;

    // Particles
    for (const p of particles) {
        ctx.fillStyle = p.c; ctx.globalAlpha = p.a * (0.5 + 0.5 * Math.sin(t * 2 + p.x));
        ctx.fillRect(p.x, p.y, p.s, p.s);
    }
    ctx.globalAlpha = 1;

    // Depth-sorted entities
    const renderList = [];
    for (const b of buildings) renderList.push({ type: 'b', o: b, y: b.y + b.hh });
    for (const n of npcs) renderList.push({ type: 'n', o: n, y: n.y });
    for (const tr of trees) renderList.push({ type: 't', o: tr, y: tr.y });
    for (const eg of eggs) renderList.push({ type: 'e', o: eg, y: eg.y });
    renderList.push({ type: 'p', o: player, y: player.y });
    renderList.sort((a, b) => a.y - b.y);

    for (const r of renderList) {
        if (r.type === 'b') r.o.draw(r.o.x, r.o.y, t);
        else if (r.type === 'n') drawNPC(r.o, t);
        else if (r.type === 'p') drawPlayer(player.x, player.y, player.dir, player.moving, t);
        else if (r.type === 't') drawTree(r.o.x, r.o.y, t);
        else if (r.type === 'e') drawEgg(r.o, t);
    }

    ctx.restore();
}

// ─── GAME LOOP ───────────────────────────────────
let lastTime = 0;
function gameLoop(ts) {
    const dt = (ts - lastTime) / 1000;
    lastTime = ts;
    gameTime += dt;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
}

// ─── LOADING ─────────────────────────────────────
const loadingScreen = document.getElementById('loading-screen');
const loadingFill = document.getElementById('loading-fill');
const startHint = document.getElementById('start-hint');
const hud = document.getElementById('hud');

let loadProgress = 0;
const loadInterval = setInterval(() => {
    loadProgress += 5 + Math.random() * 10;
    if (loadProgress >= 100) {
        loadProgress = 100;
        clearInterval(loadInterval);
        startHint.classList.remove('hidden');
    }
    loadingFill.style.width = loadProgress + '%';
}, 150);

function startGame() {
    if (started) return;
    started = true;
    loadingScreen.classList.add('fade-out');
    hud.classList.remove('hidden');
    setTimeout(() => { loadingScreen.style.display = 'none'; }, 900);
    // Center camera immediately
    cam.x = player.x - canvas.width / 2;
    cam.y = player.y - canvas.height / 2;
}

// Clicking also starts
loadingScreen.addEventListener('click', () => { if (loadProgress >= 100) startGame(); });

// Start loop
requestAnimationFrame(gameLoop);
