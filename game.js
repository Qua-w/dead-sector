/* =====================================================================
   DEAD SECTOR — 2D Top-Down Multiplayer Roguelike Zombie Survival
   100% Static Client-Side Engine (GitHub Pages + PeerJS WebRTC)
   Zero placeholders, pooled FX, floating 8-way dual-stick + Smart-Aim
   ===================================================================== */
(() => {
  'use strict';

  // ==================== 1. CONSTANTS & DATA ====================
  const WORLD_W = 2200;
  const WORLD_H = 1400;
  const WALL_PAD = 42;
  const MAX_PLAYERS = 4;
  const PEER_PREFIX = 'deadsector-v1-';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const SNAPSHOT_RATE = 22; // Hz (host -> clients)
  const INPUT_RATE = 25;    // Hz (client -> host)
  const DRAFT_TIMEOUT = 10; // seconds in multiplayer slow-mo
  const DOWNED_TIME = 15;   // seconds before eliminated
  const REVIVE_RADIUS = 72;
  const REVIVE_TIME = 2.5;  // seconds standing in ring

  const PLAYER_COLORS = [
    { name: 'Cyan', hex: '#00f0ff', dark: '#043942' },
    { name: 'Emerald', hex: '#2eff8a', dark: '#0a3d22' },
    { name: 'Amber', hex: '#ffb830', dark: '#452f04' },
    { name: 'Magenta', hex: '#ff4fd8', dark: '#420c36' },
  ];

  const RARITIES = [
    { key: 'common', label: 'COMMON', color: '#cbd5e1', dmgMult: 1.0, rofMult: 1.0, magMult: 1.0, rldMult: 1.0, rangeMult: 1.00, aimBonusDeg: 0, trackSpeed: 7.0, weight: 50 },
    { key: 'rare', label: 'RARE', color: '#38bdf8', dmgMult: 1.28, rofMult: 1.12, magMult: 1.16, rldMult: 0.92, rangeMult: 1.04, aimBonusDeg: 10, trackSpeed: 11.5, weight: 30 },
    { key: 'epic', label: 'EPIC', color: '#c084fc', dmgMult: 1.62, rofMult: 1.25, magMult: 1.32, rldMult: 0.84, rangeMult: 1.08, aimBonusDeg: 21, trackSpeed: 16.5, weight: 15 },
    { key: 'legendary', label: 'LEGENDARY', color: '#fbbf24', dmgMult: 2.08, rofMult: 1.40, magMult: 1.50, rldMult: 0.76, rangeMult: 1.12, aimBonusDeg: 33, trackSpeed: 24.0, weight: 5 },
  ];
  const RARITY_BY_KEY = Object.fromEntries(RARITIES.map((r, i) => [r.key, { ...r, idx: i }]));

  const WEAPONS = [
    {
      id: 'pistol',
      name: 'Tactical Pistol',
      dmg: 24,
      rof: 4.1,         // shots/sec
      pellets: 1,
      spreadDeg: 2.2,
      bulletSpeed: 980,
      range: 440,
      rangeLabel: 'MID',
      bulletRangeMult: 1.15,
      mag: 14,
      reload: 1.05,
      knockback: 145,
      baseAimDeg: 8,    // half-angle of Smart-Aim cone at Common
      burst: 1,
      burstGap: 0,
      pierce: 0,
      bulletRadius: 4.2,
      color: '#fde68a',
      shake: 1.6,
      sfx: 'pistol',
      shellColor: '#d9a441',
      barrelLen: 22,
    },
    {
      id: 'smg',
      name: 'Viper SMG',
      dmg: 14,
      rof: 10.6,
      pellets: 1,
      spreadDeg: 6.2,
      bulletSpeed: 940,
      range: 360,
      rangeLabel: 'MID-SHORT',
      bulletRangeMult: 1.15,
      mag: 34,
      reload: 1.30,
      knockback: 72,
      baseAimDeg: 7,
      burst: 1,
      burstGap: 0,
      pierce: 0,
      bulletRadius: 3.4,
      color: '#a5f3fc',
      shake: 1.1,
      sfx: 'smg',
      shellColor: '#d9b541',
      barrelLen: 24,
    },
    {
      id: 'shotgun',
      name: 'Breacher SG',
      dmg: 16,
      rof: 1.48,
      pellets: 6,
      spreadDeg: 18.0,
      bulletSpeed: 840,
      range: 270,
      rangeLabel: 'SHORT',
      bulletRangeMult: 1.14,
      mag: 7,
      reload: 1.50,
      knockback: 260,
      baseAimDeg: 9,
      burst: 1,
      burstGap: 0,
      pierce: 0,
      bulletRadius: 3.8,
      color: '#fdba74',
      shake: 5.2,
      sfx: 'shotgun',
      shellColor: '#c93c3c',
      barrelLen: 26,
    },
    {
      id: 'carbine',
      name: 'Vector Carbine',
      dmg: 22,
      rof: 2.35,        // bursts/sec
      pellets: 1,
      spreadDeg: 1.6,
      bulletSpeed: 1120,
      range: 600,
      rangeLabel: 'LONG',
      bulletRangeMult: 1.15,
      mag: 24,
      reload: 1.35,
      knockback: 120,
      baseAimDeg: 11,
      burst: 3,
      burstGap: 0.055,
      pierce: 1,
      bulletRadius: 4.0,
      color: '#86efac',
      shake: 2.0,
      sfx: 'carbine',
      shellColor: '#c4b158',
      barrelLen: 28,
    },
    {
      id: 'plasma',
      name: 'Arc Plasma Rifle',
      dmg: 38,
      rof: 3.15,
      pellets: 1,
      spreadDeg: 1.2,
      bulletSpeed: 880,
      range: 510,
      rangeLabel: 'MID-LONG',
      bulletRangeMult: 1.15,
      mag: 18,
      reload: 1.55,
      knockback: 175,
      baseAimDeg: 10,
      burst: 1,
      burstGap: 0,
      pierce: 1,
      splash: 48,
      bulletRadius: 6.2,
      color: '#e879f9',
      shake: 2.8,
      sfx: 'plasma',
      shellColor: '#00f0ff',
      barrelLen: 29,
    },
    {
      id: 'railgun',
      name: 'Volt Railgun',
      dmg: 78,
      rof: 1.15,
      pellets: 1,
      spreadDeg: 0.4,
      bulletSpeed: 1650,
      range: 720,
      rangeLabel: 'LONG',
      bulletRangeMult: 1.18,
      mag: 5,
      reload: 1.75,
      knockback: 280,
      baseAimDeg: 10,
      burst: 1,
      burstGap: 0,
      pierce: 4,
      bulletRadius: 5.2,
      color: '#38bdf8',
      shake: 5.8,
      sfx: 'railgun',
      shellColor: '#38bdf8',
      barrelLen: 34,
    },
    {
      id: 'minigun',
      name: 'Shredder LMG',
      dmg: 15,
      rof: 14.2,
      pellets: 1,
      spreadDeg: 8.5,
      bulletSpeed: 1020,
      range: 420,
      rangeLabel: 'MID',
      bulletRangeMult: 1.15,
      mag: 68,
      reload: 2.15,
      knockback: 68,
      baseAimDeg: 8,
      burst: 1,
      burstGap: 0,
      pierce: 0,
      bulletRadius: 3.3,
      color: '#facc15',
      shake: 1.4,
      sfx: 'minigun',
      shellColor: '#eab308',
      barrelLen: 32,
    },
    {
      id: 'flamer',
      name: 'Pyro Cannon',
      dmg: 14,
      rof: 7.8,
      pellets: 2,
      spreadDeg: 22.0,
      bulletSpeed: 640,
      range: 240,
      rangeLabel: 'SHORT',
      bulletRangeMult: 1.12,
      mag: 42,
      reload: 1.65,
      knockback: 52,
      baseAimDeg: 12,
      burst: 1,
      burstGap: 0,
      pierce: 2,
      splash: 34,
      bulletRadius: 5.8,
      color: '#fb923c',
      shake: 1.2,
      sfx: 'flamer',
      shellColor: '#f97316',
      barrelLen: 25,
    },
    {
      id: 'launcher',
      name: 'Mortar Launcher',
      dmg: 56,
      rof: 0.95,
      pellets: 1,
      spreadDeg: 1.8,
      bulletSpeed: 760,
      range: 520,
      rangeLabel: 'MID-LONG',
      bulletRangeMult: 1.12,
      mag: 4,
      reload: 1.95,
      knockback: 360,
      baseAimDeg: 9,
      burst: 1,
      burstGap: 0,
      pierce: 0,
      splash: 92,
      bulletRadius: 7.0,
      color: '#f87171',
      shake: 7.0,
      sfx: 'launcher',
      shellColor: '#ef4444',
      barrelLen: 30,
    },
    {
      id: 'katana',
      name: 'Neon Katana',
      dmg: 42,
      rof: 3.1,
      pellets: 1,
      spreadDeg: 0,
      bulletSpeed: 0,
      range: 108,
      arcDeg: 135,
      rangeLabel: 'MELEE',
      bulletRangeMult: 1,
      mag: 999,
      reload: 0.1,
      knockback: 185,
      baseAimDeg: 28,
      burst: 1,
      burstGap: 0,
      pierce: 99,
      bulletRadius: 0,
      color: '#22d3ee',
      shake: 2.6,
      sfx: 'katana',
      shellColor: '#22d3ee',
      barrelLen: 26,
      isMelee: true,
    },
    {
      id: 'sledge',
      name: 'Breach Sledge',
      dmg: 96,
      rof: 1.55,
      pellets: 1,
      spreadDeg: 0,
      bulletSpeed: 0,
      range: 118,
      arcDeg: 155,
      rangeLabel: 'MELEE',
      bulletRangeMult: 1,
      mag: 999,
      reload: 0.1,
      knockback: 420,
      baseAimDeg: 32,
      burst: 1,
      burstGap: 0,
      pierce: 99,
      bulletRadius: 0,
      color: '#fbbf24',
      shake: 6.2,
      sfx: 'sledge',
      shellColor: '#fbbf24',
      barrelLen: 28,
      isMelee: true,
    },
    {
      id: 'chainsaw',
      name: 'Ripper Blade',
      dmg: 22,
      rof: 7.2,
      pellets: 1,
      spreadDeg: 0,
      bulletSpeed: 0,
      range: 92,
      arcDeg: 100,
      rangeLabel: 'MELEE',
      bulletRangeMult: 1,
      mag: 999,
      reload: 0.1,
      knockback: 115,
      baseAimDeg: 26,
      burst: 1,
      burstGap: 0,
      pierce: 99,
      bulletRadius: 0,
      color: '#fb923c',
      shake: 1.8,
      sfx: 'chainsaw',
      shellColor: '#fb923c',
      barrelLen: 24,
      isMelee: true,
    },
  ];
  const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w, i) => [w.id, { ...w, idx: i }]));

  const ZOMBIE_TYPES = [
    { id: 'shambler', hp: 56, speed: 94, radius: 16, dmg: 12, xp: 14, kbRes: 0.25, color: '#568044', eye: '#b9ff66' },
    { id: 'runner',   hp: 34, speed: 168, radius: 13, dmg: 10, xp: 18, kbRes: 0.12, color: '#9c3645', eye: '#ff5266' },
    { id: 'brute',    hp: 195, speed: 68, radius: 25, dmg: 24, xp: 40, kbRes: 0.72, color: '#3b4e61', eye: '#ffb830' },
    { id: 'spitter',  hp: 68, speed: 84, radius: 16, dmg: 10, xp: 28, kbRes: 0.35, color: '#789e24', eye: '#d9ff3b' },
    { id: 'alpha',    hp: 640, speed: 86, radius: 34, dmg: 32, xp: 140, kbRes: 0.85, color: '#2b243e', eye: '#ff3e55' },
  ];

  // Upgrade catalog (real mechanical & visual stacking)
  const UPGRADES = [
    { id: 'multishot',  name: 'Multishot',        icon: '⫶', tier: 'epic',      desc: '+1 extra projectile per trigger pull in a tight tactical fan.' },
    { id: 'lightning',  name: 'Chain Lightning',  icon: '⚡', tier: 'epic',      desc: 'Hits arc neon lightning to nearby zombies for bonus shock damage.' },
    { id: 'pierce',     name: 'Piercing Rounds',  icon: '➤', tier: 'rare',      desc: '+1 enemy penetration per shot. Carve straight through swarms.' },
    { id: 'vampiric',   name: 'Vampiric Rounds',  icon: '✚', tier: 'rare',      desc: 'Restores HP on zombie kills (+2 HP/kill per rank, burst heal on elites).' },
    { id: 'speed',      name: 'Overclock Boots',  icon: '»', tier: 'common',    desc: '+12% move speed and -15% Dash cooldown per rank.' },
    { id: 'smartchip',  name: 'Smart-Lock Chip',  icon: '◎', tier: 'rare',      desc: '+11° Smart-Aim cone angle & faster target acquisition lock-on.' },
    { id: 'sawblade',   name: 'Orbiting Sawblade', icon: '✺', tier: 'epic',     desc: 'Adds a high-RPM plasma sawblade orbiting your survivor.' },
    { id: 'shockdash',  name: 'Dash Shockwave',   icon: '◌', tier: 'rare',      desc: 'Dashing emits an EMP pulse that damages and knocks back enemies.' },
    { id: 'damage',     name: 'Hollow Points',    icon: '▲', tier: 'common',    desc: '+22% weapon damage and +6% critical hit chance (2x dmg).' },
    { id: 'mag',        name: 'Tactical Mag',     icon: '▤', tier: 'common',    desc: '+30% magazine capacity and -18% reload duration.' },
    { id: 'medic',      name: 'Field Medic',      icon: '♥', tier: 'common',    desc: '+25 Max HP, instant heal +30, and +40% faster teammate revive.' },
    { id: 'rapidfire',  name: 'Hair Trigger',     icon: '⇶', tier: 'rare',      desc: '+14% weapon fire rate per rank for sustained DPS.' },
    { id: 'cryo',       name: 'Cryo Rounds',      icon: '❄', tier: 'rare',      desc: 'Hits chill & slow zombies by 28% per rank (up to 65%) for 1.8s.' },
    { id: 'explosive',  name: 'Frag Rounds',      icon: '✹', tier: 'epic',      desc: 'Critical hits detonate in an AoE blast dealing bonus splash damage.' },
    { id: 'reloadnova', name: 'EMP Reload',       icon: '◉', tier: 'epic',      desc: 'Finishing a reload triggers an EMP shockwave damaging & pushing back foes.' },
    { id: 'armor',      name: 'Kevlar Weave',     icon: '⛨', tier: 'common',    desc: '-12% incoming damage per rank (up to 60%) and +15 Max HP.' },
    { id: 'magnet',     name: 'XP Harvester',     icon: '⊕', tier: 'common',    desc: '+45% XP gem pickup radius and +12% XP value per rank.' },
    { id: 'weapon_upg', name: 'Arsenal Drop',     icon: '★', tier: 'legendary', desc: 'Upgrade your weapon rarity tier or equip a high-grade firearm.' },
  ];
  const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

  // Symmetrical Urban Arena Barricades (generous kiting lanes)
  const GAME_MODES = {
    survival: { id: 'survival', name: 'Survival', countMult: 1.0, speedMult: 1.0, spawnDelayMult: 1.0, xpMult: 1.0, breakDur: 2.6, bossEvery: 5 },
    horde:    { id: 'horde',    name: 'Turbo Horde', countMult: 1.6, speedMult: 1.22, spawnDelayMult: 0.72, xpMult: 1.35, breakDur: 1.6, bossEvery: 5 },
    bossrush: { id: 'bossrush', name: 'Boss Rush', countMult: 0.5, speedMult: 1.08, spawnDelayMult: 0.9, xpMult: 1.5, breakDur: 2.8, bossEvery: 1 },
    mission:  { id: 'mission',  name: 'Sector Mission', countMult: 1.0, speedMult: 1.06, spawnDelayMult: 0.9, xpMult: 1.25, breakDur: 2.4, bossEvery: 999 },
  };

  const MAPS = {
    sector7: {
      id: 'sector7',
      name: 'Sector 7',
      voidBg: '#090b0f',
      floorBg: '#12141a',
      usePattern: true,
      line1: 'rgba(255, 198, 72, 0.20)',
      line2: 'rgba(226, 232, 240, 0.10)',
      ring: 'rgba(0, 240, 255, 0.10)',
      barricades: [
        { x: 640, y: 420, w: 150, h: 36, kind: 'jersey' },
        { x: 1410, y: 420, w: 150, h: 36, kind: 'jersey' },
        { x: 640, y: 944, w: 150, h: 36, kind: 'jersey' },
        { x: 1410, y: 944, w: 150, h: 36, kind: 'jersey' },
        { x: 350, y: 600, w: 40, h: 200, kind: 'container' },
        { x: 1810, y: 600, w: 40, h: 200, kind: 'container' },
        { x: 1020, y: 210, w: 160, h: 36, kind: 'sandbag' },
        { x: 1020, y: 1154, w: 160, h: 36, kind: 'sandbag' },
        { x: 260, y: 250, w: 110, h: 52, kind: 'crate' },
        { x: 1830, y: 250, w: 110, h: 52, kind: 'crate' },
        { x: 260, y: 1098, w: 110, h: 52, kind: 'crate' },
        { x: 1830, y: 1098, w: 110, h: 52, kind: 'crate' },
      ],
    },
    biolab: {
      id: 'biolab',
      name: 'Bio-Lab 04',
      voidBg: '#061114',
      floorBg: '#0c1c22',
      usePattern: false,
      line1: 'rgba(34, 211, 238, 0.22)',
      line2: 'rgba(45, 212, 191, 0.14)',
      ring: 'rgba(45, 212, 191, 0.18)',
      barricades: [
        { x: 740, y: 360, w: 68, h: 68, kind: 'lab' },
        { x: 1392, y: 360, w: 68, h: 68, kind: 'lab' },
        { x: 740, y: 972, w: 68, h: 68, kind: 'lab' },
        { x: 1392, y: 972, w: 68, h: 68, kind: 'lab' },
        { x: 460, y: 636, w: 140, h: 42, kind: 'lab' },
        { x: 1600, y: 636, w: 140, h: 42, kind: 'lab' },
        { x: 1030, y: 180, w: 140, h: 40, kind: 'jersey' },
        { x: 1030, y: 1180, w: 140, h: 40, kind: 'jersey' },
      ],
    },
    outpost: {
      id: 'outpost',
      name: 'Red Outpost',
      voidBg: '#140c08',
      floorBg: '#231710',
      usePattern: false,
      line1: 'rgba(251, 146, 60, 0.20)',
      line2: 'rgba(245, 158, 11, 0.12)',
      ring: 'rgba(251, 146, 60, 0.16)',
      barricades: [
        { x: 560, y: 500, w: 50, h: 170, kind: 'container' },
        { x: 1590, y: 730, w: 50, h: 170, kind: 'container' },
        { x: 860, y: 290, w: 170, h: 44, kind: 'sandbag' },
        { x: 1170, y: 1066, w: 170, h: 44, kind: 'sandbag' },
        { x: 290, y: 310, w: 130, h: 52, kind: 'crate' },
        { x: 1780, y: 310, w: 130, h: 52, kind: 'crate' },
        { x: 290, y: 1038, w: 130, h: 52, kind: 'crate' },
        { x: 1780, y: 1038, w: 130, h: 52, kind: 'crate' },
      ],
    },
  };

  let BARRICADES = MAPS.sector7.barricades;

  function applyMapById(mapId) {
    const m = MAPS[mapId] || MAPS.sector7;
    game.mapId = m.id;
    BARRICADES = m.barricades;
  }

  // Streetlamps casting subtle glow pools
  const STREETLAMPS = [
    { x: 520, y: 310, r: 220, col: 'rgba(255, 204, 112, 0.10)' },
    { x: 1680, y: 310, r: 220, col: 'rgba(255, 204, 112, 0.10)' },
    { x: 520, y: 1090, r: 220, col: 'rgba(255, 204, 112, 0.10)' },
    { x: 1680, y: 1090, r: 220, col: 'rgba(255, 204, 112, 0.10)' },
    { x: 1100, y: 700, r: 300, col: 'rgba(0, 240, 255, 0.08)' },
    { x: 1100, y: 150, r: 200, col: 'rgba(130, 205, 255, 0.08)' },
    { x: 1100, y: 1250, r: 200, col: 'rgba(130, 205, 255, 0.08)' },
  ];

  // ==================== 2. MATH & UTILITY HELPERS ====================
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const distSq = (ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    return dx * dx + dy * dy;
  };
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const normAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const angleDiff = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const degToRad = (d) => (d * Math.PI) / 180;
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const randInt = (lo, hi) => Math.floor(rand(lo, hi + 1));

  function makeRoomCode() {
    let s = '';
    for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return s;
  }

  function sanitizeCode(raw) {
    return (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  }

  function sanitizeName(raw) {
    const cleaned = (raw || '').replace(/[^\w\s\-]/g, '').trim().slice(0, 14);
    return cleaned || 'SURVIVOR';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  // Circle vs AABB push-out resolution
  function resolveCircleAABB(ent, radius, rect) {
    const nearestX = clamp(ent.x, rect.x, rect.x + rect.w);
    const nearestY = clamp(ent.y, rect.y, rect.y + rect.h);
    const dx = ent.x - nearestX;
    const dy = ent.y - nearestY;
    const d2 = dx * dx + dy * dy;
    if (d2 >= radius * radius) return false;
    if (d2 > 0.0001) {
      const d = Math.sqrt(d2);
      const push = radius - d;
      ent.x += (dx / d) * push;
      ent.y += (dy / d) * push;
    } else {
      // Center is inside rect — push along smallest overlap axis
      const left = ent.x - rect.x;
      const right = rect.x + rect.w - ent.x;
      const top = ent.y - rect.y;
      const bottom = rect.y + rect.h - ent.y;
      const minO = Math.min(left, right, top, bottom);
      if (minO === left) ent.x = rect.x - radius;
      else if (minO === right) ent.x = rect.x + rect.w + radius;
      else if (minO === top) ent.y = rect.y - radius;
      else ent.y = rect.y + rect.h + radius;
    }
    return true;
  }

  function pointInRect(px, py, r, pad = 0) {
    return px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;
  }

  // Liang-Barsky segment vs AABB intersection check (for Smart-Aim line-of-sight)
  function segmentIntersectsRect(x1, y1, x2, y2, r) {
    let t0 = 0, t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const checks = [
      [-dx, x1 - r.x],
      [dx, r.x + r.w - x1],
      [-dy, y1 - r.y],
      [dy, r.y + r.h - y1],
    ];
    for (let i = 0; i < 4; i++) {
      const p = checks[i][0];
      const q = checks[i][1];
      if (Math.abs(p) < 1e-8) {
        if (q < 0) return false;
      } else {
        const t = q / p;
        if (p < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return t0 <= t1;
  }

  function hasLineOfSight(x1, y1, x2, y2) {
    for (let i = 0; i < BARRICADES.length; i++) {
      if (segmentIntersectsRect(x1, y1, x2, y2, BARRICADES[i])) return false;
    }
    return true;
  }

  function resolveWorldBounds(ent, radius) {
    ent.x = clamp(ent.x, WALL_PAD + radius, WORLD_W - WALL_PAD - radius);
    ent.y = clamp(ent.y, WALL_PAD + radius, WORLD_H - WALL_PAD - radius);
    for (let i = 0; i < BARRICADES.length; i++) {
      resolveCircleAABB(ent, radius, BARRICADES[i]);
    }
  }

  function getWeaponStats(weaponId, rarityIdx, upg = {}) {
    const base = WEAPON_BY_ID[weaponId] || WEAPONS[0];
    const rar = RARITIES[clamp(rarityIdx || 0, 0, RARITIES.length - 1)];
    const dmgRank = upg.damage || 0;
    const magRank = upg.mag || 0;
    const chipRank = upg.smartchip || 0;
    const pierceRank = upg.pierce || 0;
    const multiRank = upg.multishot || 0;
    const effRange = Math.round(base.range * (rar.rangeMult || 1));
    const autoFireRange = effRange;
    const bulletRange = Math.round(effRange * (base.bulletRangeMult || 1.15));
    return {
      ...base,
      rarityIdx: clamp(rarityIdx || 0, 0, RARITIES.length - 1),
      rarity: rar,
      dmg: Math.round(base.dmg * rar.dmgMult * (1 + dmgRank * 0.22)),
      rof: base.rof * rar.rofMult * (1 + (upg.rapidfire || 0) * 0.14),
      range: effRange,
      autoFireRange,
      bulletRange,
      rangeLabel: base.rangeLabel || 'MID',
      mag: Math.max(1, Math.round(base.mag * rar.magMult * (1 + magRank * 0.30))),
      reload: Math.max(0.45, base.reload * rar.rldMult * Math.pow(0.82, magRank)),
      aimConeHalfDeg: Math.min(65, base.baseAimDeg + rar.aimBonusDeg + chipRank * 11),
      trackSpeed: rar.trackSpeed + chipRank * 4.5,
      pellets: base.pellets + multiRank,
      pierce: base.pierce + pierceRank,
      critChance: Math.min(0.65, 0.06 + dmgRank * 0.06),
      isMelee: !!base.isMelee,
      arcDeg: base.arcDeg || 0,
    };
  }

  // ==================== 3. LOCAL STORAGE ====================
  const GAME_VERSION = 'v9.0.0';
  // Optional: drop an MP3 into the folder and set 'music.mp3' here to replace built-in synth music
  const CUSTOM_MUSIC_URL = '';
  const STORAGE_KEY = 'deadsector_save_v1';
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.stickMode !== 'twozone') parsed.stickMode = 'auto';
          if (parsed.smartAim === undefined) parsed.smartAim = true;
          if (typeof parsed.runsPlayed !== 'number') parsed.runsPlayed = 0;
          if (typeof parsed.lifetimeKills !== 'number') parsed.lifetimeKills = 0;
          if (typeof parsed.musicMuted !== 'boolean') parsed.musicMuted = false;
          if (typeof parsed.musicVol !== 'number') parsed.musicVol = 0.45;
          return parsed;
        }
      }
    } catch (_) {}
    return { callsign: 'SURVIVOR', colorIdx: 0, muted: false, bestWave: 0, bestKills: 0, runsPlayed: 0, lifetimeKills: 0, musicMuted: false, musicVol: 0.45, smartAim: true, stickMode: 'auto' };
  }
  function persistSave() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData)); } catch (_) {}
  }
  const saveData = loadSave();

  // ==================== 4. OBJECT POOL ====================
  class FixedPool {
    constructor(capacity, factory) {
      this.items = new Array(capacity);
      for (let i = 0; i < capacity; i++) {
        const obj = factory();
        obj.active = false;
        this.items[i] = obj;
      }
      this.cursor = 0;
    }
    spawn() {
      const len = this.items.length;
      for (let i = 0; i < len; i++) {
        const idx = (this.cursor + i) % len;
        if (!this.items[idx].active) {
          this.cursor = (idx + 1) % len;
          this.items[idx].active = true;
          return this.items[idx];
        }
      }
      // Overwrite oldest slot if completely saturated
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % len;
      this.items[idx].active = true;
      return this.items[idx];
    }
    clear() {
      for (let i = 0; i < this.items.length; i++) this.items[i].active = false;
    }
  }

  // ==================== 5. PROCEDURAL WEB AUDIO ====================
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
      this.muted = !!saveData.muted;
      this.lastTimes = {};
      this.xpCombo = 0;
      this.lastXpTime = 0;
    }
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try {
          this.ctx = new AC();
          const len = this.ctx.sampleRate * 0.4;
          this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const data = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        } catch (_) { return; }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    setMuted(m) {
      this.muted = m;
      saveData.muted = m;
      persistSave();
    }
    canPlay(key, minGap) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
      const now = this.ctx.currentTime;
      if (this.lastTimes[key] && now - this.lastTimes[key] < minGap) return false;
      this.lastTimes[key] = now;
      return true;
    }
    playNoise(dur, freq, q, gainVal, filterType = 'bandpass', startOff = 0) {
      const ctx = this.ctx;
      const t = ctx.currentTime + startOff;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(freq, t);
      flt.Q.setValueAtTime(q, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(flt).connect(g).connect(ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    }
    playTone(type, f1, f2, dur, gainVal, startOff = 0) {
      const ctx = this.ctx;
      const t = ctx.currentTime + startOff;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, t);
      if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    play(kind, param = 0) {
      switch (kind) {
        case 'pistol': {
          if (!this.canPlay('pis', 0.04)) return;
          const j = 0.94 + Math.random() * 0.12;
          this.playNoise(0.075, 2200 * j, 1.1, 0.15, 'highpass');
          this.playTone('triangle', 290 * j, 58, 0.09, 0.17);
          this.playTone('sine', 120 * j, 42, 0.07, 0.14);
          break;
        }
        case 'smg': {
          if (!this.canPlay('smg', 0.03)) return;
          const j = 0.92 + Math.random() * 0.16;
          this.playNoise(0.048, 2600 * j, 1.6, 0.11, 'bandpass');
          this.playTone('square', 360 * j, 115, 0.038, 0.06);
          this.playTone('sine', 165 * j, 62, 0.04, 0.07);
          break;
        }
        case 'shotgun': {
          if (!this.canPlay('sg', 0.08)) return;
          const j = 0.95 + Math.random() * 0.10;
          this.playNoise(0.24, 580 * j, 0.65, 0.27, 'lowpass');
          this.playNoise(0.11, 2900 * j, 0.9, 0.16, 'highpass');
          this.playTone('sine', 165 * j, 34, 0.22, 0.28);
          this.playTone('sawtooth', 110 * j, 32, 0.12, 0.11);
          break;
        }
        case 'carbine': {
          if (!this.canPlay('carb', 0.035)) return;
          const j = 0.94 + Math.random() * 0.12;
          this.playNoise(0.068, 2300 * j, 1.3, 0.14, 'bandpass');
          this.playTone('sawtooth', 470 * j, 100, 0.055, 0.075);
          this.playTone('sine', 145 * j, 48, 0.06, 0.11);
          break;
        }
        case 'plasma': {
          if (!this.canPlay('plas', 0.05)) return;
          const j = 0.95 + Math.random() * 0.10;
          this.playTone('sawtooth', 1120 * j, 190, 0.14, 0.09);
          this.playTone('sine', 700 * j, 240, 0.13, 0.11);
          this.playNoise(0.06, 3200 * j, 1.8, 0.07, 'bandpass');
          break;
        }
        case 'railgun': {
          if (!this.canPlay('rail', 0.06)) return;
          this.playTone('sawtooth', 1760, 110, 0.25, 0.14);
          this.playTone('sine', 240, 42, 0.22, 0.20);
          this.playNoise(0.16, 3100, 1.4, 0.18, 'bandpass');
          break;
        }
        case 'minigun': {
          if (!this.canPlay('mini', 0.028)) return;
          const j = 0.91 + Math.random() * 0.18;
          this.playNoise(0.045, 1900 * j, 1.1, 0.13, 'bandpass');
          this.playTone('square', 310 * j, 90, 0.036, 0.055);
          this.playTone('sine', 130 * j, 52, 0.04, 0.08);
          break;
        }
        case 'flamer': {
          if (!this.canPlay('flm', 0.045)) return;
          const j = 0.9 + Math.random() * 0.2;
          this.playNoise(0.12, 420 * j, 0.65, 0.13, 'lowpass');
          this.playTone('triangle', 120 * j, 75, 0.08, 0.05);
          break;
        }
        case 'katana':
          if (!this.canPlay('kat', 0.06)) return;
          this.playNoise(0.09, 3200 + Math.random() * 500, 1.4, 0.14, 'bandpass');
          this.playTone('triangle', 760, 190, 0.09, 0.08);
          break;
        case 'sledge':
          if (!this.canPlay('sldg', 0.12)) return;
          this.playTone('sine', 140, 38, 0.22, 0.22);
          this.playNoise(0.16, 460, 0.9, 0.22, 'lowpass');
          break;
        case 'chainsaw':
          if (!this.canPlay('csaw', 0.045)) return;
          this.playTone('sawtooth', 120 + Math.random() * 25, 92, 0.07, 0.08);
          this.playNoise(0.055, 1450, 1.2, 0.07, 'bandpass');
          break;
        case 'launcher': {
          if (!this.canPlay('lnch', 0.08)) return;
          this.playTone('sine', 210, 38, 0.30, 0.24);
          this.playNoise(0.22, 540, 0.8, 0.22, 'lowpass');
          this.playNoise(0.14, 1800, 1.4, 0.10, 'bandpass');
          break;
        }
        case 'hit':
          if (!this.canPlay('hit', 0.045)) return;
          this.playTone('triangle', param ? 1320 : 880, param ? 520 : 340, 0.04, param ? 0.09 : 0.05);
          break;
        case 'zdeath':
          if (!this.canPlay('zd', 0.055)) return;
          this.playNoise(0.11, 520, 0.9, 0.10, 'bandpass');
          this.playTone('sawtooth', 165, 52, 0.12, 0.07);
          break;
        case 'groan':
          if (!this.canPlay('groan', 2.4)) return;
          this.playTone('sawtooth', 112 + Math.random() * 22, 74, 0.36, 0.035);
          break;
        case 'lock':
          if (!this.canPlay('lock', 0.22)) return;
          this.playTone('sine', 1520, 1980, 0.045, 0.032);
          break;
        case 'reload':
          if (!this.canPlay('rld', 0.2)) return;
          this.playTone('square', 460, 240, 0.05, 0.05);
          this.playTone('square', 580, 760, 0.06, 0.05, 0.16);
          break;
        case 'dash':
          if (!this.canPlay('dash', 0.1)) return;
          this.playNoise(0.16, 900, 0.6, 0.12, 'bandpass');
          this.playTone('sine', 300, 95, 0.14, 0.08);
          break;
        case 'shock':
          if (!this.canPlay('shock', 0.12)) return;
          this.playTone('sawtooth', 260, 52, 0.26, 0.16);
          this.playNoise(0.18, 1200, 1.0, 0.12, 'bandpass');
          break;
        case 'lightning':
          if (!this.canPlay('lt', 0.07)) return;
          this.playNoise(0.08, 4200, 2.2, 0.08, 'highpass');
          this.playTone('sawtooth', 1800, 420, 0.07, 0.045);
          break;
        case 'spit':
          if (!this.canPlay('spit', 0.15)) return;
          this.playTone('sine', 440, 170, 0.14, 0.08);
          break;
        case 'acid':
          if (!this.canPlay('acid', 0.2)) return;
          this.playNoise(0.18, 2200, 1.5, 0.07, 'bandpass');
          break;
        case 'xp':
          if (!this.canPlay('xp', 0.05)) return;
          {
            const now = this.ctx.currentTime;
            if (now - this.lastXpTime > 0.7) this.xpCombo = 0;
            else this.xpCombo = Math.min(8, this.xpCombo + 1);
            this.lastXpTime = now;
            const scale = [523, 587, 659, 784, 880, 1046, 1175, 1318, 1568];
            const f = scale[this.xpCombo];
            this.playTone('sine', f, f * 1.12, 0.075, 0.045);
          }
          break;
        case 'levelup':
          if (!this.canPlay('lvl', 0.3)) return;
          [440, 554, 659, 880].forEach((f, i) => {
            this.playTone('triangle', f, f * 1.02, 0.28, 0.09, i * 0.065);
          });
          break;
        case 'wave':
          if (!this.canPlay('wave', 0.5)) return;
          this.playTone('sawtooth', 110, 110, 0.45, 0.08);
          this.playTone('sawtooth', 165, 155, 0.45, 0.06, 0.08);
          break;
        case 'downed':
          if (!this.canPlay('down', 0.3)) return;
          this.playTone('square', 340, 190, 0.22, 0.11);
          this.playTone('square', 220, 120, 0.32, 0.11, 0.20);
          break;
        case 'revive':
          if (!this.canPlay('rev', 0.2)) return;
          this.playTone('triangle', 523, 784, 0.18, 0.10);
          this.playTone('triangle', 784, 1046, 0.26, 0.10, 0.12);
          break;
        case 'hurt':
          if (!this.canPlay('hurt', 0.12)) return;
          this.playNoise(0.11, 420, 0.9, 0.14, 'lowpass');
          this.playTone('sawtooth', 150, 62, 0.13, 0.10);
          break;
        case 'click':
          if (!this.canPlay('clk', 0.04)) return;
          this.playTone('sine', 760, 520, 0.04, 0.05);
          break;
      }
    }
  }
  const sfx = new SoundFX();

  // ==================== 5b. DYNAMIC MUSIC ENGINE (SYNTH + MP3 SWAP) ====================
  class MusicEngine {
    constructor() {
      this.muted = !!saveData.musicMuted;
      this.vol = typeof saveData.musicVol === 'number' ? clamp(saveData.musicVol, 0, 1) : 0.45;
      this.step = 0;
      this.timer = null;
      this.audioEl = null;
      this.started = false;
      this.bassSeq = [55, 55, 65.41, 55, 73.42, 55, 65.41, 49.0]; // A1-C2-D2-G1 dark driving synth
      this.leadSeq = [220, 0, 261.63, 0, 293.66, 0, 329.63, 261.63, 220, 0, 196, 0, 261.63, 0, 246.94, 0];
    }
    unlock() {
      if (this.started) return;
      this.started = true;
      if (CUSTOM_MUSIC_URL) {
        this.audioEl = new Audio(CUSTOM_MUSIC_URL);
        this.audioEl.loop = true;
        this.audioEl.volume = this.muted ? 0 : this.vol;
        this.audioEl.play().catch(() => {});
        return;
      }
      this.startSynthLoop();
    }
    setMuted(flag) {
      this.muted = !!flag;
      saveData.musicMuted = this.muted;
      persistSave();
      if (this.audioEl) this.audioEl.volume = this.muted ? 0 : this.vol;
    }
    setVolume(v) {
      this.vol = clamp(v, 0, 1);
      saveData.musicVol = this.vol;
      persistSave();
      if (this.audioEl) this.audioEl.volume = this.muted ? 0 : this.vol;
    }
    startSynthLoop() {
      if (this.timer) return;
      const stepMs = 121; // ~124 BPM 16th-note pulse
      this.timer = setInterval(() => {
        if (this.muted || this.vol <= 0.01 || sfx.muted || !sfx.ctx || sfx.ctx.state !== 'running') return;
        const playing = game.phase === 'playing';
        const isBoss = playing && game.zombies && game.zombies.some((z) => z.typeIdx === 4);
        const now = sfx.ctx.currentTime;
        const master = this.vol * (playing ? 0.12 : 0.055);
        const s = this.step++;

        // Driving kick on beats 0, 4, 8, 12
        if (playing && s % 4 === 0) {
          const osc = sfx.ctx.createOscillator();
          const g = sfx.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(isBoss ? 128 : 112, now);
          osc.frequency.exponentialRampToValueAtTime(36, now + 0.11);
          g.gain.setValueAtTime(master * 1.45, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          osc.connect(g); g.connect(sfx.ctx.destination);
          osc.start(now); osc.stop(now + 0.13);
        }

        // Off-beat crisp hi-hat during combat
        if (playing && (s % 2 === 1)) {
          const buf = sfx.ctx.createBuffer(1, 900, sfx.ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
          const src = sfx.ctx.createBufferSource();
          src.buffer = buf;
          const flt = sfx.ctx.createBiquadFilter();
          flt.type = 'highpass'; flt.frequency.value = 6500;
          const g = sfx.ctx.createGain();
          g.gain.setValueAtTime(master * (isBoss ? 0.42 : 0.25), now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
          src.connect(flt); flt.connect(g); g.connect(sfx.ctx.destination);
          src.start(now); src.stop(now + 0.04);
        }

        // Rolling 8th-note synthwave bassline
        if (s % 2 === 0) {
          const note = this.bassSeq[(s >> 1) % this.bassSeq.length];
          const osc = sfx.ctx.createOscillator();
          const flt = sfx.ctx.createBiquadFilter();
          const g = sfx.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(isBoss ? note * 1.06 : note, now);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(isBoss ? 680 : (playing ? 460 : 280), now);
          g.gain.setValueAtTime(master * 0.72, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.connect(flt); flt.connect(g); g.connect(sfx.ctx.destination);
          osc.start(now); osc.stop(now + 0.19);
        }

        // Hype arp lead during active waves
        if (playing) {
          const lead = this.leadSeq[s % this.leadSeq.length];
          if (lead > 0) {
            const osc = sfx.ctx.createOscillator();
            const g = sfx.ctx.createGain();
            osc.type = isBoss ? 'sawtooth' : 'triangle';
            osc.frequency.setValueAtTime(isBoss ? lead * 1.5 : lead, now);
            g.gain.setValueAtTime(master * 0.28, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            osc.connect(g); g.connect(sfx.ctx.destination);
            osc.start(now); osc.stop(now + 0.15);
          }
        }
      }, stepMs);
    }
  }
  const music = new MusicEngine();

  // ==================== 6. DOM REFERENCES ====================
  const el = (id) => document.getElementById(id);
  const canvas = el('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  const dom = {
    damageVignette: el('damageVignette'),
    statusOverlay: el('statusOverlay'),
    dismissRotateBtn: el('dismissRotateBtn'),
    toastContainer: el('toastContainer'),

    lobbyOverlay: el('lobbyOverlay'),
    lobbyMuteBtn: el('lobbyMuteBtn'),
    menuView: el('menuView'),
    stagingView: el('stagingView'),
    callsignInput: el('callsignInput'),
    colorPicker: el('colorPicker'),
    playSoloBtn: el('playSoloBtn'),
    createRoomBtn: el('createRoomBtn'),
    joinCodeInput: el('joinCodeInput'),
    lobbyModeSelect: el('lobbyModeSelect'),
    lobbyMapSelect: el('lobbyMapSelect'),
    stageModeSelect: el('stageModeSelect'),
    stageMapSelect: el('stageMapSelect'),
    joinRoomBtn: el('joinRoomBtn'),
    joinSpectateBtn: el('joinSpectateBtn'),
    hostStartSpecBtn: el('hostStartSpecBtn'),
    specHudBar: el('specHudBar'),
    specPrevBtn: el('specPrevBtn'),
    specTargetLabel: el('specTargetLabel'),
    specNextBtn: el('specNextBtn'),
    specFreeCamBtn: el('specFreeCamBtn'),
    specDropInBtn: el('specDropInBtn'),
    lobbyError: el('lobbyError'),
    menuBestWave: el('menuBestWave'),

    roomCodeText: el('roomCodeText'),
    copyCodeBtn: el('copyCodeBtn'),
    netStatusBadge: el('netStatusBadge'),
    copyLinkBtn: el('copyLinkBtn'),
    inviteUrlPreview: el('inviteUrlPreview'),
    leaveRoomBtn: el('leaveRoomBtn'),
    startMatchBtn: el('startMatchBtn'),
    stagingHint: el('stagingHint'),
    squadCountBadge: el('squadCountBadge'),
    squadSlots: el('squadSlots'),

    hud: el('hud'),
    hudPlayerColorDot: el('hudPlayerColorDot'),
    hudHpBar: el('hudHpBar'),
    hudHpText: el('hudHpText'),
    hudLevelBadge: el('hudLevelBadge'),
    hudXpBar: el('hudXpBar'),
    hudSquadStrip: el('hudSquadStrip'),
    hudWaveText: el('hudWaveText'),
    missionObjBadge: el('missionObjBadge'),
    hudAliveText: el('hudAliveText'),
    hudKillsText: el('hudKillsText'),
    hudRoomBtn: el('hudRoomBtn'),
    hudRoomCode: el('hudRoomCode'),
    hudAimToggleBtn: el('hudAimToggleBtn'),
    hudStickModeBtn: el('hudStickModeBtn'),
    versionBadge: el('versionBadge'),
    padStatusBadge: el('padStatusBadge'),
    hudFullscreenBtn: el('hudFullscreenBtn'),
    hudMuteBtn: el('hudMuteBtn'),
    musicVolSlider: el('musicVolSlider'),
    musicMuteBtn: el('musicMuteBtn'),
    hudPauseBtn: el('hudPauseBtn'),

    waveBanner: el('waveBanner'),
    waveBannerTitle: el('waveBannerTitle'),
    waveBannerSub: el('waveBannerSub'),

    cratePrompt: el('cratePrompt'),
    crateRarityBadge: el('crateRarityBadge'),
    crateWeaponName: el('crateWeaponName'),
    crateStatsText: el('crateStatsText'),
    crateEquipBtn: el('crateEquipBtn'),
    crateSkipBtn: el('crateSkipBtn'),
    touchEquipBtn: el('touchEquipBtn'),

    hudSlot0Btn: el('hudSlot0Btn'),
    hudSlot0Rarity: el('hudSlot0Rarity'),
    hudSlot0Ammo: el('hudSlot0Ammo'),
    hudSlot0Icon: el('hudSlot0Icon'),
    hudSlot0Name: el('hudSlot0Name'),
    hudSlot0Sub: el('hudSlot0Sub'),
    hudSlot1Btn: el('hudSlot1Btn'),
    hudSlot1Rarity: el('hudSlot1Rarity'),
    hudSlot1Ammo: el('hudSlot1Ammo'),
    hudSlot1Icon: el('hudSlot1Icon'),
    hudSlot1Name: el('hudSlot1Name'),
    hudSlot1Sub: el('hudSlot1Sub'),
    hudDropWeaponBtn: el('hudDropWeaponBtn'),
    hudDropLabel: el('hudDropLabel'),
    hudUpgradesRow: el('hudUpgradesRow'),

    reloadBtn: el('reloadBtn'),
    reloadRing: el('reloadRing'),
    dashBtn: el('dashBtn'),
    dashRing: el('dashRing'),
    downedBanner: el('downedBanner'),
    downedTimerText: el('downedTimerText'),

    levelUpOverlay: el('levelUpOverlay'),
    draftSubtitle: el('draftSubtitle'),
    draftTimerWrap: el('draftTimerWrap'),
    draftTimerBar: el('draftTimerBar'),
    upgradeCards: el('upgradeCards'),

    pauseOverlay: el('pauseOverlay'),
    pauseTitle: el('pauseTitle'),
    pauseSub: el('pauseSub'),
    pauseWave: el('pauseWave'),
    pauseKills: el('pauseKills'),
    pauseLevel: el('pauseLevel'),
    lobbySettingsBtn: el('lobbySettingsBtn'),
    hudSettingsBtn: el('hudSettingsBtn'),
    pauseSettingsBtn: el('pauseSettingsBtn'),
    settingsOverlay: el('settingsOverlay'),
    settingsVersionTap: el('settingsVersionTap'),
    settingsFullscreenRow: el('settingsFullscreenRow'),
    closeSettingsBtn: el('closeSettingsBtn'),
    devCheatSection: el('devCheatSection'),
    devWeaponSelect: el('devWeaponSelect'),
    devRaritySelect: el('devRaritySelect'),
    devSpawnCrateBtn: el('devSpawnCrateBtn'),
    devLevelUpBtn: el('devLevelUpBtn'),
    devNextWaveBtn: el('devNextWaveBtn'),
    devSpawnBossBtn: el('devSpawnBossBtn'),
    devFullHealBtn: el('devFullHealBtn'),
    devGodModeBtn: el('devGodModeBtn'),
    devClearZombiesBtn: el('devClearZombiesBtn'),
    pauseLoadoutGrid: el('pauseLoadoutGrid'),
    pauseStatsGrid: el('pauseStatsGrid'),
    pauseUpgCount: el('pauseUpgCount'),
    pauseUpgradesList: el('pauseUpgradesList'),
    pauseModSection: el('pauseModSection'),
    pauseModList: el('pauseModList'),
    resumeBtn: el('resumeBtn'),
    quitToLobbyBtn: el('quitToLobbyBtn'),

    gameOverOverlay: el('gameOverOverlay'),
    goWave: el('goWave'),
    goKills: el('goKills'),
    goLevel: el('goLevel'),
    goDamage: el('goDamage'),
    goWeapon: el('goWeapon'),
    goBestNotice: el('goBestNotice'),
    playAgainBtn: el('playAgainBtn'),
    goLobbyBtn: el('goLobbyBtn'),

    disconnectOverlay: el('disconnectOverlay'),
    disconnectReason: el('disconnectReason'),
    disconnectSoloBtn: el('disconnectSoloBtn'),
    disconnectLobbyBtn: el('disconnectLobbyBtn'),
  };

  const DASH_CIRC = 2 * Math.PI * 34;
  const RLD_CIRC = 2 * Math.PI * 28;
  dom.dashRing.style.strokeDasharray = `${DASH_CIRC}`;
  dom.reloadRing.style.strokeDasharray = `${RLD_CIRC}`;

  function showToast(msg, kind = 'ok') {
    const div = document.createElement('div');
    div.className = 'toast' + (kind === 'warn' ? ' warn' : kind === 'error' ? ' error' : '');
    div.textContent = msg;
    dom.toastContainer.appendChild(div);
    setTimeout(() => {
      div.style.transition = 'opacity 0.25s, transform 0.25s';
      div.style.opacity = '0';
      div.style.transform = 'translateY(-6px)';
      setTimeout(() => div.remove(), 260);
    }, 2200);
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('fallback');
      }
      showToast(okMsg);
    } catch (_) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showToast(okMsg);
      } catch (e2) {
        showToast('Copy failed — share code manually', 'warn');
      }
    }
  }

  function getInviteUrl(code) {
    return `${window.location.origin}${window.location.pathname}?room=${code}`;
  }

  // ==================== 7. OFFSCREEN ASPHALT ARENA CACHE ====================
  let asphaltPattern = null;
  function buildAsphaltPattern() {
    const tile = document.createElement('canvas');
    tile.width = 512;
    tile.height = 512;
    const tc = tile.getContext('2d');
    tc.fillStyle = '#12141a';
    tc.fillRect(0, 0, 512, 512);

    // Subtle aggregate grain noise
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const s = Math.random() < 0.85 ? 1.5 : 2.5;
      const v = Math.random() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.16)';
      tc.fillStyle = v;
      tc.fillRect(x, y, s, s);
    }

    // Concrete slab grid seams
    tc.strokeStyle = 'rgba(255,255,255,0.032)';
    tc.lineWidth = 1.5;
    for (let p = 0; p < 512; p += 128) {
      tc.beginPath();
      tc.moveTo(p, 0);
      tc.lineTo(p, 512);
      tc.stroke();
      tc.beginPath();
      tc.moveTo(0, p);
      tc.lineTo(512, p);
      tc.stroke();
    }

    // Subtle asphalt cracks
    tc.strokeStyle = 'rgba(0,0,0,0.38)';
    tc.lineWidth = 1.4;
    const cracks = [
      [[42, 88], [76, 102], [112, 96], [134, 128]],
      [[312, 240], [344, 275], [372, 266], [412, 304]],
      [[192, 412], [218, 434], [250, 422]],
    ];
    for (const pts of cracks) {
      tc.beginPath();
      tc.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) tc.lineTo(pts[i][0], pts[i][1]);
      tc.stroke();
    }
    asphaltPattern = ctx.createPattern(tile, 'repeat');
  }

  // ==================== 8. INPUT MANAGER (DUAL FLOATING STICKS + DESKTOP) ====================
  const input = {
    isTouch: window.matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0),
    usedTouchOnce: false,
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseMoved: false,
    dashQueued: false,
    reloadQueued: false,
    leftStick: {
      active: false, pointerId: -1, baseX: 0, baseY: 0, curX: 0, curY: 0,
      dx: 0, dy: 0, mag: 0, sector: -1, maxR: 52,
    },
    rightStick: {
      active: false, pointerId: -1, baseX: 0, baseY: 0, curX: 0, curY: 0,
      dx: 0, dy: 0, mag: 0, angle: 0, armed: false, maxR: 52,
    },
    lastRawAim: 0,
    isGamepad: false,
    gamepad: {
      connected: false,
      index: -1,
      id: '',
      mx: 0,
      my: 0,
      aimX: 0,
      aimY: 0,
      aimMag: 0,
      aimAngle: 0,
      rt: 0,
      prevButtons: [],
      prevNavX: 0,
      prevNavY: 0,
      draftIndex: 0,
      menuIndex: 0,
      lastMenuId: '',
      rumbleCd: 0,
      gameOverLock: 0,
      warnedNonStandard: false,
    },
  };

  function setTouchMode(flag) {
    input.isTouch = flag;
    document.body.classList.toggle('is-touch', flag);
  }
  setTouchMode(input.isTouch);

  function setGamepadMode(flag) {
    if (input.isGamepad === flag) return;
    input.isGamepad = flag;
    document.body.classList.toggle('is-gamepad', flag);
    if (!flag) { clearMenuGamepadHighlight(); input.gamepad.lastMenuId = ''; }
    if (flag) {
      input.leftStick.active = false;
      input.leftStick.pointerId = -1;
      input.leftStick.dx = 0;
      input.leftStick.dy = 0;
      input.leftStick.mag = 0;
      input.leftStick.sector = -1;
      input.rightStick.active = false;
      input.rightStick.pointerId = -1;
      input.rightStick.dx = 0;
      input.rightStick.dy = 0;
      input.rightStick.mag = 0;
      input.rightStick.armed = false;
      input.mouseDown = false;
    }
  }

  function triggerRumble(strong = 0.35, weak = 0.15, durationMs = 70) {
    const gpState = input.gamepad;
    if (!input.isGamepad || !gpState.connected || gpState.rumbleCd > 0) return;
    if (typeof navigator.getGamepads !== 'function') return;
    try {
      const pads = navigator.getGamepads();
      const gp = pads && pads[gpState.index];
      const act = gp && gp.vibrationActuator;
      if (act && typeof act.playEffect === 'function') {
        gpState.rumbleCd = Math.max(0.05, durationMs / 1000);
        act.playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          strongMagnitude: clamp(strong, 0, 1),
          weakMagnitude: clamp(weak, 0, 1),
        }).catch(() => {});
      }
    } catch (_) {}
  }

  function gpBtnPressed(gp, idx) {
    const b = gp.buttons && gp.buttons[idx];
    return !!(b && (b.pressed || b.value > 0.5));
  }

  function gpBtnValue(gp, idx) {
    const b = gp.buttons && gp.buttons[idx];
    return b ? (typeof b.value === 'number' ? b.value : (b.pressed ? 1 : 0)) : 0;
  }

  function gpJustPressed(gp, idx) {
    const cur = gpBtnPressed(gp, idx);
    const prev = !!input.gamepad.prevButtons[idx];
    return cur && !prev;
  }

  function applyRadialDeadzone(x, y, dz = 0.18) {
    const mag = Math.hypot(x, y);
    if (mag < dz) return { x: 0, y: 0, mag: 0 };
    const norm = Math.min(1, (mag - dz) / (1 - dz));
    return { x: (x / mag) * norm, y: (y / mag) * norm, mag: norm };
  }

  function clearMenuGamepadHighlight() {
    document.querySelectorAll('.gp-focused').forEach((n) => n.classList.remove('gp-focused'));
  }

  function updateDraftGamepadHighlight() {
    clearMenuGamepadHighlight();
    const cards = dom.upgradeCards.querySelectorAll('.upg-card');
    if (!cards.length) return;
    input.gamepad.draftIndex = clamp(input.gamepad.draftIndex, 0, cards.length - 1);
    cards.forEach((c, i) => c.classList.toggle('gp-focused', i === input.gamepad.draftIndex));
  }

  function getActiveMenuContext() {
    if (game.draftActive) return null;
    if (!dom.disconnectOverlay.classList.contains('hidden')) {
      return { id: 'disconnect', root: dom.disconnectOverlay, backBtn: dom.disconnectLobbyBtn, defaultBtn: dom.disconnectSoloBtn };
    }
    if (!dom.gameOverOverlay.classList.contains('hidden')) {
      return { id: 'gameover', root: dom.gameOverOverlay, backBtn: dom.goLobbyBtn, defaultBtn: dom.playAgainBtn };
    }
    if (dom.settingsOverlay && !dom.settingsOverlay.classList.contains('hidden')) {
      return { id: 'settings', root: dom.settingsOverlay, backBtn: dom.closeSettingsBtn, defaultBtn: dom.closeSettingsBtn };
    }
    if (!dom.pauseOverlay.classList.contains('hidden')) {
      return { id: 'pause', root: dom.pauseOverlay, backBtn: null, defaultBtn: dom.resumeBtn };
    }
    if (!dom.lobbyOverlay.classList.contains('hidden')) {
      if (!dom.stagingView.classList.contains('hidden')) {
        return { id: 'staging', root: dom.stagingView, backBtn: dom.leaveRoomBtn, defaultBtn: dom.startMatchBtn };
      }
      return { id: 'menu', root: dom.lobbyOverlay, backBtn: null, defaultBtn: dom.playSoloBtn };
    }
    return null;
  }

  function getFocusableMenuButtons(root) {
    if (!root) return [];
    const list = Array.from(root.querySelectorAll('button'));
    return list.filter((b) => {
      if (b.disabled) return false;
      if (b.classList.contains('hidden')) return false;
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
  }

  function updateMenuGamepadHighlight(ctx) {
    const btns = getFocusableMenuButtons(ctx.root);
    if (!btns.length) return null;
    const gpState = input.gamepad;
    if (gpState.lastMenuId !== ctx.id) {
      gpState.lastMenuId = ctx.id;
      const defIdx = ctx.defaultBtn ? btns.indexOf(ctx.defaultBtn) : -1;
      gpState.menuIndex = defIdx >= 0 ? defIdx : 0;
    }
    gpState.menuIndex = clamp(gpState.menuIndex, 0, btns.length - 1);
    document.querySelectorAll('.gp-focused').forEach((n) => {
      if (n !== btns[gpState.menuIndex]) n.classList.remove('gp-focused');
    });
    if (input.isGamepad) btns[gpState.menuIndex].classList.add('gp-focused');
    return btns[gpState.menuIndex];
  }

  function findSpatialMenuTarget(btns, currentBtn, dirX, dirY) {
    if (!currentBtn || btns.length <= 1) return -1;
    const cur = currentBtn.getBoundingClientRect();
    const cx = cur.left + cur.width * 0.5;
    const cy = cur.top + cur.height * 0.5;
    let bestIdx = -1;
    let bestScore = Infinity;

    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (b === currentBtn) continue;
      const r = b.getBoundingClientRect();
      const bx = r.left + r.width * 0.5;
      const by = r.top + r.height * 0.5;
      const dx = bx - cx;
      const dy = by - cy;

      let primary = 0;
      let cross = 0;
      if (dirX > 0) {
        if (dx <= 6) continue;
        primary = dx;
        cross = Math.abs(dy);
      } else if (dirX < 0) {
        if (dx >= -6) continue;
        primary = -dx;
        cross = Math.abs(dy);
      } else if (dirY > 0) {
        if (dy <= 6) continue;
        primary = dy;
        cross = Math.abs(dx);
      } else if (dirY < 0) {
        if (dy >= -6) continue;
        primary = -dy;
        cross = Math.abs(dx);
      } else {
        continue;
      }

      // Strongly prefer buttons directly aligned along the pressed axis
      const score = primary + cross * 2.4;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function pollGamepad(rawDt) {
    const gpState = input.gamepad;
    if (gpState.rumbleCd > 0) gpState.rumbleCd = Math.max(0, gpState.rumbleCd - rawDt);
    if (gpState.gameOverLock > 0) gpState.gameOverLock = Math.max(0, gpState.gameOverLock - rawDt);
    if (typeof navigator.getGamepads !== 'function') return;

    let pads;
    try {
      pads = navigator.getGamepads();
    } catch (_) {
      return;
    }
    if (!pads) return;

    // Hot-plug safe pad selection: always switch to whichever connected pad has live input
    const padHasInput = (p) => {
      if (!p || !p.connected) return false;
      if (p.buttons && p.buttons.some((b) => b && (b.pressed || b.value > 0.25))) return true;
      const a = p.axes || [];
      return Math.hypot(a[0] || 0, a[1] || 0) > 0.22 || Math.hypot(a[2] || 0, a[3] || 0) > 0.22;
    };

    let gp = null;
    for (let i = 0; i < pads.length; i++) {
      if (padHasInput(pads[i])) {
        gp = pads[i];
        break;
      }
    }
    if (!gp && gpState.index >= 0 && pads[gpState.index] && pads[gpState.index].connected) {
      gp = pads[gpState.index];
    }
    if (!gp) {
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected) {
          gp = pads[i];
          break;
        }
      }
    }

    if (!gp) {
      if (dom.padStatusBadge) dom.padStatusBadge.classList.add('hidden');
      if (gpState.connected) {
        gpState.connected = false;
        gpState.index = -1;
        gpState.mx = 0;
        gpState.my = 0;
        gpState.aimMag = 0;
        gpState.rt = 0;
        gpState.prevButtons = [];
        setGamepadMode(false);
      }
      return;
    }

    if (!gpState.connected || gpState.index !== gp.index) {
      gpState.connected = true;
      gpState.index = gp.index;
      gpState.id = gp.id || 'Gamepad';
      gpState.prevButtons = new Array(gp.buttons ? gp.buttons.length : 0).fill(false);
      gpState.warnedNonStandard = false;
      if (gp.mapping && gp.mapping !== 'standard') {
        gpState.warnedNonStandard = true;
        showToast('Non-standard controller layout — buttons may vary', 'warn');
      }
    }

    const axes = gp.axes || [];
    const ls = applyRadialDeadzone(axes[0] || 0, axes[1] || 0, 0.18);
    const rs = applyRadialDeadzone(axes[2] || 0, axes[3] || 0, 0.18);
    const dpadX = (gpBtnPressed(gp, 15) ? 1 : 0) - (gpBtnPressed(gp, 14) ? 1 : 0);
    const dpadY = (gpBtnPressed(gp, 13) ? 1 : 0) - (gpBtnPressed(gp, 12) ? 1 : 0);

    let mx = ls.x;
    let my = ls.y;
    if (dpadX !== 0 || dpadY !== 0) {
      const dlen = Math.hypot(dpadX, dpadY);
      mx = dpadX / dlen;
      my = dpadY / dlen;
    }

    const rtVal = gpBtnValue(gp, 7);
    const ltVal = gpBtnValue(gp, 6);
    const anyBtn = gp.buttons && gp.buttons.some((b) => b && (b.pressed || b.value > 0.25));
    const hasActivity = anyBtn || ls.mag > 0.05 || rs.mag > 0.05;

    if (dom.padStatusBadge) dom.padStatusBadge.classList.toggle('hidden', !gpState.connected);

    if (hasActivity) {
      sfx.unlock();
      if (!input.isGamepad) {
        setGamepadMode(true);
        const mc = getActiveMenuContext();
        if (mc) updateMenuGamepadHighlight(mc);
      }
    }

    gpState.mx = mx;
    gpState.my = my;
    gpState.aimX = rs.x;
    gpState.aimY = rs.y;
    gpState.aimMag = rs.mag;
    gpState.rt = rtVal;
    if (rs.mag > 0.05) {
      gpState.aimAngle = Math.atan2(rs.y, rs.x);
      input.lastRawAim = gpState.aimAngle;
    }

    // Edge-triggered actions
    const aJust = gpJustPressed(gp, 0);     // A / Cross
    const bJust = gpJustPressed(gp, 1);     // B / Circle
    const xJust = gpJustPressed(gp, 2);     // X / Square
    const yJust = gpJustPressed(gp, 3);     // Y / Triangle
    const lbJust = gpJustPressed(gp, 4);    // LB / L1
    const rbJust = gpJustPressed(gp, 5);    // RB / R1
    const ltJust = ltVal > 0.45 && !(gpState.prevButtons[6]);
    const backJust = gpJustPressed(gp, 8);  // View / Share / Select
    const startJust = gpJustPressed(gp, 9); // Menu / Options / Start
    const r3Just = gpJustPressed(gp, 11);   // Right stick click
    const leftJust = gpJustPressed(gp, 14) || (ls.x < -0.55 && gpState.prevNavX >= -0.55);
    const rightJust = gpJustPressed(gp, 15) || (ls.x > 0.55 && gpState.prevNavX <= 0.55);
    const upJust = gpJustPressed(gp, 12) || (ls.y < -0.55 && gpState.prevNavY >= -0.55);
    const downJust = gpJustPressed(gp, 13) || (ls.y > 0.55 && gpState.prevNavY <= 0.55);
    gpState.prevNavX = ls.x;
    gpState.prevNavY = ls.y;

    const menuCtx = getActiveMenuContext();

    if (game.draftActive) {
      gpState.lastMenuId = 'draft';
      const cardCount = game.draftOptions.length;
      if (cardCount > 0) {
        if (leftJust || upJust || lbJust) {
          gpState.draftIndex = (gpState.draftIndex - 1 + cardCount) % cardCount;
          sfx.play('click');
          updateDraftGamepadHighlight();
        } else if (rightJust || downJust || rbJust) {
          gpState.draftIndex = (gpState.draftIndex + 1) % cardCount;
          sfx.play('click');
          updateDraftGamepadHighlight();
        } else if (aJust) {
          selectDraftCard(gpState.draftIndex);
        }
      }
    } else if (menuCtx) {
      // Allow Start/B to close pause modal directly even in live co-op
      if (menuCtx.id === 'pause' && (startJust || bJust)) {
        togglePause();
        clearMenuGamepadHighlight();
        gpState.lastMenuId = '';
      } else {
        const btns = getFocusableMenuButtons(menuCtx.root);
        let focused = updateMenuGamepadHighlight(menuCtx);
        if (btns.length > 0) {
          let moved = false;
          if (leftJust || rightJust || upJust || downJust) {
            const dx = rightJust ? 1 : leftJust ? -1 : 0;
            const dy = downJust ? 1 : upJust ? -1 : 0;
            const nextIdx = findSpatialMenuTarget(btns, focused, dx, dy);
            if (nextIdx >= 0) {
              gpState.menuIndex = nextIdx;
              moved = true;
            }
          } else if (rbJust) {
            gpState.menuIndex = (gpState.menuIndex + 1) % btns.length;
            moved = true;
          } else if (lbJust) {
            gpState.menuIndex = (gpState.menuIndex - 1 + btns.length) % btns.length;
            moved = true;
          }

          if (moved) {
            sfx.play('click');
            focused = updateMenuGamepadHighlight(menuCtx);
          } else if (aJust && (menuCtx.id !== 'gameover' || gpState.gameOverLock <= 0) && focused) {
            sfx.unlock();
            focused.click();
          } else if (startJust && menuCtx.defaultBtn && (menuCtx.id !== 'gameover' || gpState.gameOverLock <= 0)) {
            sfx.unlock();
            menuCtx.defaultBtn.click();
          } else if (bJust && menuCtx.backBtn) {
            sfx.unlock();
            menuCtx.backBtn.click();
          }
        }
      }
    } else if (game.phase === 'playing') {
      if (gpState.lastMenuId) {
        clearMenuGamepadHighlight();
        gpState.lastMenuId = '';
      }
      if (startJust) {
        togglePause();
      } else {
        const l3Just = gpJustPressed(gp, 10);
        const rtJust = rtVal > 0.45 && !(gpState.prevButtons[7]);
        if (l3Just || aJust || rbJust || ltJust) input.dashQueued = true;
        if (xJust || lbJust) input.reloadQueued = true;
        if (rtJust) {
          requestSwapWeapon();
          triggerRumble(0.16, 0.16, 45);
        }
        if (yJust) {
          if (game.activeCrateOffer) {
            equipCrateOffer();
            triggerRumble(0.28, 0.28, 70);
          }
        } else if (bJust) {
          if (game.activeCrateOffer && dom.crateSkipBtn) {
            dom.crateSkipBtn.click();
          } else {
            requestDropWeapon();
          }
        }
        if (backJust || r3Just) {
          dom.hudAimToggleBtn.click();
        }
      }
    }

    // Store button states for next frame's edge detection
    const len = gp.buttons ? gp.buttons.length : 0;
    if (gpState.prevButtons.length !== len) gpState.prevButtons = new Array(len).fill(false);
    for (let i = 0; i < len; i++) {
      gpState.prevButtons[i] = i === 6 ? (ltVal > 0.45) : (i === 7 ? (rtVal > 0.45) : gpBtnPressed(gp, i));
    }
  }

  window.addEventListener('gamepadconnected', (e) => {
    const gp = e.gamepad;
    if (!gp) return;
    input.gamepad.connected = true;
    input.gamepad.index = gp.index;
    input.gamepad.id = gp.id || 'Gamepad';
    input.gamepad.prevButtons = new Array(gp.buttons ? gp.buttons.length : 0).fill(false);
    setGamepadMode(true);
    const shortName = (gp.id || 'Controller').split('(')[0].trim().slice(0, 26);
    if (gp.mapping && gp.mapping !== 'standard') {
      input.gamepad.warnedNonStandard = true;
      showToast(`Controller ready (${shortName}) — non-standard mapping`, 'warn');
    } else {
      input.gamepad.warnedNonStandard = false;
      showToast(`Controller ready: ${shortName}`, 'ok');
    }
  });

  // Re-poll immediately when returning from iOS/Android Bluetooth Settings or tab switch
  window.addEventListener('focus', () => pollGamepad(0));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      pollGamepad(0);
      if (net.peer && !net.peer.destroyed && net.peer.disconnected) {
        try { net.peer.reconnect(); } catch (_) {}
      }
      if (game.mode === 'client' && !net.kickedByHost && !net.intentionalLeave && net.roomCode) {
        if (!net.hostConn || !net.hostConn.open) {
          scheduleClientReconnect(net.roomCode, 150);
        }
      }
    }
  });

  window.addEventListener('gamepaddisconnected', (e) => {
    if (e.gamepad && e.gamepad.index === input.gamepad.index) {
      input.gamepad.connected = false;
      input.gamepad.index = -1;
      input.gamepad.mx = 0;
      input.gamepad.my = 0;
      input.gamepad.aimMag = 0;
      input.gamepad.rt = 0;
      input.gamepad.prevButtons = [];
      setGamepadMode(false);
      showToast('Controller disconnected', 'warn');
    }
  });

  function snap8Way(dx, dy, stick) {
    const rawMag = Math.hypot(dx, dy);
    const norm = Math.min(1, rawMag / stick.maxR);
    if (norm < 0.16) {
      stick.mag = 0;
      stick.dx = 0;
      stick.dy = 0;
      stick.sector = -1;
      return;
    }
    const ang = Math.atan2(dy, dx);
    const step = Math.PI / 4; // 45° sectors -> 8 directions
    let sector = Math.round(ang / step);
    // Subtle hysteresis to prevent flickering on exact 22.5° seams
    if (stick.sector !== -1) {
      const prevAng = stick.sector * step;
      if (Math.abs(angleDiff(prevAng, ang)) < degToRad(26.5)) {
        sector = stick.sector;
      }
    }
    sector = ((sector % 8) + 8) % 8;
    const snappedAng = sector * step;
    // Effortless full speed once pushed past 42% of ring radius
    const speedMag = norm > 0.42 ? 1 : (norm - 0.16) / 0.26;
    stick.sector = sector;
    stick.mag = clamp(speedMag, 0.25, 1);
    stick.dx = Math.cos(snappedAng) * stick.mag;
    stick.dy = Math.sin(snappedAng) * stick.mag;
  }

  const STICK_DEADZONE = 0.14;
  const TWOZONE_ARM_MAG = 0.62;
  const TWOZONE_DISARM_MAG = 0.56;

  function updateRightStick(dx, dy, stick) {
    const rawMag = Math.hypot(dx, dy);
    const norm = Math.min(1, rawMag / stick.maxR);
    stick.mag = norm;
    if (norm < STICK_DEADZONE) {
      stick.dx = 0;
      stick.dy = 0;
      stick.armed = false;
      return;
    }
    const ang = Math.atan2(dy, dx);
    stick.angle = ang;
    stick.dx = Math.cos(ang) * norm;
    stick.dy = Math.sin(ang) * norm;
    input.lastRawAim = ang;
    if (saveData.stickMode === 'twozone') {
      if (stick.armed) {
        if (norm < TWOZONE_DISARM_MAG) stick.armed = false;
      } else if (norm >= TWOZONE_ARM_MAG) {
        stick.armed = true;
      }
    } else {
      stick.armed = true;
    }
  }

  function handleCanvasPointerDown(e) {
    sfx.unlock();
    music.unlock();
    if (input.isGamepad) setGamepadMode(false);
    if (game.phase === 'playing' && isLocalSpectating() && game.specFreeCam) {
      game.specDragActive = true;
      game.specDragX = e.clientX;
      game.specDragY = e.clientY;
      return;
    }
    if (game.phase !== 'playing') return;

    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      input.usedTouchOnce = true;
      if (!input.isTouch) setTouchMode(true);
      e.preventDefault();

      const halfW = window.innerWidth * 0.5;
      const pad = 62;
      if (e.clientX < halfW && !input.leftStick.active) {
        const s = input.leftStick;
        s.active = true;
        s.pointerId = e.pointerId;
        s.baseX = clamp(e.clientX, pad, halfW - 24);
        s.baseY = clamp(e.clientY, 80, window.innerHeight - pad);
        s.curX = e.clientX;
        s.curY = e.clientY;
        snap8Way(e.clientX - s.baseX, e.clientY - s.baseY, s);
      } else if (e.clientX >= halfW && !input.rightStick.active) {
        const s = input.rightStick;
        s.active = true;
        s.pointerId = e.pointerId;
        s.baseX = clamp(e.clientX, halfW + 24, window.innerWidth - pad);
        s.baseY = clamp(e.clientY, 80, window.innerHeight - pad);
        s.curX = e.clientX;
        s.curY = e.clientY;
        updateRightStick(e.clientX - s.baseX, e.clientY - s.baseY, s);
      }
    } else {
      // Desktop mouse
      if (input.isTouch && !input.usedTouchOnce) setTouchMode(false);
      if (e.button === 0) {
        input.mouseDown = true;
        input.mouseX = e.clientX;
        input.mouseY = e.clientY;
        input.mouseMoved = true;
      }
    }
  }

  function handleWindowPointerMove(e) {
    if (game.specDragActive && game.phase === 'playing' && isLocalSpectating() && game.specFreeCam) {
      const dx = (e.clientX - game.specDragX) / (camZoom || 1);
      const dy = (e.clientY - game.specDragY) / (camZoom || 1);
      game.specCamX = clamp(game.specCamX - dx, 80, WORLD_W - 80);
      game.specCamY = clamp(game.specCamY - dy, 80, WORLD_H - 80);
      game.specDragX = e.clientX;
      game.specDragY = e.clientY;
      return;
    }
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (input.leftStick.active && e.pointerId === input.leftStick.pointerId) {
        const s = input.leftStick;
        const dx = e.clientX - s.baseX;
        const dy = e.clientY - s.baseY;
        const d = Math.hypot(dx, dy);
        if (d > s.maxR) {
          s.curX = s.baseX + (dx / d) * s.maxR;
          s.curY = s.baseY + (dy / d) * s.maxR;
        } else {
          s.curX = e.clientX;
          s.curY = e.clientY;
        }
        snap8Way(dx, dy, s);
      } else if (input.rightStick.active && e.pointerId === input.rightStick.pointerId) {
        const s = input.rightStick;
        const dx = e.clientX - s.baseX;
        const dy = e.clientY - s.baseY;
        const d = Math.hypot(dx, dy);
        if (d > s.maxR) {
          s.curX = s.baseX + (dx / d) * s.maxR;
          s.curY = s.baseY + (dy / d) * s.maxR;
        } else {
          s.curX = e.clientX;
          s.curY = e.clientY;
        }
        updateRightStick(dx, dy, s);
      }
    } else {
      input.mouseX = e.clientX;
      input.mouseY = e.clientY;
      input.mouseMoved = true;
    }
  }

  function handleWindowPointerUp(e) {
    if (game.specDragActive) game.specDragActive = false;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (input.leftStick.active && e.pointerId === input.leftStick.pointerId) {
        input.leftStick.active = false;
        input.leftStick.pointerId = -1;
        input.leftStick.dx = 0;
        input.leftStick.dy = 0;
        input.leftStick.mag = 0;
        input.leftStick.sector = -1;
      } else if (input.rightStick.active && e.pointerId === input.rightStick.pointerId) {
        input.rightStick.active = false;
        input.rightStick.pointerId = -1;
        input.rightStick.dx = 0;
        input.rightStick.dy = 0;
        input.rightStick.mag = 0;
        input.rightStick.armed = false;
      }
    } else {
      if (e.button === 0) input.mouseDown = false;
    }
  }

  function resetSticks() {
    input.leftStick.active = false;
    input.leftStick.pointerId = -1;
    input.leftStick.dx = 0;
    input.leftStick.dy = 0;
    input.leftStick.mag = 0;
    input.leftStick.sector = -1;
    input.rightStick.active = false;
    input.rightStick.pointerId = -1;
    input.rightStick.dx = 0;
    input.rightStick.dy = 0;
    input.rightStick.mag = 0;
    input.rightStick.armed = false;
    input.mouseDown = false;
    input.keys.clear();
  }

  canvas.addEventListener('pointerdown', handleCanvasPointerDown, { passive: false });
  window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
  window.addEventListener('pointerup', handleWindowPointerUp, { passive: true });
  window.addEventListener('pointercancel', handleWindowPointerUp, { passive: true });
  window.addEventListener('contextmenu', (e) => { if (game.phase === 'playing') e.preventDefault(); });
  window.addEventListener('wheel', () => { if (game.phase === 'playing' && !game.draftActive) requestSwapWeapon(); }, { passive: true });

  window.addEventListener('keydown', (e) => {
    sfx.unlock();
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (input.isGamepad) setGamepadMode(false);
    const k = e.key.toLowerCase();
    input.keys.add(k);

    if (game.phase === 'playing') {
      if (k === ' ' || k === 'shift') {
        e.preventDefault();
        input.dashQueued = true;
      } else if (k === 'r') {
        input.reloadQueued = true;
      } else if (k === 'q') {
        requestSwapWeapon();
      } else if (k === 'g') {
        requestDropWeapon();
      } else if (k === 'e' && game.activeCrateOffer) {
        equipCrateOffer();
      } else if (k === 'p' || k === 'escape') {
        togglePause();
      } else if (game.draftActive && (k === '1' || k === '2' || k === '3')) {
        selectDraftCard(parseInt(k, 10) - 1);
      } else if (!game.draftActive && (k === '1' || k === '2')) {
        requestSwapWeapon(parseInt(k, 10) - 1);
      }
    } else if (game.phase === 'paused' && (k === 'p' || k === 'escape')) {
      togglePause();
    }
  });

  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });

  // Action buttons (touch-safe, stopPropagation so aim stick never triggers underneath)
  dom.dashBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sfx.unlock();
    input.dashQueued = true;
  });
  dom.reloadBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sfx.unlock();
    input.reloadQueued = true;
  });

  // Portrait orientation detector
  let rotateDismissed = false;
  function checkOrientation() {
    const isPortraitPhone = window.innerHeight > window.innerWidth && window.innerWidth <= 900;
    document.body.classList.toggle('show-rotate', isPortraitPhone && !rotateDismissed);
  }
  dom.dismissRotateBtn.addEventListener('click', () => {
    rotateDismissed = true;
    checkOrientation();
  });

  // ==================== 9. CANVAS & CAMERA ====================
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let camZoom = 1;
  const cam = { x: WORLD_W / 2, y: WORLD_H / 2, shake: 0, shakeX: 0, shakeY: 0 };

  function resizeCanvas() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    // Calibrate zoom so small phones and 4K monitors see balanced tactical space
    const zW = viewW / 1080;
    const zH = viewH / 610;
    camZoom = clamp(Math.min(zW, zH), 0.62, 1.38);
    checkOrientation();
  }
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 120));

  function screenToWorld(sx, sy) {
    return {
      x: cam.x + (sx - viewW * 0.5) / camZoom,
      y: cam.y + (sy - viewH * 0.5) / camZoom,
    };
  }

  function addShake(amount) {
    cam.shake = Math.min(14, cam.shake + amount);
  }

  // ==================== 10. POOLS & DECALS ====================
  const bulletPool = new FixedPool(180, () => ({
    active: false, id: 0, ownerId: '', x: 0, y: 0, vx: 0, vy: 0,
    dmg: 20, crit: false, knockback: 100, life: 1, maxLife: 1,
    radius: 4, pierce: 0, splash: 0, color: '#fde68a', hitSet: null,
  }));

  const particlePool = new FixedPool(260, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, size: 3, life: 0.4, maxLife: 0.4, color: '#fff', drag: 0.92,
  }));

  const dmgNumPool = new FixedPool(90, () => ({
    active: false, x: 0, y: 0, vy: -50, text: '', color: '#fff', life: 0.65, maxLife: 0.65, scale: 1,
  }));

  const gemPool = new FixedPool(140, () => ({
    active: false, id: 0, x: 0, y: 0, vx: 0, vy: 0, val: 14, bob: 0,
  }));

  const lightningArcs = []; // { x1,y1,x2,y2,life,maxLife }
  const afterimages = [];   // { x,y,angle,color,life }
  const acidProjs = [];     // { id,x1,y1,tx,ty,t,dur }
  const acidPools = [];     // { x,y,r,life,maxLife,tick }
  const shockRings = [];    // { x,y,r,maxR,color,life,maxLife }
  const decals = [];        // ring buffer max 130: { kind:'shell'|'splat', x,y,ang,r,col,alpha }
  const MAX_DECALS = 130;

  function addDecal(d) {
    if (decals.length >= MAX_DECALS) decals.shift();
    decals.push(d);
  }

  function spawnParticles(x, y, color, count, minSpd, maxSpd, minLife, maxLife, size = 3.2) {
    for (let i = 0; i < count; i++) {
      const p = particlePool.spawn();
      const ang = Math.random() * Math.PI * 2;
      const spd = rand(minSpd, maxSpd);
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.size = size * rand(0.65, 1.35);
      p.life = rand(minLife, maxLife);
      p.maxLife = p.life;
      p.color = color;
      p.drag = 0.89;
    }
  }

  function spawnDmgNum(x, y, text, color = '#ffffff', scale = 1) {
    const d = dmgNumPool.spawn();
    d.x = x + rand(-10, 10);
    d.y = y - 14;
    d.vy = -48 - Math.random() * 20;
    d.text = String(text);
    d.color = color;
    d.life = 0.68;
    d.maxLife = 0.68;
    d.scale = scale;
  }

  // ==================== 11. GAME STATE ====================
  let nextEntId = 1;
  const game = {
    mode: 'solo',          // 'solo' | 'host' | 'client'
    phase: 'lobby',        // 'lobby' | 'staging' | 'playing' | 'paused' | 'gameover'
    localId: 'local',
    players: [],           // array of player objects
    playerMap: {},
    zombies: [],           // active zombies
    crates: [],            // { id, x, y, weaponId, rarityIdx, bob, openP }
    wave: 1,
    waveToSpawn: 0,
    waveSpawnTimer: 0,
    waveClearTimer: 0,
    waveBannerTimer: 0,
    xp: 0,
    xpToNext: 110,
    level: 1,
    totalKills: 0,
    totalDamage: 0,
    timeScale: 1,
    elapsed: 0,
    godMode: false,
    devUnlocked: false,
    gameMode: 'survival',
    mapId: 'sector7',
    pendingJoinSpec: false,
    specTargetId: null,
    specFreeCam: false,
    specCamX: WORLD_W * 0.5,
    specCamY: WORLD_H * 0.5,
    specDragActive: false,
    specDragX: 0,
    specDragY: 0,
    hitstopTimer: 0,
    slashArcs: [],
    missionStage: 1,
    missionKillsStart: 0,
    missionBeacons: [],
    missionVictory: false,

    // Draft
    draftActive: false,
    draftOptions: [],
    draftTimer: 0,
    draftPickedMap: {},

    // Crate pickup
    activeCrateOffer: null,
    crateDismissedId: -1,

    // Net timers
    snapTimer: 0,
    inputTimer: 0,
    inputSeq: 0,
    pendingEvents: [],
    lastLockId: -1,
    smartAimEnabled: saveData.smartAim !== false,
    hurtFlash: 0,
  };

  function createPlayerObj(id, name, colorIdx, x, y, isSpectator = false) {
    const col = PLAYER_COLORS[colorIdx % PLAYER_COLORS.length];
    const p = {
      id,
      name,
      colorIdx: colorIdx % PLAYER_COLORS.length,
      color: col.hex,
      darkColor: col.dark,
      x, y, vx: 0, vy: 0,
      tx: x, ty: y,          // remote interpolation target
      tAim: 0,
      aimAngle: 0,
      radius: 16,
      hp: 100,
      maxHp: 100,
      state: isSpectator ? 'dead' : 'alive',        // 'alive' | 'downed' | 'dead'
      isSpectator: !!isSpectator,
      downedTimer: 0,
      reviveProg: 0,
      invuln: 0,
      flash: 0,
      weaponSlots: [{ weaponId: 'pistol', rarityIdx: 0, ammo: 14 }, null],
      activeSlot: 0,
      weaponId: 'pistol',
      rarityIdx: 0,
      ammo: 14,
      mag: 14,
      reloading: false,
      reloadTimer: 0,
      reloadDur: 1.05,
      fireCd: 0,
      burstLeft: 0,
      burstCd: 0,
      dashCd: 0,
      dashMaxCd: 2.2,
      dashTimer: 0,
      dashDx: 0,
      dashDy: 0,
      sawAngle: 0,
      sawHitCd: {},
      upgrades: {},          // { upgradeId: count }
      lockedId: -1,
      muzzleFlash: 0,
      kills: 0,
      damage: 0,
      // Latest input frame (for host sim)
      inMx: 0, inMy: 0, inRawAim: 0, inFire: false, inAutoFire: false, inDash: false, inRld: false, inSmart: true,
    };
    return p;
  }

  function getLocalPlayer() {
    return game.playerMap[game.localId] || null;
  }
  function getActiveSurvivors() { return game.players.filter((p) => !p.isSpectator); }
  function getLivingSurvivors() { return game.players.filter((p) => !p.isSpectator && p.state === 'alive'); }
  function isLocalSpectating() {
    const lp = getLocalPlayer();
    return !!(lp && lp.isSpectator);
  }
  function getSpectateTarget() {
    const list = getActiveSurvivors();
    if (!list.length) return null;
    if (game.specTargetId) {
      const exact = list.find((p) => p.id === game.specTargetId);
      if (exact && exact.state === 'alive') return exact;
    }
    const alive = list.find((p) => p.state === 'alive') || list[0];
    if (alive) game.specTargetId = alive.id;
    return alive;
  }
  function cycleSpectateTarget(dir) {
    const list = getActiveSurvivors();
    if (!list.length) return;
    game.specFreeCam = false;
    let idx = list.findIndex((p) => p.id === game.specTargetId);
    if (idx < 0) idx = 0;
    else idx = (idx + dir + list.length) % list.length;
    game.specTargetId = list[idx].id;
    updateSpectatorUI();
  }
  function getDevTargetPlayer() {
    const lp = getLocalPlayer();
    if (lp && !lp.isSpectator) return lp;
    return getSpectateTarget() || getLivingSurvivors()[0] || null;
  }
  function updateSpectatorUI() {
    const spec = isLocalSpectating() && game.phase === 'playing';
    document.body.classList.toggle('is-spectating', spec);
    if (dom.specHudBar) dom.specHudBar.classList.toggle('hidden', !spec);
    if (!spec) return;
    if (dom.specFreeCamBtn) dom.specFreeCamBtn.classList.toggle('active', game.specFreeCam);
    if (dom.specTargetLabel) {
      if (game.specFreeCam) {
        dom.specTargetLabel.textContent = 'FREE CAM';
      } else {
        const t = getSpectateTarget();
        if (t) {
          const w = WEAPON_BY_ID[t.weaponId];
          dom.specTargetLabel.textContent = `${t.name} · ${Math.round(t.hp)}/${Math.round(t.maxHp)} · ${w ? w.short : 'GUN'}`;
        } else {
          dom.specTargetLabel.textContent = 'NO SURVIVORS';
        }
      }
    }
  }
  function hostDropInSpectator(peerId) {
    const p = game.playerMap[peerId];
    if (!p || !p.isSpectator) return;
    const anchor = getLivingSurvivors()[0];
    p.isSpectator = false;
    p.state = 'alive';
    p.hp = p.maxHp;
    p.invuln = 2.5;
    p.x = anchor ? clamp(anchor.x + rand(-65, 65), 120, WORLD_W - 120) : WORLD_W * 0.5;
    p.y = anchor ? clamp(anchor.y + rand(-65, 65), 120, WORLD_H - 120) : WORLD_H * 0.5;
    resolveWorldBounds(p, p.radius);
    const m = net.roster.find((r) => r.id === peerId);
    if (m) m.isSpectator = false;
    shockRings.push({ x: p.x, y: p.y, r: 10, maxR: 110, color: p.color, life: 0.45, maxLife: 0.45 });
    showToast(`${p.name} dropped into the fight!`, 'ok');
    if (peerId === game.localId) {
      game.specFreeCam = false;
      updateSpectatorUI();
      updateHUD();
    }
    if (game.mode === 'host') {
      broadcast({ t: 'roster', roster: net.roster, gameMode: game.gameMode, mapId: game.mapId });
    }
  }

  // ==================== 12. PEERJS NETWORKING ====================
  const net = {
    peer: null,
    roomCode: '',
    isHost: false,
    connections: new Map(), // peerId -> DataConnection (host side)
    hostConn: null,         // DataConnection (client side)
    roster: [],             // [{ id, name, colorIdx, isHost }]
    status: 'idle',         // 'idle' | 'connecting' | 'ready' | 'error'
    bannedPeers: new Set(),
    kickedByHost: false,
    intentionalLeave: false,
    reconnectTimer: null,
    reconnectDeadline: 0,
  };

  function getPeerConfig() {
    return {
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun.cloudflare.com:3478' },
        ],
      },
    };
  }

  function setNetStatus(status, label) {
    net.status = status;
    dom.netStatusBadge.className = 'status-pill status-' + status;
    dom.netStatusBadge.textContent = label;
  }

  function teardownNetwork() {
    if (net.reconnectTimer) { clearTimeout(net.reconnectTimer); net.reconnectTimer = null; }
    net.reconnectDeadline = 0;
    net.kickedByHost = false;
    net.intentionalLeave = true;
    net.bannedPeers.clear();
    try {
      net.connections.forEach((c) => { try { c.close(); } catch (_) {} });
      net.connections.clear();
      if (net.hostConn) { try { net.hostConn.close(); } catch (_) {} net.hostConn = null; }
      if (net.peer) { try { net.peer.destroy(); } catch (_) {} net.peer = null; }
    } catch (_) {}
    net.roomCode = '';
    net.isHost = false;
    net.roster = [];
    setNetStatus('idle', 'OFFLINE');
  }

  function waitForPeerLib() {
    return new Promise((resolve, reject) => {
      if (typeof window.Peer !== 'undefined') return resolve();
      let tries = 0;
      const iv = setInterval(() => {
        if (typeof window.Peer !== 'undefined') { clearInterval(iv); resolve(); }
        else if (++tries > 40) { clearInterval(iv); reject(new Error('PeerJS library failed to load. Check connection or Play Solo.')); }
      }, 120);
    });
  }

  function pickUniqueColor(preferredIdx) {
    const taken = new Set(net.roster.map((r) => r.colorIdx));
    if (!taken.has(preferredIdx)) return preferredIdx;
    for (let i = 0; i < PLAYER_COLORS.length; i++) if (!taken.has(i)) return i;
    return preferredIdx;
  }

  function renderStagingRoster() {
    if (dom.stageModeSelect) {
      dom.stageModeSelect.value = game.gameMode;
      dom.stageModeSelect.disabled = !net.isHost;
    }
    if (dom.stageMapSelect) {
      dom.stageMapSelect.value = game.mapId;
      dom.stageMapSelect.disabled = !net.isHost;
    }
    if (dom.hostStartSpecBtn) dom.hostStartSpecBtn.classList.toggle('hidden', !net.isHost);
    dom.squadCountBadge.textContent = `${net.roster.length} / ${MAX_PLAYERS}`;
    dom.squadSlots.innerHTML = '';
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const m = net.roster[i];
      const div = document.createElement('div');
      if (m) {
        const col = PLAYER_COLORS[m.colorIdx % PLAYER_COLORS.length].hex;
        div.className = 'squad-slot';
        div.innerHTML = `
          <span class="slot-dot" style="background:${col};box-shadow:0 0 8px ${col}"></span>
          <span class="slot-name">${escapeHtml(m.name)}${m.id === game.localId ? ' (You)' : ''}</span>
          <span class="slot-tag ${m.isSpectator ? 'spec' : (m.isHost ? 'host' : '')}">${m.isSpectator ? 'SPEC' : (m.isHost ? 'HOST' : 'READY')}</span>
        `;
        if (net.isHost && !m.isHost) {
          const kb = document.createElement('button');
          kb.type = 'button';
          kb.className = 'slot-kick-btn';
          kb.textContent = 'KICK';
          kb.addEventListener('click', (ev) => {
            ev.stopPropagation();
            sfx.play('click');
            hostKickPlayer(m.id);
          });
          div.appendChild(kb);
        }
      } else {
        div.className = 'squad-slot empty';
        div.innerHTML = `<span class="slot-dot" style="background:#334155"></span><span class="slot-name">Open slot — share invite link</span>`;
      }
      dom.squadSlots.appendChild(div);
    }
    dom.startMatchBtn.disabled = !net.isHost || net.status !== 'ready';
    dom.startMatchBtn.style.display = net.isHost ? 'inline-flex' : 'none';
    dom.stagingHint.textContent = net.isHost
      ? (net.roster.length === 1 ? 'Share the link above or deploy solo-ready!' : `${net.roster.length} survivors linked — ready to deploy.`)
      : 'Waiting for host to deploy squad...';
  }

  function openStagingUI(code) {
    dom.menuView.classList.add('hidden');
    dom.stagingView.classList.remove('hidden');
    dom.roomCodeText.textContent = code;
    dom.inviteUrlPreview.textContent = getInviteUrl(code);
    dom.hudRoomCode.textContent = code;
    dom.hudRoomBtn.classList.remove('hidden');
    game.phase = 'staging';
    renderStagingRoster();
  }

  function hostKickPlayer(peerId) {
    if (!net.isHost || !peerId || peerId === game.localId) return;
    net.bannedPeers.add(peerId);
    const conn = net.connections.get(peerId);
    if (conn) {
      try { conn.send({ t: 'kicked', msg: 'You were removed from the room by the host.' }); } catch (_) {}
      setTimeout(() => { try { conn.close(); } catch (_) {} }, 120);
      net.connections.delete(peerId);
    }
    const rIdx = net.roster.findIndex((r) => r.id === peerId);
    const kickedName = rIdx !== -1 ? net.roster.splice(rIdx, 1)[0].name : 'Player';
    const pIdx = game.players.findIndex((p) => p.id === peerId);
    if (pIdx !== -1) game.players.splice(pIdx, 1);
    delete game.playerMap[peerId];
    if (game.specTargetId === peerId) game.specTargetId = null;
    broadcast({ t: 'roster', roster: net.roster, gameMode: game.gameMode, mapId: game.mapId });
    renderStagingRoster();
    renderPauseModeration();
    updateSpectatorUI();
    showToast(`Kicked ${kickedName}`, 'warn');
  }

  function renderPauseModeration() {
    if (!dom.pauseModSection || !dom.pauseModList) return;
    const canMod = net.isHost && game.mode === 'host';
    dom.pauseModSection.classList.toggle('hidden', !canMod);
    if (!canMod) return;
    const others = net.roster.filter((m) => !m.isHost);
    if (!others.length) {
      dom.pauseModList.innerHTML = '<div class="muted" style="font-size:11px;">No other players connected.</div>';
      return;
    }
    dom.pauseModList.innerHTML = '';
    for (const m of others) {
      const col = PLAYER_COLORS[m.colorIdx % PLAYER_COLORS.length].hex;
      const row = document.createElement('div');
      row.className = 'mod-row';
      row.innerHTML = `<div class="mod-row-left"><span class="slot-dot" style="background:${col};box-shadow:0 0 6px ${col}"></span><span>${escapeHtml(m.name)}${m.isSpectator ? ' (SPEC)' : ''}</span></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slot-kick-btn';
      btn.textContent = 'KICK';
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        sfx.play('click');
        hostKickPlayer(m.id);
      });
      row.appendChild(btn);
      dom.pauseModList.appendChild(row);
    }
  }

  async function hostCreateRoom(attempt = 0) {
    dom.lobbyError.textContent = '';
    try {
      await waitForPeerLib();
    } catch (err) {
      dom.lobbyError.textContent = err.message;
      return;
    }
    teardownNetwork();
    const code = makeRoomCode();
    net.roomCode = code;
    net.intentionalLeave = false;
    net.kickedByHost = false;
    net.isHost = true;
    game.mode = 'host';
    setNetStatus('connecting', 'CREATING...');
    openStagingUI(code);

    const peer = new window.Peer(PEER_PREFIX + code, getPeerConfig());
    net.peer = peer;

    peer.on('open', (id) => {
      game.localId = id;
      net.roster = [{ id, name: sanitizeName(dom.callsignInput.value), colorIdx: saveData.colorIdx, isHost: true }];
      setNetStatus('ready', 'ROOM LIVE');
      renderStagingRoster();
    });

    peer.on('disconnected', () => {
      if (net.intentionalLeave || peer.destroyed) return;
      setNetStatus('connecting', 'RECONNECTING...');
      setTimeout(() => {
        if (!peer.destroyed && peer.disconnected && !net.intentionalLeave) {
          try { peer.reconnect(); } catch (_) {}
        }
      }, 600);
    });

    peer.on('error', (err) => {
      if (err.type === 'unavailable-id' && attempt < 4) {
        hostCreateRoom(attempt + 1);
        return;
      }
      if (err.type === 'network' || err.type === 'disconnected' || err.type === 'server-error' || err.type === 'socket-error') {
        if (!document.hidden) setNetStatus('connecting', 'RECONNECTING...');
        setTimeout(() => {
          if (!peer.destroyed && peer.disconnected && !net.intentionalLeave) {
            try { peer.reconnect(); } catch (_) {}
          }
        }, 1200);
        return;
      }
      setNetStatus('error', 'ERROR');
      dom.lobbyError.textContent = `Network error: ${err.type || err.message}`;
      showToast('Room connection issue — try again', 'error');
    });

    peer.on('connection', (conn) => {
      conn.on('open', () => {
        if (net.roster.length >= MAX_PLAYERS) {
          conn.send({ t: 'reject', msg: 'Room is full (4/4 max).' });
          setTimeout(() => { try { conn.close(); } catch (_) {} }, 250);
          return;
        }
        net.connections.set(conn.peer, conn);
      });

      conn.on('data', (msg) => hostHandleMessage(conn, msg));

      conn.on('close', () => {
        net.connections.delete(conn.peer);
        const idx = net.roster.findIndex((r) => r.id === conn.peer);
        if (idx !== -1) {
          const left = net.roster.splice(idx, 1)[0];
          showToast(`${left.name} left the squad`, 'warn');
        }
        if (game.phase === 'staging') {
          broadcast({ t: 'roster', roster: net.roster, gameMode: game.gameMode, mapId: game.mapId });
          renderStagingRoster();
        } else if (game.phase === 'playing' || game.phase === 'gameover') {
          const pIdx = game.players.findIndex((p) => p.id === conn.peer);
          if (pIdx !== -1) {
            delete game.playerMap[conn.peer];
            game.players.splice(pIdx, 1);
            if (game.draftActive) {
              game.draftPickedMap[conn.peer] = true;
              checkDraftComplete();
            }
          }
        }
        renderPauseModeration();
      });
    });
  }

  function scheduleClientReconnect(code, delayMs = 1000) {
    if (net.intentionalLeave || net.kickedByHost || !net.peer || net.peer.destroyed) return;
    if (net.reconnectTimer) return;
    if (net.reconnectDeadline && Date.now() >= net.reconnectDeadline) {
      net.reconnectDeadline = 0;
      if (game.phase === 'playing' || game.phase === 'paused' || game.phase === 'gameover') {
        showDisconnect('Lost connection to host (timed out after 10s).');
      } else {
        showToast('Disconnected from host', 'error');
        returnToMenuView();
      }
      return;
    }
    net.reconnectTimer = setTimeout(() => {
      net.reconnectTimer = null;
      if (net.hostConn && net.hostConn.open) return;
      if (typeof net._connectToHost === 'function') net._connectToHost();
    }, delayMs);
  }

  async function clientJoinRoom(rawCode, asSpectator = false) {
    game.pendingJoinSpec = !!asSpectator;
    const code = sanitizeCode(rawCode);
    dom.lobbyError.textContent = '';
    if (code.length !== 5) {
      dom.lobbyError.textContent = 'Enter a valid 5-character room code.';
      return;
    }
    try {
      await waitForPeerLib();
    } catch (err) {
      dom.lobbyError.textContent = err.message;
      return;
    }
    teardownNetwork();
    net.roomCode = code;
    net.isHost = false;
    net.intentionalLeave = false;
    net.kickedByHost = false;
    game.mode = 'client';
    setNetStatus('connecting', 'JOINING...');
    openStagingUI(code);

    const peer = new window.Peer(undefined, getPeerConfig());
    net.peer = peer;

    const connectToHost = () => {
      if (net.intentionalLeave || net.kickedByHost || peer.destroyed) return;
      if (peer.disconnected) {
        try { peer.reconnect(); } catch (_) {}
      }
      const conn = peer.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
      net.hostConn = conn;

      conn.on('open', () => {
        if (net.reconnectTimer) { clearTimeout(net.reconnectTimer); net.reconnectTimer = null; }
        net.reconnectDeadline = 0;
        setNetStatus('ready', 'CONNECTED');
        conn.send({
          t: 'hello',
          name: sanitizeName(dom.callsignInput.value),
          colorIdx: saveData.colorIdx,
          isSpectator: !!game.pendingJoinSpec,
        });
      });

      conn.on('data', (msg) => clientHandleMessage(msg));

      conn.on('close', () => {
        if (net.intentionalLeave || net.kickedByHost) return;
        if (game.phase === 'playing' || game.phase === 'paused' || game.phase === 'gameover' || game.phase === 'staging') {
          if (!net.reconnectDeadline) {
            net.reconnectDeadline = Date.now() + 10000;
            showToast('Connection hiccup — reconnecting...', 'warn');
          }
          setNetStatus('connecting', 'RECONNECTING...');
          scheduleClientReconnect(code, 1000);
        }
      });

      conn.on('error', () => {
        if (net.intentionalLeave || net.kickedByHost) return;
        setNetStatus('connecting', 'RECONNECTING...');
        if (!net.reconnectDeadline) net.reconnectDeadline = Date.now() + 10000;
        scheduleClientReconnect(code, 1200);
      });
    };

    net._connectToHost = connectToHost;

    peer.on('open', (id) => {
      game.localId = id;
      connectToHost();
    });

    peer.on('disconnected', () => {
      if (net.intentionalLeave || net.kickedByHost || peer.destroyed) return;
      setNetStatus('connecting', 'RECONNECTING...');
      setTimeout(() => {
        if (!peer.destroyed && peer.disconnected && !net.intentionalLeave && !net.kickedByHost) {
          try { peer.reconnect(); } catch (_) {}
        }
      }, 600);
    });

    peer.on('error', (err) => {
      if (net.intentionalLeave || net.kickedByHost) return;
      if (err.type === 'network' || err.type === 'disconnected' || err.type === 'server-error' || err.type === 'socket-error') {
        if (!document.hidden) setNetStatus('connecting', 'RECONNECTING...');
        setTimeout(() => {
          if (!peer.destroyed && peer.disconnected && !net.intentionalLeave && !net.kickedByHost) {
            try { peer.reconnect(); } catch (_) {}
          }
        }, 1200);
        return;
      }
      if (err.type === 'peer-unavailable' && net.reconnectDeadline && Date.now() < net.reconnectDeadline) {
        scheduleClientReconnect(code, 1400);
        return;
      }
      setNetStatus('error', 'NOT FOUND');
      const msg = err.type === 'peer-unavailable'
        ? `Room ${code} not found. Check the code.`
        : `Connection error: ${err.type || err.message}`;
      showToast(msg, 'error');
      returnToMenuView();
      dom.lobbyError.textContent = msg;
    });
  }

  function broadcast(payload) {
    net.connections.forEach((conn) => {
      if (conn.open) {
        try { conn.send(payload); } catch (_) {}
      }
    });
  }

  function hostHandleMessage(conn, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'hello') {
      if (net.bannedPeers.has(conn.peer)) {
        try { conn.send({ t: 'kicked', msg: 'You were removed from this room by the host.' }); } catch (_) {}
        setTimeout(() => { try { conn.close(); } catch (_) {} }, 100);
        return;
      }
      if (net.roster.some((r) => r.id === conn.peer)) {
        net.connections.set(conn.peer, conn);
        if (game.phase === 'playing' || game.phase === 'paused' || game.phase === 'gameover') {
          conn.send({ t: 'start', roster: net.roster, wave: game.wave, gameMode: game.gameMode, mapId: game.mapId });
        } else {
          conn.send({ t: 'roster', roster: net.roster, gameMode: game.gameMode, mapId: game.mapId });
        }
        return;
      }
      const col = pickUniqueColor(clamp(msg.colorIdx | 0, 0, PLAYER_COLORS.length - 1));
      const member = { id: conn.peer, name: sanitizeName(msg.name), colorIdx: col, isHost: false, isSpectator: !!msg.isSpectator };
      net.roster.push(member);
      showToast(`${member.name} joined${member.isSpectator ? ' as spectator' : ' the squad'}!`);
      sfx.play('click');

      if (game.phase === 'playing') {
        const anchor = getLivingSurvivors()[0];
        const sx = anchor ? clamp(anchor.x + rand(-60, 60), 120, WORLD_W - 120) : WORLD_W / 2;
        const sy = anchor ? clamp(anchor.y + rand(-60, 60), 120, WORLD_H - 120) : WORLD_H / 2;
        const np = createPlayerObj(member.id, member.name, member.colorIdx, sx, sy, !!member.isSpectator);
        resolveWorldBounds(np, np.radius);
        game.players.push(np);
        game.playerMap[member.id] = np;
        conn.send({ t: 'start', roster: net.roster, wave: game.wave, gameMode: game.gameMode, mapId: game.mapId });
      } else {
        broadcast({ t: 'roster', roster: net.roster, gameMode: game.gameMode, mapId: game.mapId });
        renderStagingRoster();
      }
    } else if (msg.t === 'in') {
      const p = game.playerMap[conn.peer];
      if (!p) return;
      p.inMx = clamp(+msg.mx || 0, -1, 1);
      p.inMy = clamp(+msg.my || 0, -1, 1);
      p.inRawAim = Number.isFinite(msg.ra) ? msg.ra : p.aimAngle;
      p.inFire = !!msg.f;
      p.inAutoFire = !!msg.af;
      p.inSmart = msg.sa !== false;
      if (msg.d) p.inDash = true;
      if (msg.r) p.inRld = true;
    } else if (msg.t === 'draft_pick') {
      applyDraftPick(conn.peer, msg.idx | 0);
    } else if (msg.t === 'crate_act') {
      if (msg.equip) hostEquipCrateForPlayer(conn.peer, msg.crateId);
    } else if (msg.t === 'swap_wep') {
      hostSwapWeaponForPlayer(conn.peer, msg.slot);
    } else if (msg.t === 'drop_wep') {
      hostDropWeaponForPlayer(conn.peer);
    } else if (msg.t === 'spec_drop_in') {
      hostDropInSpectator(conn.peer);
    }
  }

  function clientHandleMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.t) {
      case 'kicked':
        net.kickedByHost = true;
        if (net.reconnectTimer) { clearTimeout(net.reconnectTimer); net.reconnectTimer = null; }
        showToast(msg.msg || 'Removed by host', 'error');
        returnToMenuView();
        dom.lobbyError.textContent = msg.msg || 'Removed by host.';
        break;
      case 'reject':
        net.kickedByHost = true;
        showToast(msg.msg || 'Unable to join room', 'error');
        returnToMenuView();
        dom.lobbyError.textContent = msg.msg || 'Unable to join room';
        break;
      case 'roster':
        net.roster = msg.roster || [];
        if (msg.gameMode && GAME_MODES[msg.gameMode]) game.gameMode = msg.gameMode;
        if (msg.mapId && MAPS[msg.mapId]) applyMapById(msg.mapId);
        renderStagingRoster();
        break;
      case 'start':
        if (msg.roster) net.roster = msg.roster;
        if (msg.gameMode && GAME_MODES[msg.gameMode]) game.gameMode = msg.gameMode;
        if (msg.mapId && MAPS[msg.mapId]) applyMapById(msg.mapId);
        initMatchFromRoster(false);
        break;
      case 'snap':
        applySnapshot(msg);
        break;
      case 'draft_start':
        openDraftUI(msg.level, msg.options, msg.dur);
        break;
      case 'draft_end':
        closeDraftUI();
        break;
      case 'crate_offer':
        showCrateOffer(msg.crate);
        break;
      case 'gameover':
        showGameOverModal(msg.stats);
        break;
      case 'restart':
        initMatchFromRoster(false);
        break;
    }
  }

  // ==================== 13. MATCH INIT & RESET ====================
  function resetPools() {
    bulletPool.clear();
    particlePool.clear();
    dmgNumPool.clear();
    gemPool.clear();
    lightningArcs.length = 0;
    afterimages.length = 0;
    acidProjs.length = 0;
    acidPools.length = 0;
    shockRings.length = 0;
    decals.length = 0;
  }

  function initMatchFromRoster(isHostOrSolo) {
    resetPools();
    resetSticks();
    game.zombies = [];
    game.crates = [];
    game.players = [];
    game.playerMap = {};
    game.pendingEvents = [];

    const cx = WORLD_W * 0.5;
    const cy = WORLD_H * 0.5;
    const offsets = [[-45, -35], [45, -35], [-45, 35], [45, 35]];

    const roster = net.roster.length > 0
      ? net.roster
      : [{ id: game.localId, name: sanitizeName(dom.callsignInput.value), colorIdx: saveData.colorIdx, isHost: true }];

    roster.forEach((m, i) => {
      const off = offsets[i % offsets.length];
      const p = createPlayerObj(m.id, m.name, m.colorIdx, cx + off[0], cy + off[1], !!m.isSpectator);
      resolveWorldBounds(p, p.radius);
      game.players.push(p);
      game.playerMap[p.id] = p;
    });

    game.wave = 1;
    game.waveToSpawn = 0;
    game.waveSpawnTimer = 0.6;
    game.waveClearTimer = 0;
    game.xp = 0;
    game.xpToNext = 95;
    game.level = 1;
    game.totalKills = 0;
    game.totalDamage = 0;
    game.timeScale = 1;
    game.elapsed = 0;
    game.draftActive = false;
    game.draftOptions = [];
    game.draftPickedMap = {};
    game.activeCrateOffer = null;
    game.crateDismissedId = -1;
    game.hurtFlash = 0;
    game.lastLockId = -1;

    const lp = getLocalPlayer();
    if (lp) {
      cam.x = lp.x;
      cam.y = lp.y;
      dom.hudPlayerColorDot.style.background = lp.color;
      dom.hudPlayerColorDot.style.boxShadow = `0 0 9px ${lp.color}`;
    }

    dom.lobbyOverlay.classList.add('hidden');
    dom.pauseOverlay.classList.add('hidden');
    dom.gameOverOverlay.classList.add('hidden');
    dom.disconnectOverlay.classList.add('hidden');
    dom.levelUpOverlay.classList.add('hidden');
    dom.cratePrompt.classList.add('hidden');
    if (dom.touchEquipBtn) dom.touchEquipBtn.classList.add('hidden');
    dom.downedBanner.classList.add('hidden');
    dom.hud.classList.remove('hidden');

    if (game.mode === 'solo') dom.hudRoomBtn.classList.add('hidden');
    else {
      dom.hudRoomBtn.classList.remove('hidden');
      dom.hudRoomCode.textContent = net.roomCode;
    }

    applyMapById(game.mapId);
    game.specFreeCam = false;
    game.specTargetId = null;
    game.hitstopTimer = 0;
    game.slashArcs = [];
    game.missionStage = 1;
    game.missionKillsStart = 0;
    game.missionBeacons = [];
    game.missionVictory = false;
    if (dom.missionObjBadge) dom.missionObjBadge.classList.toggle('hidden', game.gameMode !== 'mission');
    game.specCamX = WORLD_W * 0.5;
    game.specCamY = WORLD_H * 0.5;
    game.phase = 'playing';
    updateSpectatorUI();
    if (isHostOrSolo) startWave(1);
    else showWaveBanner(1, 'SQUAD DEPLOYED');
    updateHUD();
  }

  function startSoloGame() {
    teardownNetwork();
    game.mode = 'solo';
    game.localId = 'local';
    net.roster = [{ id: 'local', name: sanitizeName(dom.callsignInput.value), colorIdx: saveData.colorIdx, isHost: true }];
    initMatchFromRoster(true);
  }

  function showDisconnect(reason) {
    resetSticks();
    game.phase = 'lobby';
    dom.hud.classList.add('hidden');
    dom.levelUpOverlay.classList.add('hidden');
    dom.pauseOverlay.classList.add('hidden');
    dom.disconnectReason.textContent = reason;
    dom.disconnectOverlay.classList.remove('hidden');
    teardownNetwork();
  }

  function returnToMenuView() {
    teardownNetwork();
    resetSticks();
    game.phase = 'lobby';
    dom.hud.classList.add('hidden');
    dom.levelUpOverlay.classList.add('hidden');
    dom.pauseOverlay.classList.add('hidden');
    dom.gameOverOverlay.classList.add('hidden');
    dom.disconnectOverlay.classList.add('hidden');
    dom.cratePrompt.classList.add('hidden');
    if (dom.touchEquipBtn) dom.touchEquipBtn.classList.add('hidden');
    document.body.classList.remove('is-spectating');
    if (dom.specHudBar) dom.specHudBar.classList.add('hidden');
    dom.lobbyOverlay.classList.remove('hidden');
    dom.stagingView.classList.add('hidden');
    dom.menuView.classList.remove('hidden');
    dom.hudRoomBtn.classList.add('hidden');
    updateBestDisplay();
  }

  function updateBestDisplay() {
    const runs = saveData.runsPlayed || 0;
    const totK = saveData.lifetimeKills || 0;
    dom.menuBestWave.textContent = runs > 0
      ? `WAVE ${saveData.bestWave || 0} · ${saveData.bestKills || 0} BEST · ${runs} RUNS · ${totK} TOTAL`
      : `WAVE ${saveData.bestWave || 0} · ${saveData.bestKills || 0} KILLS`;
  }

  // ==================== 14. WAVES & SPAWNING (HOST / SOLO) ====================
  function showWaveBanner(wave, sub) {
    dom.waveBannerTitle.textContent = `WAVE ${wave}`;
    dom.waveBannerSub.textContent = sub;
    dom.waveBanner.classList.remove('hidden');
    // Re-trigger animation cleanly
    dom.waveBanner.style.animation = 'none';
    void dom.waveBanner.offsetWidth;
    dom.waveBanner.style.animation = '';
    game.waveBannerTimer = 2.6;
  }

  function startWave(w) {
    game.wave = w;
    const gm = GAME_MODES[game.gameMode] || GAME_MODES.survival;
    const pCount = Math.max(1, getActiveSurvivors().length);
    const isBoss = (w % gm.bossEvery === 0);
    game.waveToSpawn = Math.max(2, Math.round((8 + w * 4.5) * (1 + (pCount - 1) * 0.55) * gm.countMult));
    game.waveSpawnTimer = 0.5 * gm.spawnDelayMult;
    game.waveClearTimer = 0;

    // Revive any eliminated non-spectator teammates at start of a fresh wave!
    for (const p of game.players) {
      if (!p.isSpectator && p.state === 'dead') {
        p.state = 'alive';
        p.hp = Math.round(p.maxHp * 0.4);
        p.invuln = 2.5;
        shockRings.push({ x: p.x, y: p.y, r: 10, maxR: 110, color: p.color, life: 0.45, maxLife: 0.45 });
      }
    }

    // Spawn bonus weapon crate on wave 2+, every boss wave, or Boss Rush waves
    if ((w >= 2 && (w % 2 === 0 || isBoss) || game.gameMode === 'bossrush') && game.crates.length < 4) {
      spawnWeaponCrate(w);
    }

    if (isBoss) {
      const bossCount = game.gameMode === 'bossrush' && w >= 4 ? 2 : 1;
      for (let bi = 0; bi < bossCount; bi++) spawnZombie(4, w); // Alpha Brute boss!
      showWaveBanner(w, game.gameMode === 'bossrush' ? 'BOSS RUSH' : 'ALPHA BRUTE DETECTED');
    } else {
      const sub = game.gameMode === 'horde' ? 'TURBO HORDE' : (w === 1 ? 'HOLD THE SECTOR' : 'INCOMING HORDE');
      showWaveBanner(w, sub);
    }
    sfx.play('wave');
    if (game.mode === 'host') {
      game.pendingEvents.push({ k: 'wave', w, sub: isBoss ? 'ALPHA BRUTE DETECTED' : 'INCOMING HORDE' });
    }
  }

  function spawnWeaponCrate(waveNum) {
    const spots = [
      { x: WORLD_W / 2, y: WORLD_H / 2 },
      { x: 520, y: 700 },
      { x: 1680, y: 700 },
      { x: 1100, y: 360 },
      { x: 1100, y: 1040 },
    ];
    const spot = spots[randInt(0, spots.length - 1)];
    const wPool = WEAPONS.filter((w) => w.id !== 'pistol');
    const chosenW = wPool[randInt(0, wPool.length - 1)];
    const rRoll = Math.random() * 100 + Math.min(35, waveNum * 4.5);
    let rIdx = 0;
    if (rRoll > 98) rIdx = 3;
    else if (rRoll > 76) rIdx = 2;
    else if (rRoll > 40) rIdx = 1;

    const newCrate = {
      id: nextEntId++,
      x: clamp(spot.x + rand(-70, 70), 160, WORLD_W - 160),
      y: clamp(spot.y + rand(-50, 50), 160, WORLD_H - 160),
      weaponId: chosenW.id,
      rarityIdx: rIdx,
      bob: Math.random() * 6,
      openP: 0,
      ttl: 65,
    };
    resolveWorldBounds(newCrate, 24);
    game.crates.push(newCrate);
  }

  function pickZombieType(wave) {
    const r = Math.random();
    if (wave >= 4 && r < 0.14) return 3; // Spitter
    if (wave >= 3 && r < 0.28) return 2; // Brute
    if (wave >= 2 && r < 0.56) return 1; // Runner
    return 0;                            // Shambler
  }

  function spawnZombie(typeIdx, wave) {
    const t = ZOMBIE_TYPES[typeIdx];
    // Spawn around arena edges outside player proximity
    let x = WALL_PAD + 40;
    let y = WALL_PAD + 40;
    for (let tries = 0; tries < 12; tries++) {
      const side = randInt(0, 3);
      if (side === 0) { x = rand(80, WORLD_W - 80); y = WALL_PAD + 34; }
      else if (side === 1) { x = rand(80, WORLD_W - 80); y = WORLD_H - WALL_PAD - 34; }
      else if (side === 2) { x = WALL_PAD + 34; y = rand(80, WORLD_H - 80); }
      else { x = WORLD_W - WALL_PAD - 34; y = rand(80, WORLD_H - 80); }
      const tooClose = game.players.some((p) => !p.isSpectator && distSq(p.x, p.y, x, y) < 280 * 280);
      if (!tooClose) break;
    }

    const scaleHp = 1 + (wave - 1) * 0.18 + Math.max(0, getActiveSurvivors().length - 1) * 0.22;
    const maxHp = Math.round(t.hp * scaleHp);
    game.zombies.push({
      id: nextEntId++,
      typeIdx,
      x, y, vx: 0, vy: 0,
      tx: x, ty: y,
      hp: maxHp,
      maxHp,
      radius: t.radius,
      speed: t.speed * (1 + Math.min(0.45, (wave - 1) * 0.03)) * (GAME_MODES[game.gameMode] || GAME_MODES.survival).speedMult,
      dmg: Math.round(t.dmg * (1 + (wave - 1) * 0.07)),
      xp: t.xp,
      kbRes: t.kbRes,
      flash: 0,
      ang: 0,
      atkCd: 0.4,
      spitCd: rand(1.4, 3.0),
      slamCd: 4.5,
      wobble: Math.random() * Math.PI * 2,
      stateFlag: 0, // 1 = telegraphing spit/slam
    });
  }

  // ==================== 15. SMART-AIM CONE ENGINE ====================
  function findSmartTarget(p, rawAimAngle, wStats) {
    if (!wStats.aimConeHalfDeg || game.zombies.length === 0) return null;
    const halfCone = degToRad(wStats.aimConeHalfDeg);
    const barrelReach = wStats.range + (wStats.barrelLen || 22);
    const maxRangeSq = (barrelReach + 36) * (barrelReach + 36);
    const autoRange = wStats.autoFireRange || wStats.range;

    let best = null;
    let bestScore = Infinity;

    for (let i = 0; i < game.zombies.length; i++) {
      const z = game.zombies[i];
      if (z.hp <= 0) continue;
      const d2 = distSq(p.x, p.y, z.x, z.y);
      if (d2 > maxRangeSq) continue;

      const toZ = Math.atan2(z.y - p.y, z.x - p.x);
      const diff = Math.abs(angleDiff(rawAimAngle, toZ));
      if (diff > halfCone) continue;

      // Require clear line of sight so Smart-Aim doesn't shoot into barricades
      if (!hasLineOfSight(p.x, p.y, z.x, z.y)) continue;

      const d = Math.sqrt(d2);
      if (d - z.radius > barrelReach) continue;

      // Always prefer enemies already inside auto-fire range over further pre-lock targets
      const inAutoRange = d - z.radius <= autoRange;
      if (best && best.inAutoRange && !inAutoRange) continue;

      // Priority weighting: angular alignment + proximity + threat bonus
      const threatBonus = z.typeIdx === 4 ? -95 : z.typeIdx === 3 ? -55 : z.typeIdx === 1 ? -35 : 0;
      const score = diff * 260 + d * 0.42 + threatBonus;
      if ((inAutoRange && (!best || !best.inAutoRange)) || score < bestScore) {
        bestScore = score;
        best = { z, toZ, diff, d, inAutoRange };
      }
    }
    return best;
  }

  function canAutoFire(p, ws, locked) {
    if (game.zombies.length === 0) return false;
    const autoRange = ws.autoFireRange || ws.range;
    if (p.inSmart) {
      if (!locked) return false;
      if (locked.d - locked.z.radius > autoRange) return false;
      const alignTol = degToRad(Math.max(12, ws.spreadDeg * 0.8));
      return locked.d <= 85 || Math.abs(angleDiff(p.aimAngle, locked.toZ)) <= alignTol;
    }
    // Raw-aim touch stick: still don't waste ammo shooting empty air
    const baseHalf = degToRad(Math.max(10, ws.spreadDeg * 0.75 + 4));
    for (let i = 0; i < game.zombies.length; i++) {
      const z = game.zombies[i];
      if (z.hp <= 0) continue;
      const d2 = distSq(p.x, p.y, z.x, z.y);
      const maxEdge = autoRange + z.radius;
      if (d2 > maxEdge * maxEdge) continue;
      const d = Math.sqrt(d2);
      const toZ = Math.atan2(z.y - p.y, z.x - p.x);
      const angTol = baseHalf + Math.atan2(z.radius, Math.max(1, d));
      if (Math.abs(angleDiff(p.aimAngle, toZ)) > angTol) continue;
      if (hasLineOfSight(p.x, p.y, z.x, z.y)) return true;
    }
    return false;
  }

  // ==================== 16. UPGRADE DRAFT & CRATES ====================
  function buildDraftOptions(p) {
    const pool = [...UPGRADES];
    const picked = [];
    // Bias slightly away from duplicate choices inside same 3-card pull
    while (picked.length < 3 && pool.length > 0) {
      const idx = randInt(0, pool.length - 1);
      const item = pool.splice(idx, 1)[0];
      if (item.id === 'weapon_upg') {
        const canUpgradeRarity = p.rarityIdx < RARITIES.length - 1;
        const altW = WEAPONS.filter((w) => w.id !== p.weaponId);
        if (canUpgradeRarity && Math.random() < 0.6) {
          const nextR = RARITIES[p.rarityIdx + 1];
          picked.push({
            id: 'weapon_upg',
            sub: 'rarity',
            weaponId: p.weaponId,
            rarityIdx: p.rarityIdx + 1,
            name: `${nextR.label} ${WEAPON_BY_ID[p.weaponId].name}`,
            icon: '★',
            tier: nextR.key,
            desc: `Upgrade current weapon to ${nextR.label}: higher damage, fire rate, range, and +${nextR.aimBonusDeg - RARITIES[p.rarityIdx].aimBonusDeg}° Smart-Aim cone.`,
          });
        } else {
          const w = altW[randInt(0, altW.length - 1)];
          const rIdx = clamp(Math.min(3, Math.floor((game.wave + 1) / 3) + (Math.random() < 0.35 ? 1 : 0)), 1, 3);
          const rar = RARITIES[rIdx];
          picked.push({
            id: 'weapon_upg',
            sub: 'swap',
            weaponId: w.id,
            rarityIdx: rIdx,
            name: `${rar.label} ${w.name}`,
            icon: '◈',
            tier: rar.key,
            desc: `Equip ${w.name} (${rar.label}) — ${Math.round(w.baseAimDeg + rar.aimBonusDeg)}° base Smart-Aim cone.`,
          });
        }
      } else {
        picked.push({ ...item, rank: (p.upgrades[item.id] || 0) + 1 });
      }
    }
    return picked;
  }

  function triggerSquadLevelUp() {
    game.level += 1;
    game.xp = Math.max(0, game.xp - game.xpToNext);
    game.xpToNext = Math.round(95 + (game.level - 1) * 58 + Math.pow(game.level - 1, 1.35) * 18);
    game.draftActive = true;
    game.draftPickedMap = {};
    game.draftTimer = game.mode === 'solo' ? 999 : DRAFT_TIMEOUT;
    game.timeScale = game.mode === 'solo' ? 0 : 0.18;
    sfx.play('levelup');

    for (const p of game.players) {
      if (p.isSpectator) { game.draftPickedMap[p.id] = true; continue; }
      const opts = buildDraftOptions(p);
      p._draftOpts = opts;
      if (p.id === game.localId) {
        openDraftUI(game.level, opts, game.mode === 'solo' ? 0 : DRAFT_TIMEOUT);
      } else {
        const conn = net.connections.get(p.id);
        if (conn && conn.open) {
          conn.send({ t: 'draft_start', level: game.level, options: opts, dur: DRAFT_TIMEOUT });
        }
      }
    }
  }

  function openDraftUI(lvl, options, dur) {
    game.draftActive = true;
    game.draftOptions = options;
    game.draftTimer = dur > 0 ? dur : 999;
    dom.draftSubtitle.textContent = `SQUAD LEVEL ${lvl}`;
    dom.draftTimerWrap.style.display = dur > 0 ? 'block' : 'none';
    dom.draftTimerBar.style.width = '100%';
    dom.upgradeCards.innerHTML = '';

    const fmtDiff = (diff, suffix = '', invertGood = false) => {
      if (Math.abs(diff) < 0.001) return `<span class="stat-eq">(=)</span>`;
      const isGood = invertGood ? diff < 0 : diff > 0;
      const cls = isGood ? 'stat-up' : 'stat-dn';
      const sign = diff > 0 ? '+' : '';
      const val = Number.isInteger(diff) ? diff : diff.toFixed(2);
      return `<span class="${cls}">(${sign}${val}${suffix})</span>`;
    };

    const pill = (label, htmlVal) =>
      `<div class="upg-stat-pill"><span class="upg-stat-label">${label}</span><span class="upg-stat-val">${htmlVal}</span></div>`;

    const buildUpgradeStatsHTML = (opt) => {
      const lp = getLocalPlayer();
      if (!lp) return '';
      const upg = lp.upgrades || {};
      const curWs = getWeaponStats(lp.weaponId, lp.rarityIdx, upg);

      if (opt.id === 'weapon_upg') {
        const nextWs = getWeaponStats(opt.weaponId, opt.rarityIdx, upg);
        const curDps = Math.round(curWs.dmg * curWs.pellets * curWs.rof);
        const nextDps = Math.round(nextWs.dmg * nextWs.pellets * nextWs.rof);
        return [
          pill('DMG', `${nextWs.dmg} ${fmtDiff(nextWs.dmg - curWs.dmg)}`),
          pill('DPS', `${nextDps} ${fmtDiff(nextDps - curDps)}`),
          pill('AIM CONE', `${Math.round(nextWs.aimConeHalfDeg * 2)}° ${fmtDiff(Math.round(nextWs.aimConeHalfDeg * 2 - curWs.aimConeHalfDeg * 2), '°')}`),
          pill('MAG', `${nextWs.mag} ${fmtDiff(nextWs.mag - curWs.mag)}`),
          pill('RELOAD', `${nextWs.reload.toFixed(2)}s ${fmtDiff(+(nextWs.reload - curWs.reload).toFixed(2), 's', true)}`),
          pill('RANGE', `${nextWs.rangeLabel}`),
        ].join('');
      }

      const r = upg[opt.id] || 0;
      switch (opt.id) {
        case 'multishot':
          return pill('PROJECTILES', `${curWs.pellets} → <span class="stat-up">${curWs.pellets + 1}</span>`)
               + pill('RAW BURST', `${curWs.dmg * curWs.pellets} → <span class="stat-up">${curWs.dmg * (curWs.pellets + 1)}</span>`);
        case 'lightning':
          return pill('CHAIN HITS', `${r} → <span class="stat-up">${r + 1}</span>`)
               + pill('ARC DMG', `${r ? Math.round(24 + (r - 1) * 14) : 0} → <span class="stat-up">${Math.round(24 + r * 14)}</span>`);
        case 'pierce':
          return pill('PENETRATION', `${curWs.pierce} → <span class="stat-up">${curWs.pierce + 1}</span>`)
               + pill('MAX TARGETS', `${curWs.pierce + 1} → <span class="stat-up">${curWs.pierce + 2}</span>`);
        case 'vampiric':
          return pill('HEAL / KILL', `${r * 2} → <span class="stat-up">${(r + 1) * 2} HP</span>`)
               + pill('ELITE BURST', `<span class="stat-up">+${(r + 1) * 10} HP</span>`);
        case 'speed': {
          const curCd = Math.max(0.85, 2.2 * Math.pow(0.85, r));
          const nxtCd = Math.max(0.85, 2.2 * Math.pow(0.85, r + 1));
          return pill('MOVE SPD', `+${r * 12}% → <span class="stat-up">+${(r + 1) * 12}%</span>`)
               + pill('DASH CD', `${curCd.toFixed(2)}s → <span class="stat-up">${nxtCd.toFixed(2)}s</span>`);
        }
        case 'smartchip':
          return pill('AIM CONE', `${Math.round(curWs.aimConeHalfDeg * 2)}° → <span class="stat-up">${Math.min(130, Math.round((curWs.aimConeHalfDeg + 11) * 2))}°</span>`)
               + pill('LOCK SPEED', `<span class="stat-up">+4.5 rad/s</span>`);
        case 'sawblade':
          return pill('SAWBLADES', `${r} → <span class="stat-up">${r + 1}</span>`)
               + pill('PASSIVE DPS', `<span class="stat-up">ORBITAL</span>`);
        case 'shockdash':
          return pill('EMP RANK', `${r} → <span class="stat-up">Lv.${r + 1}</span>`)
               + pill('EFFECT', `<span class="stat-up">DMG + KNOCK</span>`);
        case 'damage': {
          const nxtWs = getWeaponStats(lp.weaponId, lp.rarityIdx, { ...upg, damage: r + 1 });
          return pill('DMG / SHOT', `${curWs.dmg} → <span class="stat-up">${nxtWs.dmg}</span>`)
               + pill('CRIT CHANCE', `${Math.round(curWs.critChance * 100)}% → <span class="stat-up">${Math.round(nxtWs.critChance * 100)}%</span>`);
        }
        case 'mag': {
          const nxtWs = getWeaponStats(lp.weaponId, lp.rarityIdx, { ...upg, mag: r + 1 });
          return pill('MAG SIZE', `${curWs.mag} → <span class="stat-up">${nxtWs.mag}</span>`)
               + pill('RELOAD', `${curWs.reload.toFixed(2)}s → <span class="stat-up">${nxtWs.reload.toFixed(2)}s</span>`);
        }
        case 'medic':
          return pill('MAX HP', `${lp.maxHp} → <span class="stat-up">${lp.maxHp + 25}</span>`)
               + pill('INSTANT HEAL', `<span class="stat-up">+30 HP</span>`);
        case 'rapidfire': {
          const nxtWs = getWeaponStats(lp.weaponId, lp.rarityIdx, { ...upg, rapidfire: r + 1 });
          return pill('FIRE RATE', `${curWs.rof.toFixed(1)}/s → <span class="stat-up">${nxtWs.rof.toFixed(1)}/s</span>`)
               + pill('BONUS ROF', `+${r * 14}% → <span class="stat-up">+${(r + 1) * 14}%</span>`);
        }
        case 'cryo':
          return pill('SLOW POWER', `-${Math.min(65, r * 28)}% → <span class="stat-up">-${Math.min(65, (r + 1) * 28)}%</span>`)
               + pill('DURATION', `<span class="stat-up">1.8s</span>`);
        case 'explosive':
          return pill('BLAST RAD', `${r ? 68 + r * 18 : 0} → <span class="stat-up">${68 + (r + 1) * 18}px</span>`)
               + pill('CRIT SPLASH', `<span class="stat-up">${Math.round((0.4 + (r + 1) * 0.15) * 100)}% DMG</span>`);
        case 'reloadnova':
          return pill('EMP RADIUS', `${r ? 115 + r * 28 : 0} → <span class="stat-up">${115 + (r + 1) * 28}px</span>`)
               + pill('NOVA DMG', `${r ? 30 + r * 20 : 0} → <span class="stat-up">${30 + (r + 1) * 20}</span>`);
        case 'armor':
          return pill('DMG REDUCE', `-${Math.min(60, r * 12)}% → <span class="stat-up">-${Math.min(60, (r + 1) * 12)}%</span>`)
               + pill('MAX HP', `${lp.maxHp} → <span class="stat-up">${lp.maxHp + 15}</span>`);
        case 'magnet':
          return pill('PULL RANGE', `${Math.round(135 * (1 + r * 0.45))} → <span class="stat-up">${Math.round(135 * (1 + (r + 1) * 0.45))}px</span>`)
               + pill('XP BONUS', `+${r * 12}% → <span class="stat-up">+${(r + 1) * 12}%</span>`);
        default:
          return '';
      }
    };

    options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `upg-card tier-${opt.tier || 'common'}`;
      const tierLabel = (opt.tier || 'common').toUpperCase();
      const statsHTML = buildUpgradeStatsHTML(opt);
      btn.innerHTML = `
        <div class="upg-card-top">
          <div class="upg-icon">${opt.icon || '★'}</div>
          <span class="rarity-tag rarity-${opt.tier || 'common'}">${tierLabel}</span>
        </div>
        <h4>${escapeHtml(opt.name)}${opt.rank ? ` <small style="opacity:.7">Lv.${opt.rank}</small>` : ''}</h4>
        <p>${escapeHtml(opt.desc)}</p>
        ${statsHTML ? `<div class="upg-stats-grid">${statsHTML}</div>` : ''}
        <div class="upg-keyhint"><span class="tap-only">TAP TO EQUIP</span><span class="gp-only-inline">[A] SELECT · ◄► MOVE</span><span class="kbd-only">[${i + 1}]</span></div>
      `;
      btn.addEventListener('click', () => selectDraftCard(i));
      dom.upgradeCards.appendChild(btn);
    });
    resetSticks();
    input.gamepad.draftIndex = 0;
    if (input.isGamepad) updateDraftGamepadHighlight();
    triggerRumble(0.22, 0.3, 90);
    dom.levelUpOverlay.classList.remove('hidden');
  }

  function closeDraftUI() {
    game.draftActive = false;
    game.draftOptions = [];
    dom.levelUpOverlay.classList.add('hidden');
  }

  function selectDraftCard(idx) {
    if (!game.draftActive || idx < 0 || idx >= game.draftOptions.length) return;
    sfx.play('click');
    if (game.mode === 'client') {
      if (net.hostConn && net.hostConn.open) {
        net.hostConn.send({ t: 'draft_pick', idx });
      }
      game.draftActive = false;
      dom.levelUpOverlay.classList.add('hidden');
      showToast('Upgrade locked — waiting for squad...');
    } else {
      applyDraftPick(game.localId, idx);
      closeDraftUI();
    }
  }

  function applyDraftPick(playerId, idx) {
    if (game.draftPickedMap[playerId]) return;
    const p = game.playerMap[playerId];
    if (!p || !p._draftOpts) return;
    const opt = p._draftOpts[clamp(idx, 0, p._draftOpts.length - 1)];
    game.draftPickedMap[playerId] = true;

    if (opt.id === 'weapon_upg') {
      if (!p.weaponSlots) p.weaponSlots = [{ weaponId: p.weaponId, rarityIdx: p.rarityIdx, ammo: p.ammo }, null];
      syncActiveSlotAmmo(p);
      const ws = getWeaponStats(opt.weaponId, opt.rarityIdx, p.upgrades);
      const emptyIdx = (opt.sub === 'swap') ? (p.weaponSlots[0] === null ? 0 : (p.weaponSlots[1] === null ? 1 : -1)) : -1;
      const targetSlot = emptyIdx >= 0 ? emptyIdx : p.activeSlot;
      p.weaponSlots[targetSlot] = { weaponId: opt.weaponId, rarityIdx: opt.rarityIdx, ammo: ws.mag };
      applyWeaponSlot(p, targetSlot);
    } else {
      p.upgrades[opt.id] = (p.upgrades[opt.id] || 0) + 1;
      if (opt.id === 'medic') {
        p.maxHp += 25;
        p.hp = Math.min(p.maxHp, p.hp + 30);
      } else if (opt.id === 'armor') {
        p.maxHp += 15;
        p.hp = Math.min(p.maxHp, p.hp + 15);
      } else if (opt.id === 'mag') {
        const ws = getWeaponStats(p.weaponId, p.rarityIdx, p.upgrades);
        p.mag = ws.mag;
        p.ammo = Math.min(ws.mag, p.ammo + Math.ceil(ws.mag * 0.25));
        syncActiveSlotAmmo(p);
      } else if (opt.id === 'speed') {
        p.dashMaxCd = Math.max(0.85, 2.2 * Math.pow(0.85, p.upgrades.speed));
      }
    }
    checkDraftComplete();
  }

  function checkDraftComplete() {
    const surv = getActiveSurvivors();
    const allPicked = surv.length === 0 || surv.every((p) => !!game.draftPickedMap[p.id]);
    if (allPicked) {
      game.draftActive = false;
      game.timeScale = 1;
      game.draftPickedMap = {};
      if (game.mode === 'host') broadcast({ t: 'draft_end' });
      closeDraftUI();
      // Handle back-to-back level-ups if huge XP wave hit!
      if (game.xp >= game.xpToNext) triggerSquadLevelUp();
    }
  }

  function showCrateOffer(crate) {
    if (!crate || crate.id === game.crateDismissedId) return;
    game.activeCrateOffer = crate;
    const lp = getLocalPlayer();
    const curWs = lp ? getWeaponStats(lp.weaponId, lp.rarityIdx, lp.upgrades) : getWeaponStats('pistol', 0);
    const newWs = getWeaponStats(crate.weaponId, crate.rarityIdx, lp ? lp.upgrades : {});
    dom.crateRarityBadge.textContent = newWs.rarity.label;
    dom.crateRarityBadge.className = `rarity-tag rarity-${newWs.rarity.key}`;
    dom.crateWeaponName.textContent = newWs.name;
    const dmgDiff = newWs.dmg - curWs.dmg;
    const aimDeg = Math.round(newWs.aimConeHalfDeg * 2);
    dom.crateStatsText.textContent = `DMG ${dmgDiff >= 0 ? '+' : ''}${dmgDiff} · AIM ${aimDeg}°`;
    dom.cratePrompt.classList.remove('hidden');
    if (dom.touchEquipBtn) {
      dom.touchEquipBtn.style.setProperty('--crate-glow', newWs.rarity.color);
      dom.touchEquipBtn.classList.remove('hidden');
    }
  }

  function hideCrateOffer() {
    game.activeCrateOffer = null;
    dom.cratePrompt.classList.add('hidden');
    if (dom.touchEquipBtn) dom.touchEquipBtn.classList.add('hidden');
  }

  function equipCrateOffer() {
    const c = game.activeCrateOffer;
    if (!c) return;
    sfx.play('click');
    if (game.mode === 'client') {
      if (net.hostConn && net.hostConn.open) {
        net.hostConn.send({ t: 'crate_act', equip: true, crateId: c.id });
      }
    } else {
      hostEquipCrateForPlayer(game.localId, c.id);
    }
    hideCrateOffer();
  }

  function syncActiveSlotAmmo(p) {
    if (!p || !p.weaponSlots) return;
    const s = p.weaponSlots[p.activeSlot];
    if (s) s.ammo = p.ammo;
  }

  function applyWeaponSlot(p, slotIdx) {
    if (!p || !p.weaponSlots) return false;
    const target = p.weaponSlots[slotIdx];
    if (!target) return false;
    p.activeSlot = slotIdx;
    p.weaponId = target.weaponId;
    p.rarityIdx = target.rarityIdx;
    const ws = getWeaponStats(p.weaponId, p.rarityIdx, p.upgrades);
    p.mag = ws.mag;
    p.ammo = clamp(typeof target.ammo === 'number' ? target.ammo : ws.mag, 0, ws.mag);
    p.reloading = false;
    p.reloadTimer = 0;
    p.burstLeft = 0;
    p.fireCd = Math.min(p.fireCd, 0.08);
    return true;
  }

  function hostSwapWeaponForPlayer(playerId, targetSlot) {
    const p = game.playerMap[playerId];
    if (!p || !p.weaponSlots || p.state !== 'alive') return false;
    const nextSlot = (targetSlot === 0 || targetSlot === 1) ? targetSlot : (1 - p.activeSlot);
    if (nextSlot === p.activeSlot || !p.weaponSlots[nextSlot]) return false;
    syncActiveSlotAmmo(p);
    applyWeaponSlot(p, nextSlot);
    if (playerId === game.localId) sfx.play('click');
    return true;
  }

  function hostDropWeaponForPlayer(playerId) {
    const p = game.playerMap[playerId];
    if (!p || !p.weaponSlots || p.state !== 'alive') return false;
    const otherSlot = 1 - p.activeSlot;
    // Never allow dropping your only weapon
    if (!p.weaponSlots[otherSlot]) {
      if (playerId === game.localId) showToast('Cannot drop your only weapon', 'warn');
      return false;
    }
    const dropped = p.weaponSlots[p.activeSlot];
    if (!dropped) return false;
    const dropX = clamp(p.x + Math.cos(p.aimAngle) * 52, 64, WORLD_W - 64);
    const dropY = clamp(p.y + Math.sin(p.aimAngle) * 52, 64, WORLD_H - 64);
    const newCrate = {
      id: nextEntId++,
      x: dropX,
      y: dropY,
      weaponId: dropped.weaponId,
      rarityIdx: dropped.rarityIdx,
      bob: Math.random() * Math.PI * 2,
      ttl: 35,
      dropOwnerId: playerId,
      dropGrace: 2.0,
    };
    game.crates.push(newCrate);
    if (playerId === game.localId) {
      const wsDrop = getWeaponStats(dropped.weaponId, dropped.rarityIdx, p.upgrades);
      showToast(`Dropped ${wsDrop.rarity.label} ${wsDrop.name}`, 'warn');
      sfx.play('click');
    }
    p.weaponSlots[p.activeSlot] = null;
    applyWeaponSlot(p, otherSlot);
    return true;
  }

  function requestSwapWeapon(targetSlot) {
    const lp = getLocalPlayer();
    if (!lp || lp.state !== 'alive') return;
    if (game.mode === 'client') {
      if (net.hostConn && net.hostConn.open) {
        net.hostConn.send({ t: 'swap_wep', slot: targetSlot });
      }
      sfx.play('click');
    } else {
      hostSwapWeaponForPlayer(game.localId, targetSlot);
    }
  }

  function requestDropWeapon() {
    const lp = getLocalPlayer();
    if (!lp || lp.state !== 'alive') return;
    if (!lp.weaponSlots || !lp.weaponSlots[1 - lp.activeSlot]) {
      showToast('Cannot drop your only weapon', 'warn');
      return;
    }
    if (game.mode === 'client') {
      if (net.hostConn && net.hostConn.open) {
        net.hostConn.send({ t: 'drop_wep' });
      }
      sfx.play('click');
    } else {
      hostDropWeaponForPlayer(game.localId);
    }
  }

  function hostEquipCrateForPlayer(playerId, crateId) {
    const idx = game.crates.findIndex((c) => c.id === crateId);
    const p = game.playerMap[playerId];
    if (idx === -1 || !p) return;
    const c = game.crates.splice(idx, 1)[0];
    if (!p.weaponSlots) p.weaponSlots = [{ weaponId: p.weaponId, rarityIdx: p.rarityIdx, ammo: p.ammo }, null];
    syncActiveSlotAmmo(p);

    const newWs = getWeaponStats(c.weaponId, c.rarityIdx, p.upgrades);
    const emptyIdx = p.weaponSlots[0] === null ? 0 : (p.weaponSlots[1] === null ? 1 : -1);

    if (emptyIdx >= 0) {
      // Auto-fill empty secondary slot without discarding current weapon
      p.weaponSlots[emptyIdx] = { weaponId: c.weaponId, rarityIdx: c.rarityIdx, ammo: newWs.mag };
      applyWeaponSlot(p, emptyIdx);
      if (playerId === game.localId) showToast(`Stowed in Slot ${emptyIdx + 1}: ${newWs.name}`, 'ok');
    } else {
      // Both slots full: drop replaced active weapon beside player so teammates can grab it!
      const replaced = p.weaponSlots[p.activeSlot];
      if (replaced) {
        const dropCrate = {
          id: nextEntId++,
          x: clamp(c.x + rand(-18, 18), 64, WORLD_W - 64),
          y: clamp(c.y + rand(-18, 18), 64, WORLD_H - 64),
          weaponId: replaced.weaponId,
          rarityIdx: replaced.rarityIdx,
          bob: Math.random() * Math.PI * 2,
          ttl: 35,
          dropOwnerId: playerId,
          dropGrace: 2.0,
        };
        game.crates.push(dropCrate);
      }
      p.weaponSlots[p.activeSlot] = { weaponId: c.weaponId, rarityIdx: c.rarityIdx, ammo: newWs.mag };
      applyWeaponSlot(p, p.activeSlot);
    }

    spawnParticles(c.x, c.y, newWs.rarity.color, 18, 60, 210, 0.25, 0.55, 3.6);
    sfx.play('revive');
    if (game.mode === 'host') {
      game.pendingEvents.push({ k: 'fx', x: c.x, y: c.y, c: newWs.rarity.color, n: 14 });
    }
  }

  // ==================== 17. HOST SIMULATION STEP ====================
  function fireWeaponShot(p, ws) {
    if (ws.isMelee) {
      if (p.id === game.localId) addShake(ws.shake);
      sfx.play(ws.sfx);
      const halfArc = degToRad((ws.arcDeg || 120) * 0.5);
      const swingR = ws.range || 108;
      game.slashArcs.push({
        x: p.x,
        y: p.y,
        ang: p.aimAngle,
        halfArc,
        r: swingR,
        col: ws.color,
        life: 0.16,
        maxLife: 0.16,
      });
      if (game.mode === 'host') {
        game.pendingEvents.push({ k: 'sfx', s: ws.sfx });
        game.pendingEvents.push({ k: 'slash', x: Math.round(p.x), y: Math.round(p.y), a: +p.aimAngle.toFixed(2), h: +halfArc.toFixed(2), r: swingR, c: ws.color });
      }
      let hitCount = 0;
      for (let i = game.zombies.length - 1; i >= 0; i--) {
        const z = game.zombies[i];
        const dx = z.x - p.x;
        const dy = z.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > swingR + z.radius) continue;
        let da = Math.atan2(dy, dx) - p.aimAngle;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        if (Math.abs(da) <= halfArc || d < z.radius + 26) {
          const isCrit = Math.random() < (0.14 + (p.upgrades.smartchip || 0) * 0.04);
          const dmg = Math.round(ws.dmg * (isCrit ? 1.8 : 1));
          const ux = dx / (d || 1);
          const uy = dy / (d || 1);
          damageZombie(z, dmg, p, ux * (ws.knockback || 180), uy * (ws.knockback || 180), isCrit);
          hitCount++;
        }
      }
      if (hitCount > 0 && ws.id === 'sledge') {
        game.hitstopTimer = 0.032;
        shockRings.push({ x: p.x + Math.cos(p.aimAngle) * 60, y: p.y + Math.sin(p.aimAngle) * 60, r: 10, maxR: 92, color: ws.color, life: 0.25, maxLife: 0.25 });
      }
      return;
    }
    const totalPellets = ws.pellets;
    const muzzleDist = ws.barrelLen || 22;
    const mx = p.x + Math.cos(p.aimAngle) * muzzleDist;
    const my = p.y + Math.sin(p.aimAngle) * muzzleDist;

    p.muzzleFlash = 0.065;
    if (p.id === game.localId) addShake(ws.shake);
    sfx.play(ws.sfx);
    if (game.mode === 'host') {
      game.pendingEvents.push({ k: 'sfx', s: ws.sfx });
    }

    // Shell casing decal eject
    const ejAng = p.aimAngle + Math.PI * 0.55 + rand(-0.4, 0.4);
    addDecal({
      kind: 'shell',
      x: p.x + Math.cos(ejAng) * rand(12, 26),
      y: p.y + Math.sin(ejAng) * rand(12, 26),
      ang: Math.random() * Math.PI * 2,
      r: 3.4,
      col: ws.shellColor,
      alpha: 0.72,
    });

    const fanSpread = totalPellets > 1 ? degToRad(ws.spreadDeg + (p.upgrades.multishot || 0) * 3.5) : 0;
    for (let i = 0; i < totalPellets; i++) {
      let offAng = 0;
      if (totalPellets > 1) {
        const frac = i / (totalPellets - 1) - 0.5;
        offAng = frac * fanSpread + rand(-0.025, 0.025);
      } else {
        offAng = degToRad(rand(-ws.spreadDeg * 0.5, ws.spreadDeg * 0.5));
      }
      const bAng = p.aimAngle + offAng;
      const b = bulletPool.spawn();
      b.id = nextEntId++;
      b.ownerId = p.id;
      b.x = mx;
      b.y = my;
      b.vx = Math.cos(bAng) * ws.bulletSpeed;
      b.vy = Math.sin(bAng) * ws.bulletSpeed;
      const isCrit = Math.random() < ws.critChance;
      b.dmg = isCrit ? Math.round(ws.dmg * 2) : ws.dmg;
      b.crit = isCrit;
      b.knockback = ws.knockback;
      b.maxLife = ws.range / ws.bulletSpeed;
      b.life = b.maxLife;
      b.radius = ws.bulletRadius;
      b.pierce = ws.pierce;
      b.splash = ws.splash || 0;
      b.color = isCrit ? '#ffe066' : ws.color;
      b.wId = ws.id;
      b.hitSet = new Set();
    }

    p.ammo -= 1;
    if (p.ammo <= 0) startReload(p, ws);
  }

  function startReload(p, ws) {
    if (p.reloading || p.ammo >= ws.mag) return;
    p.reloading = true;
    p.reloadDur = ws.reload;
    p.reloadTimer = ws.reload;
    p.burstLeft = 0;
    if (p.id === game.localId) sfx.play('reload');
  }

  function triggerDash(p, dx, dy) {
    if (p.dashCd > 0 || p.state !== 'alive') return;
    const len = Math.hypot(dx, dy);
    const dirX = len > 0.1 ? dx / len : Math.cos(p.aimAngle);
    const dirY = len > 0.1 ? dy / len : Math.sin(p.aimAngle);
    p.dashDx = dirX;
    p.dashDy = dirY;
    p.dashTimer = 0.17;
    p.dashCd = p.dashMaxCd;
    p.invuln = Math.max(p.invuln, 0.25);

    if (p.id === game.localId) sfx.play('dash');
    if (game.mode === 'host') game.pendingEvents.push({ k: 'sfx', s: 'dash' });

    // Dash Shockwave upgrade!
    const shockRank = p.upgrades.shockdash || 0;
    if (shockRank > 0) {
      const blastR = 115 + shockRank * 28;
      const blastDmg = 28 + shockRank * 22;
      shockRings.push({ x: p.x, y: p.y, r: 12, maxR: blastR, color: '#00f0ff', life: 0.34, maxLife: 0.34 });
      sfx.play('shock');
      if (game.mode === 'host') {
        game.pendingEvents.push({ k: 'ring', x: p.x, y: p.y, r: blastR, c: '#00f0ff' });
        game.pendingEvents.push({ k: 'sfx', s: 'shock' });
      }
      for (let i = game.zombies.length - 1; i >= 0; i--) {
        const z = game.zombies[i];
        const d = dist(p.x, p.y, z.x, z.y);
        if (d <= blastR + z.radius) {
          damageZombie(z, blastDmg, p, (z.x - p.x) / (d || 1), (z.y - p.y) / (d || 1), 290, '#00f0ff', false);
        }
      }
    }
  }

  function damageZombie(z, amount, attacker, nx, ny, kb, numColor = '#fff', isCrit = false) {
    if (z.hp <= 0) return;
    z.hp -= amount;
    z.flash = 0.085;
    if (kb > 0) {
      const effKb = kb * (1 - z.kbRes);
      z.vx += nx * effKb;
      z.vy += ny * effKb;
    }
    if (attacker) {
      attacker.damage += amount;
      game.totalDamage += amount;
    }
    spawnDmgNum(z.x, z.y, amount, numColor, isCrit ? 1.28 : 1.0);
    if (game.mode === 'host') {
      game.pendingEvents.push({ k: 'dmg', x: Math.round(z.x), y: Math.round(z.y), v: amount, c: numColor, s: isCrit ? 1.28 : 1 });
    }
    if (attacker && attacker.id === game.localId) sfx.play('hit', isCrit ? 1 : 0);

    if (z.hp <= 0) {
      killZombie(z, attacker);
    }
  }

  function killZombie(z, attacker) {
    game.totalKills += 1;
    if (attacker) attacker.kills += 1;
    const t = ZOMBIE_TYPES[z.typeIdx];
    spawnParticles(z.x, z.y, z.typeIdx === 1 ? '#e03e52' : '#7ae54a', z.typeIdx === 4 ? 26 : 11, 45, 220, 0.22, 0.55, z.typeIdx === 4 ? 5 : 3.2);
    addDecal({
      kind: 'splat',
      x: z.x, y: z.y,
      ang: Math.random() * Math.PI * 2,
      r: z.radius * rand(0.9, 1.35),
      col: z.typeIdx === 1 ? '#5c1824' : '#2d4720',
      alpha: 0.55,
    });
    sfx.play('zdeath');
    if (game.mode === 'host') {
      game.pendingEvents.push({ k: 'fx', x: Math.round(z.x), y: Math.round(z.y), c: z.typeIdx === 1 ? '#e03e52' : '#7ae54a', n: z.typeIdx === 4 ? 22 : 9 });
      game.pendingEvents.push({ k: 'sfx', s: 'zdeath' });
    }

    // Vampiric heal
    if (attacker && attacker.upgrades.vampiric && attacker.state === 'alive') {
      const heal = attacker.upgrades.vampiric * (z.typeIdx >= 2 ? 5 : 2);
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      spawnDmgNum(attacker.x, attacker.y - 10, `+${heal}`, '#2eff8a', 0.92);
    }

    // Drop XP gem(s)
    const drops = z.typeIdx === 4 ? 5 : z.typeIdx === 2 ? 2 : 1;
    for (let i = 0; i < drops; i++) {
      const g = gemPool.spawn();
      g.id = nextEntId++;
      g.x = z.x + rand(-10, 10);
      g.y = z.y + rand(-10, 10);
      g.vx = rand(-55, 55);
      g.vy = rand(-55, 55);
      g.val = Math.round(z.xp / drops);
      g.bob = Math.random() * 6;
    }

    // Boss drops a guaranteed high-tier crate!
    if (z.typeIdx === 4) {
      game.crates.push({
        id: nextEntId++,
        x: clamp(z.x, 120, WORLD_W - 120),
        y: clamp(z.y, 120, WORLD_H - 120),
        weaponId: WEAPONS[randInt(1, WEAPONS.length - 1)].id,
        rarityIdx: Math.random() < 0.45 ? 3 : 2,
        bob: 0,
        openP: 0,
      });
    }
  }

  function triggerChainLightning(sourceZ, attacker, rank) {
    const jumps = Math.min(4, 1 + rank);
    const jumpR = 135 + rank * 22;
    const dmg = Math.round(14 + rank * 12);
    const visited = new Set([sourceZ.id]);
    let cur = sourceZ;
    for (let j = 0; j < jumps; j++) {
      let nextZ = null;
      let bestD = jumpR;
      for (const z of game.zombies) {
        if (z.hp <= 0 || visited.has(z.id)) continue;
        const d = dist(cur.x, cur.y, z.x, z.y);
        if (d < bestD) { bestD = d; nextZ = z; }
      }
      if (!nextZ) break;
      visited.add(nextZ.id);
      lightningArcs.push({ x1: cur.x, y1: cur.y, x2: nextZ.x, y2: nextZ.y, life: 0.14, maxLife: 0.14 });
      if (game.mode === 'host') {
        game.pendingEvents.push({ k: 'arc', x1: Math.round(cur.x), y1: Math.round(cur.y), x2: Math.round(nextZ.x), y2: Math.round(nextZ.y) });
      }
      damageZombie(nextZ, dmg, attacker, 0, 0, 0, '#00f0ff', false);
      cur = nextZ;
    }
    sfx.play('lightning');
  }

  function damagePlayer(p, amount) {
    if (p.state !== 'alive' || p.invuln > 0) return;
    if (game.godMode) {
      const gt = getDevTargetPlayer();
      if (gt && p.id === gt.id) return;
    }
    const armorRank = (p.upgrades && p.upgrades.armor) || 0;
    const dmgMult = Math.max(0.4, 1 - armorRank * 0.12);
    const effDmg = Math.max(1, Math.round(amount * dmgMult));
    p.hp = Math.max(0, p.hp - effDmg);
    p.invuln = 0.52;
    p.flash = 0.14;
    if (p.id === game.localId) {
      game.hurtFlash = 0.85;
      triggerRumble(0.6, 0.4, 140);
      addShake(5.5);
      sfx.play('hurt');
    } else if (game.mode === 'host') {
      game.pendingEvents.push({ k: 'hurt', id: p.id });
    }

    if (p.hp <= 0) {
      if (getActiveSurvivors().length <= 1) {
        triggerGameOver();
      } else {
        p.state = 'downed';
        p.downedTimer = DOWNED_TIME;
        p.reviveProg = 0;
        sfx.play('downed');
        if (game.mode === 'host') game.pendingEvents.push({ k: 'sfx', s: 'downed' });
        checkSquadWipe();
      }
    }
  }

  function checkSquadWipe() {
    const surv = getActiveSurvivors();
    if (surv.length > 0 && surv.every((p) => p.state !== 'alive')) {
      triggerGameOver();
    }
  }

  function triggerGameOver() {
    if (game.phase === 'gameover') return;
    const lp = getLocalPlayer();
    const isBest = game.wave > (saveData.bestWave || 0) ||
      (game.wave === (saveData.bestWave || 0) && game.totalKills > (saveData.bestKills || 0));
    saveData.runsPlayed = (saveData.runsPlayed || 0) + 1;
    saveData.lifetimeKills = (saveData.lifetimeKills || 0) + (game.totalKills || 0);
    if (isBest) {
      saveData.bestWave = game.wave;
      saveData.bestKills = game.totalKills;
    }
    persistSave();
    const stats = {
      wave: game.wave,
      kills: game.totalKills,
      level: game.level,
      damage: Math.round(game.totalDamage),
      weapon: lp ? `${RARITIES[lp.rarityIdx].label} ${WEAPON_BY_ID[lp.weaponId].name}` : 'Tactical Pistol',
      isBest,
    };
    if (game.mode === 'host') {
      broadcast({ t: 'gameover', stats });
    }
    showGameOverModal(stats);
  }

  function showGameOverModal(stats) {
    resetSticks();
    game.phase = 'gameover';
    input.gamepad.gameOverLock = 0.7;
    closeDraftUI();
    hideCrateOffer();
    dom.downedBanner.classList.add('hidden');
    document.body.classList.remove('is-spectating');
    if (dom.specHudBar) dom.specHudBar.classList.add('hidden');
    dom.goWave.textContent = stats.wave;
    dom.goKills.textContent = stats.kills;
    dom.goLevel.textContent = stats.level;
    dom.goDamage.textContent = stats.damage;
    dom.goWeapon.textContent = stats.weapon;
    dom.goBestNotice.classList.toggle('hidden', !stats.isBest);
    dom.playAgainBtn.style.display = game.mode === 'client' ? 'none' : 'inline-flex';
    dom.gameOverOverlay.classList.remove('hidden');
  }

  function updateHostSimulation(rawDt) {
    // Handle draft timeout in co-op
    if (game.draftActive && game.mode === 'host') {
      game.draftTimer -= rawDt;
      if (game.draftTimer <= 0) {
        for (const p of game.players) {
          if (p.isSpectator) { game.draftPickedMap[p.id] = true; continue; }
          if (!game.draftPickedMap[p.id]) applyDraftPick(p.id, 0);
        }
      }
    }

    for (let i = game.slashArcs.length - 1; i >= 0; i--) {
      game.slashArcs[i].life -= rawDt;
      if (game.slashArcs[i].life <= 0) game.slashArcs.splice(i, 1);
    }
    if (game.hitstopTimer > 0) {
      game.hitstopTimer = Math.max(0, game.hitstopTimer - rawDt);
      return;
    }
    const dt = rawDt * game.timeScale;
    if (dt <= 0) return;

    // Sector Mission Mode 3-Stage progression (Host / Solo)
    if (game.gameMode === 'mission' && game.phase === 'playing' && !game.missionVictory) {
      if (game.missionStage === 1) {
        const doneKills = game.totalKills - game.missionKillsStart;
        if (dom.missionObjBadge) {
          dom.missionObjBadge.classList.remove('hidden');
          dom.missionObjBadge.textContent = `STAGE 1: KILL ${Math.min(25, doneKills)}/25`;
        }
        if (doneKills >= 25) {
          game.missionStage = 2;
          game.missionBeacons = [
            { x: 580, y: 420, r: 74, prog: 0 },
            { x: 1620, y: 420, r: 74, prog: 0 },
            { x: 1100, y: 1020, r: 74, prog: 0 },
          ];
          showWaveBanner(game.wave, 'STAGE 2: ACTIVATE 3 UPLINKS');
          spawnWeaponCrate(game.wave + 1);
        }
      } else if (game.missionStage === 2) {
        let doneCount = 0;
        for (const bcn of game.missionBeacons) {
          if (bcn.prog >= 1) { doneCount++; continue; }
          const inside = getLivingSurvivors().some((p) => dist(p.x, p.y, bcn.x, bcn.y) <= bcn.r);
          if (inside) bcn.prog = Math.min(1, bcn.prog + dt / 4.0);
          if (bcn.prog >= 1) {
            doneCount++;
            sfx.play('revive');
            shockRings.push({ x: bcn.x, y: bcn.y, r: 16, maxR: 150, color: '#22c55e', life: 0.45, maxLife: 0.45 });
            if (game.mode === 'host') game.pendingEvents.push({ k: 'ring', x: Math.round(bcn.x), y: Math.round(bcn.y), r: 150, c: '#22c55e' });
          }
        }
        if (dom.missionObjBadge) {
          dom.missionObjBadge.classList.remove('hidden');
          dom.missionObjBadge.textContent = `STAGE 2: UPLINKS ${doneCount}/3`;
        }
        if (doneCount >= 3) {
          game.missionStage = 3;
          spawnZombie(4, Math.max(4, game.wave + 2));
          game.waveToSpawn = 10;
          showWaveBanner(game.wave, 'STAGE 3: ELIMINATE ALPHA BRUTE');
        }
      } else if (game.missionStage === 3) {
        const hasBoss = game.zombies.some((z) => z.typeIdx === 4);
        if (dom.missionObjBadge) {
          dom.missionObjBadge.classList.remove('hidden');
          dom.missionObjBadge.textContent = hasBoss ? 'STAGE 3: KILL ALPHA BRUTE' : 'EXTRACTING...';
        }
        if (!hasBoss) {
          game.missionVictory = true;
          showToast('MISSION COMPLETE — SECTOR SECURED!', 'ok');
          triggerGameOver();
        }
      }
    } else if (dom.missionObjBadge && game.gameMode !== 'mission') {
      dom.missionObjBadge.classList.add('hidden');
    }
    game.elapsed += dt;

    // 1. Update local player's inputs right before sim
    gatherLocalInputIntoPlayer();

    // 2. Players update
    for (const p of game.players) {
      if (p.invuln > 0) p.invuln -= dt;
      if (p.flash > 0) p.flash -= dt;
      if (p.muzzleFlash > 0) p.muzzleFlash -= dt;
      if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
      if (p.fireCd > 0) p.fireCd -= dt;

      if (p.state === 'dead') continue;

      if (p.state === 'downed') {
        p.downedTimer -= dt;
        // Slow crawl while downed
        const cSpd = 56;
        p.x += p.inMx * cSpd * dt;
        p.y += p.inMy * cSpd * dt;
        resolveWorldBounds(p, p.radius);

        // Check nearby alive teammates reviving!
        let revivers = 0;
        let revSpeed = 1;
        for (const ally of game.players) {
          if (ally.id === p.id || ally.state !== 'alive') continue;
          if (distSq(ally.x, ally.y, p.x, p.y) <= REVIVE_RADIUS * REVIVE_RADIUS) {
            revivers++;
            revSpeed += (ally.upgrades.medic || 0) * 0.4;
          }
        }
        if (revivers > 0) {
          p.reviveProg += (dt * (revSpeed + (revivers - 1) * 0.45)) / REVIVE_TIME;
          if (p.reviveProg >= 1) {
            p.state = 'alive';
            p.hp = Math.round(p.maxHp * 0.48);
            p.invuln = 2.2;
            p.reviveProg = 0;
            shockRings.push({ x: p.x, y: p.y, r: 10, maxR: 120, color: p.color, life: 0.42, maxLife: 0.42 });
            sfx.play('revive');
            if (game.mode === 'host') {
              game.pendingEvents.push({ k: 'ring', x: Math.round(p.x), y: Math.round(p.y), r: 120, c: p.color });
              game.pendingEvents.push({ k: 'sfx', s: 'revive' });
            }
            for (const z of game.zombies) {
              const d = dist(p.x, p.y, z.x, z.y);
              if (d < 130 && d > 1) {
                z.vx += ((z.x - p.x) / d) * 280;
                z.vy += ((z.y - p.y) / d) * 280;
              }
            }
          }
        } else {
          p.reviveProg = Math.max(0, p.reviveProg - dt * 0.25);
        }

        if (p.downedTimer <= 0) {
          p.state = 'dead';
          p.reviveProg = 0;
          checkSquadWipe();
        }
        continue;
      }

      const ws = getWeaponStats(p.weaponId, p.rarityIdx, p.upgrades);
      p.mag = ws.mag;

      // Movement & Dash
      if (p.inDash) {
        p.inDash = false;
        triggerDash(p, p.inMx, p.inMy);
      }

      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        const dashSpd = 660;
        p.x += p.dashDx * dashSpd * dt;
        p.y += p.dashDy * dashSpd * dt;
        afterimages.push({ x: p.x, y: p.y, ang: p.aimAngle, color: p.color, life: 0.16 });
      } else {
        const moveSpd = 238 * (1 + (p.upgrades.speed || 0) * 0.12);
        const mx = p.inMx;
        const my = p.inMy;
        p.vx = mx * moveSpd;
        p.vy = my * moveSpd;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      resolveWorldBounds(p, p.radius);

      // Smart-Aim Cone targeting!
      let targetAngle = p.inRawAim;
      let locked = null;
      if (p.inSmart) {
        locked = findSmartTarget(p, p.inRawAim, ws);
        if (locked) {
          targetAngle = locked.toZ;
          if (p.id === game.localId && locked.z.id !== game.lastLockId) {
            if (p.rarityIdx >= 2 || (p.upgrades.smartchip || 0) > 0) sfx.play('lock');
            game.lastLockId = locked.z.id;
          }
          p.lockedId = locked.z.id;
        } else {
          p.lockedId = -1;
          if (p.id === game.localId) game.lastLockId = -1;
        }
      } else {
        p.lockedId = -1;
      }

      // Smoothly magnetize aim angle inside cone
      const diff = angleDiff(p.aimAngle, targetAngle);
      const maxTurn = (locked ? ws.trackSpeed : 22) * dt;
      if (Math.abs(diff) <= maxTurn) p.aimAngle = targetAngle;
      else p.aimAngle = normAngle(p.aimAngle + Math.sign(diff) * maxTurn);

      // Reloading
      if (p.inRld) {
        p.inRld = false;
        startReload(p, ws);
      }
      if (p.reloading) {
        p.reloadTimer -= dt;
        if (p.reloadTimer <= 0) {
          p.reloading = false;
          p.ammo = ws.mag;
          const novaRank = (p.upgrades && p.upgrades.reloadnova) || 0;
          if (novaRank > 0) {
            const rad = 115 + novaRank * 28;
            const ndmg = 30 + novaRank * 20;
            shockRings.push({ x: p.x, y: p.y, r: 10, maxR: rad, color: '#38bdf8', life: 0.28, maxLife: 0.28 });
            sfx.play('shock');
            if (game.mode === 'host') game.pendingEvents.push({ k: 'ring', x: p.x, y: p.y, r: rad, c: '#38bdf8' });
            for (const z of game.zombies) {
              if (z.hp <= 0) continue;
              const d = dist(p.x, p.y, z.x, z.y);
              if (d <= rad) {
                const ang = Math.atan2(z.y - p.y, z.x - p.x);
                damageZombie(z, ndmg, p, Math.cos(ang), Math.sin(ang), 240, '#38bdf8', false);
              }
            }
          }
        }
      } else {
        // Burst continuation
        if (p.burstLeft > 0) {
          p.burstCd -= dt;
          if (p.burstCd <= 0) {
            if (p.ammo > 0) {
              fireWeaponShot(p, ws);
              p.burstLeft -= 1;
              p.burstCd = ws.burstGap;
            } else {
              p.burstLeft = 0;
            }
          }
        } else if ((p.inFire || (p.inAutoFire && canAutoFire(p, ws, locked))) && p.fireCd <= 0 && p.ammo > 0) {
          fireWeaponShot(p, ws);
          p.fireCd = 1 / ws.rof;
          if (ws.burst > 1 && p.ammo > 0) {
            p.burstLeft = ws.burst - 1;
            p.burstCd = ws.burstGap;
          }
        }
      }

      // Orbiting Sawblades upgrade!
      const blades = p.upgrades.sawblade || 0;
      if (blades > 0) {
        p.sawAngle += dt * 4.4;
        const orbitR = 54;
        for (const key in p.sawHitCd) {
          p.sawHitCd[key] -= dt;
          if (p.sawHitCd[key] <= 0) delete p.sawHitCd[key];
        }
        for (let b = 0; b < blades; b++) {
          const ang = p.sawAngle + (b * Math.PI * 2) / blades;
          const bx = p.x + Math.cos(ang) * orbitR;
          const by = p.y + Math.sin(ang) * orbitR;
          for (let zi = game.zombies.length - 1; zi >= 0; zi--) {
            const z = game.zombies[zi];
            if (z.hp <= 0 || p.sawHitCd[z.id]) continue;
            if (distSq(bx, by, z.x, z.y) <= (14 + z.radius) * (14 + z.radius)) {
              p.sawHitCd[z.id] = 0.28;
              const d = dist(p.x, p.y, z.x, z.y) || 1;
              damageZombie(z, 22 + blades * 6, p, (z.x - p.x) / d, (z.y - p.y) / d, 110, '#38bdf8', false);
            }
          }
        }
      }
    }

    // 3. Bullets update & hit detection
    for (let i = 0; i < bulletPool.items.length; i++) {
      const b = bulletPool.items[i];
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < WALL_PAD || b.x > WORLD_W - WALL_PAD || b.y < WALL_PAD || b.y > WORLD_H - WALL_PAD) {
        spawnParticles(b.x, b.y, b.color, 3, 40, 120, 0.08, 0.16, 2.2);
        b.active = false;
        continue;
      }
      // Hit barricades
      let hitWall = false;
      for (let wi = 0; wi < BARRICADES.length; wi++) {
        if (pointInRect(b.x, b.y, BARRICADES[wi], b.radius * 0.6)) {
          spawnParticles(b.x, b.y, '#ffd166', 4, 60, 180, 0.08, 0.2, 2.3);
          hitWall = true;
          break;
        }
      }
      if (hitWall) { b.active = false; continue; }

      // Hit zombies
      const attacker = game.playerMap[b.ownerId];
      for (let zi = game.zombies.length - 1; zi >= 0; zi--) {
        const z = game.zombies[zi];
        if (z.hp <= 0 || (b.hitSet && b.hitSet.has(z.id))) continue;
        const rr = b.radius + z.radius;
        if (distSq(b.x, b.y, z.x, z.y) <= rr * rr) {
          if (b.hitSet) b.hitSet.add(z.id);
          const spd = Math.hypot(b.vx, b.vy) || 1;
          const nx = b.vx / spd;
          const ny = b.vy / spd;
          damageZombie(z, b.dmg, attacker, nx, ny, b.knockback, b.crit ? '#ffe066' : '#ffffff', b.crit);
          spawnParticles(b.x, b.y, z.typeIdx === 1 ? '#ff4d61' : '#8ef05a', 4, 40, 145, 0.12, 0.26, 2.4);

          if (b.splash > 0) {
            shockRings.push({ x: b.x, y: b.y, r: 6, maxR: b.splash, color: '#e879f9', life: 0.22, maxLife: 0.22 });
            for (const z2 of game.zombies) {
              if (z2.id === z.id || z2.hp <= 0) continue;
              if (distSq(b.x, b.y, z2.x, z2.y) <= b.splash * b.splash) {
                damageZombie(z2, Math.round(b.dmg * 0.45), attacker, 0, 0, 40, '#e879f9', false);
              }
            }
          }

          if (attacker && attacker.upgrades.cryo) {
            const cRank = attacker.upgrades.cryo;
            z.chillTimer = 1.8;
            z.chillMult = Math.max(0.35, 1 - cRank * 0.28);
          }

          if (b.crit && attacker && attacker.upgrades.explosive) {
            const eRank = attacker.upgrades.explosive;
            const eRad = 68 + eRank * 18;
            const eDmg = Math.round(b.dmg * (0.4 + eRank * 0.15));
            shockRings.push({ x: b.x, y: b.y, r: 8, maxR: eRad, color: '#fb923c', life: 0.24, maxLife: 0.24 });
            for (const z2 of game.zombies) {
              if (z2.id === z.id || z2.hp <= 0) continue;
              if (distSq(b.x, b.y, z2.x, z2.y) <= eRad * eRad) {
                damageZombie(z2, eDmg, attacker, 0, 0, 120, '#fb923c', false);
              }
            }
          }

          if (attacker && attacker.upgrades.lightning && Math.random() < 0.48) {
            triggerChainLightning(z, attacker, attacker.upgrades.lightning);
          }

          if (b.pierce > 0) b.pierce -= 1;
          else { b.active = false; break; }
        }
      }
    }

    // 4. Wave Spawner
    if (game.waveToSpawn > 0) {
      game.waveSpawnTimer -= dt;
      if (game.waveSpawnTimer <= 0 && game.zombies.length < 75) {
        const typeIdx = pickZombieType(game.wave);
        spawnZombie(typeIdx, game.wave);
        game.waveToSpawn -= 1;
        const gmLoop = GAME_MODES[game.gameMode] || GAME_MODES.survival;
        game.waveSpawnTimer = Math.max(0.18, (0.92 - game.wave * 0.055) * gmLoop.spawnDelayMult);
      }
    } else if (game.zombies.length === 0) {
      const gmLoop = GAME_MODES[game.gameMode] || GAME_MODES.survival;
      game.waveClearTimer += dt;
      if (game.waveClearTimer >= gmLoop.breakDur) {
        startWave(game.wave + 1);
      }
    }

    // 5. Zombies AI + Separation + Attacks
    for (let i = game.zombies.length - 1; i >= 0; i--) {
      if (game.zombies[i].hp <= 0) game.zombies.splice(i, 1);
    }

    for (let i = 0; i < game.zombies.length; i++) {
      const z = game.zombies[i];
      if (z.flash > 0) z.flash -= dt;
      if (z.atkCd > 0) z.atkCd -= dt;
      z.wobble += dt * 7.5;
      z.stateFlag = 0;

      // Nearest alive player
      let target = null;
      let bestD2 = Infinity;
      for (const p of game.players) {
        if (p.state !== 'alive') continue;
        const d2 = distSq(z.x, z.y, p.x, p.y);
        if (d2 < bestD2) { bestD2 = d2; target = p; }
      }
      if (!target) continue;

      const d = Math.sqrt(bestD2) || 1;
      const dx = (target.x - z.x) / d;
      const dy = (target.y - z.y) / d;
      z.ang = Math.atan2(dy, dx);

      // Spitter ranged telegraph attack
      if (z.chillTimer > 0) z.chillTimer -= dt;
      const effChill = z.chillTimer > 0 ? (z.chillMult || 0.72) : 1;
      const zSpd = z.speed * effChill;
      if (z.typeIdx === 3) {
        z.spitCd -= dt;
        const idealMin = 240;
        const moveMul = d < idealMin ? -0.45 : d > 360 ? 1.0 : 0.15;
        z.x += (dx * zSpd * moveMul + z.vx) * dt;
        z.y += (dy * zSpd * moveMul + z.vy) * dt;
        if (z.spitCd <= 0.65 && d < 560) z.stateFlag = 1;
        if (z.spitCd <= 0 && d < 560) {
          z.spitCd = rand(2.9, 4.1);
          const leadX = clamp(target.x + target.vx * 0.35 + rand(-24, 24), 80, WORLD_W - 80);
          const leadY = clamp(target.y + target.vy * 0.35 + rand(-24, 24), 80, WORLD_H - 80);
          acidProjs.push({ id: nextEntId++, x1: z.x, y1: z.y, tx: leadX, ty: leadY, t: 0, dur: 0.88 });
          sfx.play('spit');
          if (game.mode === 'host') game.pendingEvents.push({ k: 'sfx', s: 'spit' });
        }
      } else if (z.typeIdx === 4) {
        // Alpha Brute boss: periodically slams shockwave!
        z.slamCd -= dt;
        z.x += (dx * zSpd + z.vx) * dt;
        z.y += (dy * zSpd + z.vy) * dt;
        if (z.slamCd <= 0.7 && d < 175) z.stateFlag = 1;
        if (z.slamCd <= 0 && d < 160) {
          z.slamCd = 4.6;
          shockRings.push({ x: z.x, y: z.y, r: 16, maxR: 155, color: '#ff3e55', life: 0.42, maxLife: 0.42 });
          sfx.play('shock');
          if (game.mode === 'host') game.pendingEvents.push({ k: 'ring', x: Math.round(z.x), y: Math.round(z.y), r: 155, c: '#ff3e55' });
          for (const p of game.players) {
            if (p.state === 'alive' && dist(z.x, z.y, p.x, p.y) < 150) {
              damagePlayer(p, Math.round(z.dmg * 0.75));
            }
          }
        }
      } else {
        z.x += (dx * zSpd + z.vx) * dt;
        z.y += (dy * zSpd + z.vy) * dt;
      }

      // Decay knockback velocity
      z.vx *= Math.pow(0.015, dt);
      z.vy *= Math.pow(0.015, dt);

      // Soft separation between zombies
      for (let j = i + 1; j < game.zombies.length; j++) {
        const z2 = game.zombies[j];
        const minSep = z.radius + z2.radius + 2;
        const ox = z2.x - z.x;
        const oy = z2.y - z.y;
        const od2 = ox * ox + oy * oy;
        if (od2 > 0.01 && od2 < minSep * minSep) {
          const od = Math.sqrt(od2);
          const push = (minSep - od) * 0.5;
          const px = (ox / od) * push;
          const py = (oy / od) * push;
          z.x -= px; z.y -= py;
          z2.x += px; z2.y += py;
        }
      }

      // Wall collision + subtle slide nudge around barricades
      const oldX = z.x, oldY = z.y;
      resolveWorldBounds(z, z.radius);
      if (Math.abs(z.x - oldX) + Math.abs(z.y - oldY) > 0.8) {
        z.x += -dy * z.speed * 0.45 * dt;
        z.y += dx * z.speed * 0.45 * dt;
        resolveWorldBounds(z, z.radius);
      }

      // Melee bite damage
      if (d <= z.radius + target.radius + 3 && z.atkCd <= 0) {
        z.atkCd = 0.72;
        damagePlayer(target, z.dmg);
      }

      if (Math.random() < 0.00045) sfx.play('groan');
    }

    // 6. Acid projectiles & pools
    for (let i = acidProjs.length - 1; i >= 0; i--) {
      const a = acidProjs[i];
      a.t += dt;
      if (a.t >= a.dur) {
        acidPools.push({ x: a.tx, y: a.ty, r: 58, life: 3.4, maxLife: 3.4, tick: 0 });
        spawnParticles(a.tx, a.ty, '#a3e635', 10, 30, 120, 0.2, 0.45, 3);
        sfx.play('acid');
        acidProjs.splice(i, 1);
      }
    }
    for (let i = acidPools.length - 1; i >= 0; i--) {
      const ap = acidPools[i];
      ap.life -= dt;
      ap.tick -= dt;
      if (ap.tick <= 0) {
        ap.tick = 0.42;
        for (const p of game.players) {
          if (p.state === 'alive' && dist(p.x, p.y, ap.x, ap.y) < ap.r) {
            damagePlayer(p, 8 + Math.floor(game.wave * 0.8));
          }
        }
      }
      if (ap.life <= 0) acidPools.splice(i, 1);
    }

    // 7. XP gems magnetic collection
    for (let i = 0; i < gemPool.items.length; i++) {
      const g = gemPool.items[i];
      if (!g.active) continue;
      g.bob += dt * 4;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= Math.pow(0.05, dt);
      g.vy *= Math.pow(0.05, dt);

      const bestMagRank = game.players.reduce((m, p) => Math.max(m, (p.upgrades && p.upgrades.magnet) || 0), 0);
      const maxPullR = 135 * (1 + bestMagRank * 0.45);
      let nearest = null;
      let minD = maxPullR;
      for (const p of game.players) {
        if (p.isSpectator || p.state === 'dead') continue;
        const d = dist(g.x, g.y, p.x, p.y);
        if (d < minD) { minD = d; nearest = p; }
      }
      if (nearest) {
        const pull = (1 - minD / maxPullR) * 480 + 190;
        const ang = Math.atan2(nearest.y - g.y, nearest.x - g.x);
        g.x += Math.cos(ang) * pull * dt;
        g.y += Math.sin(ang) * pull * dt;
        if (minD < nearest.radius + 14) {
          g.active = false;
          const xpMult = 1 + bestMagRank * 0.12;
          game.xp += Math.round(g.val * xpMult * (GAME_MODES[game.gameMode] || GAME_MODES.survival).xpMult);
          sfx.play('xp');
          if (game.mode === 'host') game.pendingEvents.push({ k: 'sfx', s: 'xp' });
          if (!game.draftActive && game.xp >= game.xpToNext) {
            triggerSquadLevelUp();
          }
        }
      }
    }

    // 8. Weapon Crates lifecycle (grace timer, auto-despawn) + proximity offers
    for (let ci = game.crates.length - 1; ci >= 0; ci--) {
      const c = game.crates[ci];
      c.bob += dt * 3;
      if (typeof c.dropGrace === 'number' && c.dropGrace > 0) {
        c.dropGrace = Math.max(0, c.dropGrace - dt);
        if (c.dropGrace <= 0) c.dropOwnerId = null;
      }
      if (typeof c.ttl !== 'number') c.ttl = 65;
      c.ttl -= dt;
      if (c.ttl <= 0) {
        if (game.activeCrateOffer && game.activeCrateOffer.id === c.id) hideCrateOffer();
        spawnParticles(c.x, c.y, '#94a3b8', 8, 25, 90, 0.2, 0.4, 2.5);
        game.crates.splice(ci, 1);
        continue;
      }
      for (const p of game.players) {
        if (p.isSpectator || p.state !== 'alive') continue;
        if (c.dropOwnerId === p.id && c.dropGrace > 0) continue;
        if (dist(p.x, p.y, c.x, c.y) < 58) {
          if (p.id === game.localId) {
            if (!game.activeCrateOffer || game.activeCrateOffer.id !== c.id) {
              showCrateOffer(c);
            }
          } else if (game.mode === 'host' && (!p._lastCrateOffer || p._lastCrateOffer !== c.id)) {
            p._lastCrateOffer = c.id;
            const conn = net.connections.get(p.id);
            if (conn && conn.open) conn.send({ t: 'crate_offer', crate: c });
          }
        } else if (p.id === game.localId && game.activeCrateOffer && game.activeCrateOffer.id === c.id) {
          hideCrateOffer();
          if (game.crateDismissedId === c.id) game.crateDismissedId = -1;
        } else if (p.id !== game.localId && p._lastCrateOffer === c.id) {
          p._lastCrateOffer = -1;
        }
      }
    }
  }

  function gatherLocalInputIntoPlayer() {
    const lp = getLocalPlayer();
    if (!lp) return;

    // Combine touch floating stick + gamepad + desktop WASD cleanly
    let mx = input.leftStick.dx;
    let my = input.leftStick.dy;
    if (input.isGamepad && input.gamepad.connected && (Math.abs(input.gamepad.mx) > 0 || Math.abs(input.gamepad.my) > 0)) {
      mx = input.gamepad.mx;
      my = input.gamepad.my;
    }
    let kx = 0, ky = 0;
    if (input.keys.has('w') || input.keys.has('arrowup')) ky -= 1;
    if (input.keys.has('s') || input.keys.has('arrowdown')) ky += 1;
    if (input.keys.has('a') || input.keys.has('arrowleft')) kx -= 1;
    if (input.keys.has('d') || input.keys.has('arrowright')) kx += 1;
    if (kx !== 0 || ky !== 0) {
      const klen = Math.hypot(kx, ky);
      mx = kx / klen;
      my = ky / klen;
    }

    let rawAim = input.lastRawAim;
    let firing = false;
    let autoFire = false;
    if (input.rightStick.active && input.rightStick.mag >= STICK_DEADZONE) {
      rawAim = input.rightStick.angle;
      autoFire = saveData.stickMode === 'twozone' ? !!input.rightStick.armed : true;
    } else if (input.isGamepad && input.gamepad.connected) {
      if (input.gamepad.aimMag > 0.05) {
        rawAim = input.gamepad.aimAngle;
      }
      if (input.gamepad.aimMag >= 0.30) {
        autoFire = true;
      }
    } else if (!input.isTouch && input.mouseMoved) {
      const mw = screenToWorld(input.mouseX, input.mouseY);
      rawAim = Math.atan2(mw.y - lp.y, mw.x - lp.x);
      input.lastRawAim = rawAim;
      firing = input.mouseDown;
    }

    lp.inMx = mx;
    lp.inMy = my;
    lp.inRawAim = rawAim;
    lp.inFire = firing;
    lp.inAutoFire = autoFire;
    lp.inSmart = game.smartAimEnabled;
    if (input.dashQueued) { lp.inDash = true; input.dashQueued = false; }
    if (input.reloadQueued) { lp.inRld = true; input.reloadQueued = false; }
  }

  // ==================== 18. SNAPSHOT BROADCAST & CLIENT INTERP ====================
  function buildSnapshot() {
    const players = game.players.map((p) => [
      p.id, Math.round(p.x), Math.round(p.y), +p.aimAngle.toFixed(2),
      Math.round(p.hp), Math.round(p.maxHp), p.state === 'alive' ? 0 : p.state === 'downed' ? 1 : 2,
      +p.downedTimer.toFixed(1), +p.reviveProg.toFixed(2),
      p.ammo, p.mag, p.reloading ? +(1 - p.reloadTimer / p.reloadDur).toFixed(2) : 0,
      +(p.dashCd / p.dashMaxCd).toFixed(2), p.weaponId, p.rarityIdx, p.colorIdx, p.name,
      p.lockedId, p.flash > 0 ? 1 : 0, p.upgrades.sawblade || 0, +p.sawAngle.toFixed(2),
      p.muzzleFlash > 0 ? 1 : 0, p.kills, p.upgrades,
      p.activeSlot || 0, p.weaponSlots ? p.weaponSlots.map((s) => s ? [s.weaponId, s.rarityIdx, s.ammo] : null) : null,
      p.isSpectator ? 1 : 0,
    ]);
    const zombies = game.zombies.map((z) => [
      z.id, z.typeIdx, Math.round(z.x), Math.round(z.y), Math.round(z.hp), Math.round(z.maxHp),
      z.flash > 0 ? 1 : 0, +z.ang.toFixed(2), z.stateFlag,
    ]);
    const bullets = [];
    for (let i = 0; i < bulletPool.items.length; i++) {
      const b = bulletPool.items[i];
      if (!b.active) continue;
      bullets.push([Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), b.color, b.radius, b.wId || 'pistol']);
    }
    const gems = [];
    for (let i = 0; i < gemPool.items.length; i++) {
      const g = gemPool.items[i];
      if (!g.active) continue;
      gems.push([Math.round(g.x), Math.round(g.y), g.val]);
    }
    const crates = game.crates.map((c) => [c.id, Math.round(c.x), Math.round(c.y), c.weaponId, c.rarityIdx, Math.round(c.ttl || 65)]);
    const projs = acidProjs.map((a) => [Math.round(a.x1), Math.round(a.y1), Math.round(a.tx), Math.round(a.ty), +(a.t / a.dur).toFixed(2)]);
    const pools = acidPools.map((ap) => [Math.round(ap.x), Math.round(ap.y), ap.r, +(ap.life / ap.maxLife).toFixed(2)]);

    const evs = game.pendingEvents;
    game.pendingEvents = [];

    return {
      t: 'snap',
      w: game.wave,
      wts: game.waveToSpawn,
      xp: Math.round(game.xp),
      xpn: game.xpToNext,
      lvl: game.level,
      kl: game.totalKills,
      ts: game.timeScale,
      gm: game.gameMode,
      mp: game.mapId,
      ms: game.missionStage,
      mb: game.gameMode === 'mission' ? game.missionBeacons.map((b) => [Math.round(b.x), Math.round(b.y), b.r, +b.prog.toFixed(2)]) : null,
      dtLeft: +game.draftTimer.toFixed(1),
      p: players,
      z: zombies,
      b: bullets,
      g: gems,
      c: crates,
      ap: projs,
      ao: pools,
      e: evs,
    };
  }

  function applySnapshot(s) {
    game.wave = s.w;
    game.waveToSpawn = s.wts || 0;
    game.xp = s.xp;
    game.xpToNext = s.xpn;
    game.level = s.lvl;
    game.totalKills = s.kl;
    game.timeScale = s.ts;
    if (s.gm && GAME_MODES[s.gm]) game.gameMode = s.gm;
    if (s.mp && MAPS[s.mp] && s.mp !== game.mapId) applyMapById(s.mp);
    if (s.ms) game.missionStage = s.ms;
    if (Array.isArray(s.mb)) game.missionBeacons = s.mb.map((a) => ({ x: a[0], y: a[1], r: a[2], prog: a[3] }));
    updateSpectatorUI();
    game.draftTimer = s.dtLeft;

    // Sync players
    const seen = new Set();
    for (const arr of s.p) {
      const id = arr[0];
      seen.add(id);
      let p = game.playerMap[id];
      if (!p) {
        p = createPlayerObj(id, arr[16], arr[15], arr[1], arr[2]);
        game.players.push(p);
        game.playerMap[id] = p;
      }
      p.tx = arr[1]; p.ty = arr[2];
      // Snap on huge desync, otherwise smoothly reconcile
      if (distSq(p.x, p.y, p.tx, p.ty) > 150 * 150) { p.x = p.tx; p.y = p.ty; }
      p.tAim = arr[3];
      p.hp = arr[4]; p.maxHp = arr[5];
      p.state = arr[6] === 0 ? 'alive' : arr[6] === 1 ? 'downed' : 'dead';
      p.downedTimer = arr[7]; p.reviveProg = arr[8];
      p.isSpectator = !!arr[26];
      p.ammo = arr[9]; p.mag = arr[10];
      p.reloading = arr[11] > 0;
      p.reloadTimer = (1 - arr[11]) * 1;
      p.reloadDur = 1;
      p.dashCd = arr[12] * p.dashMaxCd;
      p.weaponId = arr[13]; p.rarityIdx = arr[14];
      p.colorIdx = arr[15]; p.color = PLAYER_COLORS[arr[15] % 4].hex;
      p.name = arr[16];
      p.lockedId = arr[17];
      p.flash = arr[18] ? 0.08 : 0;
      p.upgrades.sawblade = arr[19];
      p.sawAngle = arr[20];
      p.muzzleFlash = arr[21] ? 0.06 : 0;
      p.kills = arr[22];
      p.upgrades = arr[23] && typeof arr[23] === 'object' ? { ...arr[23] } : {};
      if (typeof arr[24] === 'number') p.activeSlot = arr[24];
      if (Array.isArray(arr[25])) {
        p.weaponSlots = arr[25].map((s) => Array.isArray(s) ? { weaponId: s[0], rarityIdx: s[1], ammo: s[2] } : null);
      }
    }
    game.players = game.players.filter((p) => {
      if (!seen.has(p.id)) { delete game.playerMap[p.id]; return false; }
      return true;
    });

    // Sync zombies with interpolation map
    const oldZ = new Map(game.zombies.map((z) => [z.id, z]));
    game.zombies = s.z.map((arr) => {
      const t = ZOMBIE_TYPES[arr[1]];
      const prev = oldZ.get(arr[0]);
      return {
        id: arr[0], typeIdx: arr[1],
        x: prev ? prev.x : arr[2], y: prev ? prev.y : arr[3],
        tx: arr[2], ty: arr[3],
        hp: arr[4], maxHp: arr[5],
        radius: t.radius, flash: arr[6] ? 0.08 : 0,
        ang: arr[7], stateFlag: arr[8],
        wobble: prev ? prev.wobble : Math.random() * 6,
      };
    });

    // Sync bullets (rendered straight from snapshot buffer)
    bulletPool.clear();
    for (const arr of s.b) {
      const b = bulletPool.spawn();
      b.x = arr[0]; b.y = arr[1]; b.vx = arr[2]; b.vy = arr[3];
      b.color = arr[4]; b.radius = arr[5]; b.wId = arr[6] || 'pistol';
    }

    // Sync gems
    gemPool.clear();
    for (const arr of s.g) {
      const g = gemPool.spawn();
      g.x = arr[0]; g.y = arr[1]; g.val = arr[2]; g.bob = game.elapsed * 4;
    }

    // Sync crates
    game.crates = s.c.map((arr) => ({ id: arr[0], x: arr[1], y: arr[2], weaponId: arr[3], rarityIdx: arr[4], bob: game.elapsed * 3, ttl: typeof arr[5] === 'number' ? arr[5] : 65 }));

    // Sync acid
    acidProjs.length = 0;
    for (const arr of s.ap) acidProjs.push({ x1: arr[0], y1: arr[1], tx: arr[2], ty: arr[3], t: arr[4], dur: 1 });
    acidPools.length = 0;
    for (const arr of s.ao) acidPools.push({ x: arr[0], y: arr[1], r: arr[2], life: arr[3], maxLife: 1 });

    // Discrete FX/audio events
    if (Array.isArray(s.e)) {
      for (const ev of s.e) {
        if (ev.k === 'dmg') spawnDmgNum(ev.x, ev.y, ev.v, ev.c, ev.s);
        else if (ev.k === 'fx') spawnParticles(ev.x, ev.y, ev.c, ev.n, 45, 210, 0.2, 0.5, 3);
        else if (ev.k === 'arc') lightningArcs.push({ x1: ev.x1, y1: ev.y1, x2: ev.x2, y2: ev.y2, life: 0.14, maxLife: 0.14 });
        else if (ev.k === 'ring') shockRings.push({ x: ev.x, y: ev.y, r: 10, maxR: ev.r, color: ev.c, life: 0.36, maxLife: 0.36 });
        else if (ev.k === 'slash') game.slashArcs.push({ x: ev.x, y: ev.y, ang: ev.a, halfArc: ev.h, r: ev.r, col: ev.c, life: 0.16, maxLife: 0.16 });
        else if (ev.k === 'sfx') sfx.play(ev.s);
        else if (ev.k === 'wave') showWaveBanner(ev.w, ev.sub);
        else if (ev.k === 'hurt' && ev.id === game.localId) {
          game.hurtFlash = 0.85; addShake(5.5); sfx.play('hurt'); triggerRumble(0.6, 0.4, 140);
        }
      }
    }
  }

  function updateClientInterpolation(dt) {
    game.elapsed += dt;
    const lp = getLocalPlayer();
    gatherLocalInputIntoPlayer();

    // Send input packet to host ~25Hz
    game.inputTimer -= dt;
    if (lp && net.hostConn && net.hostConn.open && (game.inputTimer <= 0 || lp.inDash || lp.inRld)) {
      game.inputTimer = 1 / INPUT_RATE;
      net.hostConn.send({
        t: 'in',
        mx: +lp.inMx.toFixed(2),
        my: +lp.inMy.toFixed(2),
        ra: +lp.inRawAim.toFixed(2),
        f: lp.inFire ? 1 : 0,
        af: lp.inAutoFire ? 1 : 0,
        sa: lp.inSmart,
        d: lp.inDash ? 1 : 0,
        r: lp.inRld ? 1 : 0,
        seq: ++game.inputSeq,
      });
      lp.inDash = false;
      lp.inRld = false;
    }

    // Smoothly predict local player movement for snappy mobile feel
    const smooth = 1 - Math.exp(-15 * dt);
    for (const p of game.players) {
      if (p.id === game.localId && p.state === 'alive') {
        const spd = 238 * (1 + (p.upgrades.speed || 0) * 0.12);
        p.x += p.inMx * spd * dt * game.timeScale;
        p.y += p.inMy * spd * dt * game.timeScale;
        resolveWorldBounds(p, p.radius);
        // Gentle server reconciliation pull
        const err = dist(p.x, p.y, p.tx, p.ty);
        if (err > 18) {
          p.x = lerp(p.x, p.tx, 1 - Math.exp(-9 * dt));
          p.y = lerp(p.y, p.ty, 1 - Math.exp(-9 * dt));
        }
        p.aimAngle = normAngle(p.aimAngle + angleDiff(p.aimAngle, p.tAim) * Math.min(1, 20 * dt));
      } else {
        p.x = lerp(p.x, p.tx, smooth);
        p.y = lerp(p.y, p.ty, smooth);
        p.aimAngle = normAngle(p.aimAngle + angleDiff(p.aimAngle, p.tAim) * smooth);
      }
    }

    for (const z of game.zombies) {
      z.x = lerp(z.x, z.tx, smooth);
      z.y = lerp(z.y, z.ty, smooth);
      z.wobble += dt * 7.5;
    }

    // Move snapshot bullets smoothly between packets
    for (let i = 0; i < bulletPool.items.length; i++) {
      const b = bulletPool.items[i];
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }

    // Hide crate prompt if client walks away or crate was picked up
    if (game.activeCrateOffer && lp) {
      const stillThere = game.crates.find((c) => c.id === game.activeCrateOffer.id);
      if (!stillThere || dist(lp.x, lp.y, stillThere.x, stillThere.y) > 95) {
        hideCrateOffer();
      }
    }
  }

  function updateVisualFX(dt) {
    for (let i = 0; i < particlePool.items.length; i++) {
      const p = particlePool.items[i];
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }
    for (let i = 0; i < dmgNumPool.items.length; i++) {
      const d = dmgNumPool.items[i];
      if (!d.active) continue;
      d.y += d.vy * dt;
      d.vy *= Math.pow(0.25, dt);
      d.life -= dt;
      if (d.life <= 0) d.active = false;
    }
    for (let i = lightningArcs.length - 1; i >= 0; i--) {
      lightningArcs[i].life -= dt;
      if (lightningArcs[i].life <= 0) lightningArcs.splice(i, 1);
    }
    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= dt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }
    for (let i = shockRings.length - 1; i >= 0; i--) {
      const r = shockRings[i];
      r.life -= dt;
      r.r = lerp(r.maxR, 12, Math.max(0, r.life / r.maxLife));
      if (r.life <= 0) shockRings.splice(i, 1);
    }
    if (game.waveBannerTimer > 0) {
      game.waveBannerTimer -= dt;
      if (game.waveBannerTimer <= 0) dom.waveBanner.classList.add('hidden');
    }
    if (game.hurtFlash > 0) {
      game.hurtFlash = Math.max(0, game.hurtFlash - dt * 2.4);
    }
    // Screen shake decay
    if (cam.shake > 0.1) {
      cam.shakeX = (Math.random() * 2 - 1) * cam.shake;
      cam.shakeY = (Math.random() * 2 - 1) * cam.shake;
      cam.shake *= Math.pow(0.002, dt);
    } else {
      cam.shake = 0; cam.shakeX = 0; cam.shakeY = 0;
    }
  }

  // ==================== 19. RENDERER ====================
  function drawArena(time) {
    const mapDef = MAPS[game.mapId] || MAPS.sector7;
    // Dark void outside boundary
    ctx.fillStyle = mapDef.voidBg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Arena floor base
    ctx.save();
    ctx.fillStyle = (mapDef.usePattern && asphaltPattern) ? asphaltPattern : mapDef.floorBg;
    ctx.fillRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);

    // Tactical lane markings
    ctx.strokeStyle = mapDef.line1;
    ctx.lineWidth = 4;
    ctx.setLineDash([34, 28]);
    ctx.beginPath();
    ctx.moveTo(WALL_PAD, WORLD_H * 0.5);
    ctx.lineTo(WORLD_W - WALL_PAD, WORLD_H * 0.5);
    ctx.stroke();

    ctx.strokeStyle = mapDef.line2;
    ctx.beginPath();
    ctx.moveTo(WORLD_W * 0.5, WALL_PAD);
    ctx.lineTo(WORLD_W * 0.5, WORLD_H - WALL_PAD);
    ctx.stroke();
    ctx.setLineDash([]);

    // Center sector ring decal
    ctx.strokeStyle = mapDef.ring;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 128, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 148, 0, Math.PI * 2);
    ctx.stroke();

    // Crosswalk stripes on vertical lane
    ctx.fillStyle = 'rgba(226, 232, 240, 0.08)';
    for (let i = -3; i <= 3; i++) {
      ctx.fillRect(WORLD_W * 0.5 - 64 + i * 20, WORLD_H * 0.5 - 210, 11, 36);
      ctx.fillRect(WORLD_W * 0.5 - 64 + i * 20, WORLD_H * 0.5 + 174, 11, 36);
    }

    // Ground decals (splats + brass shell casings)
    for (let i = 0; i < decals.length; i++) {
      const d = decals[i];
      ctx.globalAlpha = d.alpha;
      if (d.kind === 'splat') {
        ctx.fillStyle = d.col;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.ang);
        ctx.fillStyle = d.col;
        ctx.fillRect(-3, -1.2, 6, 2.4);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    // Streetlamp glow pools (subtle ambient lighting)
    for (const l of STREETLAMPS) {
      const gr = ctx.createRadialGradient(l.x, l.y, 12, l.x, l.y, l.r);
      gr.addColorStop(0, l.col);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Acid pools
    for (const ap of acidPools) {
      const alpha = Math.min(1, ap.life * 2);
      ctx.save();
      ctx.globalAlpha = 0.65 * alpha;
      const g = ctx.createRadialGradient(ap.x, ap.y, 6, ap.x, ap.y, ap.r);
      g.addColorStop(0, 'rgba(163, 230, 53, 0.8)');
      g.addColorStop(0.75, 'rgba(101, 163, 13, 0.5)');
      g.addColorStop(1, 'rgba(77, 124, 15, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ap.x, ap.y, ap.r, 0, Math.PI * 2);
      ctx.fill();
      // Bubbles
      ctx.fillStyle = 'rgba(217, 249, 157, 0.55)';
      const bx = ap.x + Math.sin(time * 5 + ap.x) * ap.r * 0.35;
      const by = ap.y + Math.cos(time * 4 + ap.y) * ap.r * 0.3;
      ctx.beginPath();
      ctx.arc(bx, by, 4 + Math.sin(time * 9) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Acid telegraph rings
    for (const pr of acidProjs) {
      const prog = clamp(pr.t / pr.dur, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pr.tx, pr.ty, 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(163, 230, 53, 0.16)';
      ctx.beginPath();
      ctx.arc(pr.tx, pr.ty, 58 * prog, 0, Math.PI * 2);
      ctx.fill();
      // Flying lob dot
      const x = lerp(pr.x1, pr.tx, prog);
      const y = lerp(pr.y1, pr.ty, prog) - Math.sin(prog * Math.PI) * 90;
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Perimeter hazard wall
    ctx.strokeStyle = '#ff3e55';
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(255,62,85,0.45)';
    ctx.shadowBlur = 12;
    ctx.strokeRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);
    ctx.shadowBlur = 0;

    // Barricades (crisp bevel concrete/crate styling)
    for (const b of BARRICADES) {
      // Soft drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(b.x + 6, b.y + 8, b.w, b.h);
      if (b.kind === 'jersey') {
        ctx.fillStyle = '#2d3544';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#3b4558';
        ctx.fillRect(b.x + 3, b.y + 3, b.w - 6, b.h * 0.45);
        // Hazard chevrons at ends
        ctx.fillStyle = '#ffb830';
        ctx.fillRect(b.x + 6, b.y + 6, 12, b.h - 12);
        ctx.fillRect(b.x + b.w - 18, b.y + 6, 12, b.h - 12);
      } else if (b.kind === 'container') {
        ctx.fillStyle = '#243242';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#0ea5e9';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let ry = b.y + 16; ry < b.y + b.h - 10; ry += 18) {
          ctx.fillRect(b.x + 6, ry, b.w - 12, 4);
        }
      } else {
        ctx.fillStyle = '#3a3933';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#5c5849';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    ctx.restore();
  }

  function drawCrates(time) {
    for (const c of game.crates) {
      if (typeof c.ttl === 'number' && c.ttl <= 8 && Math.floor(time * 8) % 2 === 0) continue;
      const rar = RARITIES[c.rarityIdx] || RARITIES[0];
      const pulse = 1 + Math.sin(time * 4.2 + c.bob) * 0.12;
      const hoverY = Math.sin(time * 3.0 + c.bob) * 2.0;

      ctx.save();
      ctx.translate(c.x, c.y);

      // Radial rarity glow aura underneath the weapon case
      const glowR = 40 * pulse;
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, glowR);
      grad.addColorStop(0, rar.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle outer beacon ring
      ctx.strokeStyle = rar.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Ground drop shadow
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(0, 12, 21, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Case body (slight floating bob)
      ctx.translate(0, hoverY);
      ctx.globalAlpha = 1;

      const cw = 42;
      const ch = 26;
      const hw = cw * 0.5;
      const hh = ch * 0.5;

      // Top carry handle
      ctx.strokeStyle = rar.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -hh);
      ctx.lineTo(-7, -hh - 4);
      ctx.lineTo(7, -hh - 4);
      ctx.lineTo(7, -hh);
      ctx.stroke();

      // Hard-shell dark gun case (roundRect with legacy WebView fallback)
      ctx.fillStyle = '#151c28';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-hw, -hh, cw, ch, 4);
      else ctx.rect(-hw, -hh, cw, ch);
      ctx.fill();

      // Inner recessed panel
      ctx.fillStyle = '#1f293a';
      ctx.fillRect(-hw + 4, -hh + 4, cw - 8, ch - 8);

      // Horizontal lid seam
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-hw + 2, -hh + 6);
      ctx.lineTo(hw - 2, -hh + 6);
      ctx.stroke();

      // Glowing rarity border
      ctx.strokeStyle = rar.color;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = rar.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-hw, -hh, cw, ch, 4);
      else ctx.rect(-hw, -hh, cw, ch);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Side tactical latches
      ctx.fillStyle = rar.color;
      ctx.fillRect(-13, -hh - 1, 5, 4);
      ctx.fillRect(8, -hh - 1, 5, 4);

      // Crisp clean weapon silhouette inside (same icon on all weapon crates — no '+' cross!)
      ctx.fillStyle = rar.color;
      ctx.beginPath();
      ctx.moveTo(-13, 3);
      ctx.lineTo(-8, 1);
      ctx.lineTo(-8, 5);
      ctx.lineTo(-13, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-8, -1.5, 19, 4.2);
      ctx.fillRect(11, -0.5, 5, 2.2);
      ctx.fillRect(-4, 2.5, 3.2, 5.2);
      ctx.fillRect(2, 2.5, 2.6, 5.8);
      ctx.fillRect(-2, -3.6, 5, 1.8);

      ctx.restore();
    }
  }

  function drawGems(time) {
    for (let i = 0; i < gemPool.items.length; i++) {
      const g = gemPool.items[i];
      if (!g.active) continue;
      const isBig = g.val >= 25;
      const s = (isBig ? 7.5 : 5.5) + Math.sin(time * 6 + g.bob) * 0.8;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.fillStyle = isBig ? '#fbbf24' : '#00f0ff';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.72, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.72, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSmartAimConeAndReticle(p) {
    if (p.state !== 'alive' || !game.smartAimEnabled) return;
    const ws = getWeaponStats(p.weaponId, p.rarityIdx, p.upgrades);
    const halfRad = degToRad(ws.aimConeHalfDeg);
    const rawAng = p.id === game.localId ? input.lastRawAim : p.aimAngle;
    const coneLen = Math.min(ws.autoFireRange, 400);

    ctx.save();
    ctx.translate(p.x, p.y);
    const grad = ctx.createRadialGradient(0, 0, 18, 0, 0, coneLen);
    const baseHex = ws.rarity.color;
    grad.addColorStop(0, baseHex + '2c');
    grad.addColorStop(0.6, baseHex + '14');
    grad.addColorStop(1, baseHex + '00');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, coneLen, rawAng - halfRad, rawAng + halfRad);
    ctx.closePath();
    ctx.fill();

    // Subtle cone edge ticks
    ctx.strokeStyle = baseHex + '44';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rawAng - halfRad) * 26, Math.sin(rawAng - halfRad) * 26);
    ctx.lineTo(Math.cos(rawAng - halfRad) * coneLen * 0.8, Math.sin(rawAng - halfRad) * coneLen * 0.8);
    ctx.moveTo(Math.cos(rawAng + halfRad) * 26, Math.sin(rawAng + halfRad) * 26);
    ctx.lineTo(Math.cos(rawAng + halfRad) * coneLen * 0.8, Math.sin(rawAng + halfRad) * coneLen * 0.8);
    ctx.stroke();
    if (ws.autoFireRange <= 400) {
      ctx.strokeStyle = baseHex + '55';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, coneLen, rawAng - halfRad, rawAng + halfRad);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // Lock-on bracket reticle on targeted zombie
    if (p.lockedId !== -1) {
      const z = game.zombies.find((item) => item.id === p.lockedId);
      if (z) {
        const br = z.radius + (p.rarityIdx >= 3 ? 11 : 8) + Math.sin(game.elapsed * 14) * 2;
        ctx.save();
        ctx.translate(z.x, z.y);
        if (p.rarityIdx >= 3) ctx.rotate(Math.PI * 0.25);
        ctx.strokeStyle = ws.rarity.color;
        ctx.lineWidth = p.rarityIdx >= 2 ? 2.6 : 1.8;
        const l = 7;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          ctx.beginPath();
          ctx.moveTo(sx * br, sy * (br - l));
          ctx.lineTo(sx * br, sy * br);
          ctx.lineTo(sx * (br - l), sy * br);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  function drawPlayers(time) {
    // Dash afterimages
    for (const a of afterimages) {
      ctx.save();
      ctx.globalAlpha = (a.life / 0.16) * 0.35;
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const p of game.players) {
      if (p.isSpectator || p.state === 'dead') continue;

      // Local Smart-Aim cone underneath
      if (p.id === game.localId) drawSmartAimConeAndReticle(p);

      // Flashlight cone
      if (p.state === 'alive') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.aimAngle);
        const fg = ctx.createRadialGradient(14, 0, 8, 120, 0, 220);
        fg.addColorStop(0, 'rgba(255, 248, 220, 0.14)');
        fg.addColorStop(1, 'rgba(255, 248, 220, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.arc(10, 0, 240, -0.34, 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Downed revive ring
      if (p.state === 'downed') {
        ctx.save();
        ctx.translate(p.x, p.y);
        const pulse = 1 + Math.sin(time * 9) * 0.06;
        ctx.strokeStyle = 'rgba(255, 62, 85, 0.85)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, REVIVE_RADIUS * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (p.reviveProg > 0) {
          ctx.strokeStyle = '#2eff8a';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, REVIVE_RADIUS - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.reviveProg);
          ctx.stroke();
        }
        // Countdown arc
        ctx.strokeStyle = '#ffb830';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(p.downedTimer / DOWNED_TIME, 0, 1));
        ctx.stroke();
        ctx.restore();
      }

      // Player body
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.aimAngle);

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(-2, 4, p.radius + 2, 0, Math.PI * 2);
      ctx.fill();

      // Blink slightly on invuln
      if (p.invuln > 0 && Math.floor(time * 20) % 2 === 0) ctx.globalAlpha = 0.65;

      // Weapon silhouette
      const ws = WEAPON_BY_ID[p.weaponId] || WEAPONS[0];
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = RARITIES[p.rarityIdx].color;
      ctx.lineWidth = 1.6;
      const wThick = (ws.id === 'launcher' || ws.id === 'minigun') ? 9.5 : (ws.id === 'shotgun' || ws.id === 'plasma' || ws.id === 'flamer') ? 8 : ws.id === 'smg' ? 5.5 : 6;
      ctx.fillRect(6, -wThick * 0.5 + 7, ws.barrelLen, wThick);
      ctx.strokeRect(6, -wThick * 0.5 + 7, ws.barrelLen, wThick);

      // Muzzle flash
      if (p.muzzleFlash > 0) {
        ctx.fillStyle = ws.color;
        ctx.shadowColor = ws.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(ws.barrelLen + 11, 7, ws.id === 'shotgun' ? 12 : 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Shoulders / Tactical vest
      ctx.fillStyle = p.flash > 0 ? '#ffffff' : p.darkColor;
      ctx.strokeStyle = p.flash > 0 ? '#ffffff' : p.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(-1, 0, 13, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Helmet + visor
      ctx.fillStyle = p.flash > 0 ? '#fff' : '#182230';
      ctx.beginPath();
      ctx.arc(2, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(7, 0, 4.4, -0.9, 0.9);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();

      // Orbiting Sawblades
      const blades = p.upgrades.sawblade || 0;
      if (blades > 0 && p.state === 'alive') {
        for (let b = 0; b < blades; b++) {
          const ang = p.sawAngle + (b * Math.PI * 2) / blades;
          const bx = p.x + Math.cos(ang) * 54;
          const by = p.y + Math.sin(ang) * 54;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(time * 16);
          ctx.fillStyle = '#38bdf8';
          ctx.shadowColor = '#00f0ff';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const r1 = 13, r2 = 6;
            const a1 = (k * Math.PI) / 4;
            const a2 = a1 + Math.PI / 8;
            if (k === 0) ctx.moveTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
            else ctx.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
            ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // Remote ally callsign tag
      if (p.id !== game.localId) {
        ctx.save();
        ctx.font = '800 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = p.color;
        ctx.fillText(p.name, p.x, p.y - 26);
        ctx.restore();
      }
    }
  }

  function drawRoundRect(x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawZombies(time) {
    for (const z of game.zombies) {
      const t = ZOMBIE_TYPES[z.typeIdx];
      const sway = Math.sin(z.wobble) * 0.12;
      ctx.save();
      ctx.translate(z.x, z.y);

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.44)';
      ctx.beginPath();
      ctx.arc(-2, 4, z.radius + 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Telegraph danger ring for Spitter or Alpha Brute
      if (z.stateFlag === 1) {
        ctx.strokeStyle = z.typeIdx === 4 ? 'rgba(255,62,85,0.8)' : 'rgba(163,230,53,0.8)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, z.typeIdx === 4 ? 155 : z.radius + 9 + Math.sin(time * 24) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.rotate(z.ang + sway);

      // Outstretched zombie arms
      ctx.fillStyle = z.flash > 0 ? '#ffffff' : t.color;
      const armLen = z.radius * 1.1;
      const armW = Math.max(5, z.radius * 0.34);
      drawRoundRect(z.radius * 0.25, -z.radius * 0.85, armLen, armW, 4);
      drawRoundRect(z.radius * 0.25, z.radius * 0.85 - armW, armLen, armW, 4);

      // Body silhouette
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = z.flash > 0 ? '#ffffff' : 'rgba(0,0,0,0.55)';
      ctx.lineWidth = z.typeIdx === 4 ? 4 : 2;
      ctx.stroke();

      // Archetype accent markings
      if (z.flash <= 0) {
        if (z.typeIdx === 3) {
          // Glowing lime acid sac on Spitter
          ctx.fillStyle = '#a3e635';
          ctx.beginPath();
          ctx.arc(-z.radius * 0.35, 0, z.radius * 0.52, 0, Math.PI * 2);
          ctx.fill();
        } else if (z.typeIdx === 2 || z.typeIdx === 4) {
          // Glowing toxic boils/shoulders on Brute/Alpha
          ctx.fillStyle = z.typeIdx === 4 ? '#ff3e55' : '#84cc16';
          ctx.beginPath();
          ctx.arc(-4, -z.radius * 0.55, 5, 0, Math.PI * 2);
          ctx.arc(-4, z.radius * 0.55, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Glowing eyes
      ctx.fillStyle = z.flash > 0 ? '#ffffff' : t.eye;
      ctx.shadowColor = t.eye;
      ctx.shadowBlur = 7;
      const ex = z.radius * 0.45;
      const ey = z.radius * 0.34;
      const er = z.typeIdx === 4 ? 4.2 : 2.6;
      ctx.beginPath();
      ctx.arc(ex, -ey, er, 0, Math.PI * 2);
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.restore();

      // HP bar on Brutes, Alpha Boss, or damaged elites
      if (z.hp < z.maxHp || z.typeIdx === 4) {
        const bw = z.typeIdx === 4 ? 70 : z.radius * 1.9;
        const bh = z.typeIdx === 4 ? 6 : 3.5;
        const bx = z.x - bw * 0.5;
        const by = z.y - z.radius - 11;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = z.typeIdx === 4 ? '#ff3e55' : '#7ef23f';
        ctx.fillRect(bx, by, bw * clamp(z.hp / z.maxHp, 0, 1), bh);
      }
    }
  }

  function drawBulletsAndFX() {
    // Mission Mode Relay Beacons
    if (game.gameMode === 'mission' && game.missionBeacons.length) {
      for (const bcn of game.missionBeacons) {
        const done = bcn.prog >= 1;
        ctx.save();
        ctx.strokeStyle = done ? '#22c55e' : '#facc15';
        ctx.lineWidth = done ? 4 : 3;
        ctx.beginPath();
        ctx.arc(bcn.x, bcn.y, bcn.r, 0, Math.PI * 2);
        ctx.stroke();
        if (bcn.prog > 0 && !done) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(bcn.x, bcn.y, bcn.r + 6, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * bcn.prog);
          ctx.stroke();
        }
        ctx.fillStyle = done ? 'rgba(34,197,94,0.18)' : 'rgba(250,204,21,0.10)';
        ctx.beginPath();
        ctx.arc(bcn.x, bcn.y, bcn.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Melee sweeping slash arcs
    for (let i = game.slashArcs.length - 1; i >= 0; i--) {
      const sa = game.slashArcs[i];
      const frac = clamp(sa.life / (sa.maxLife || 0.16), 0, 1);
      ctx.save();
      ctx.globalAlpha = frac * 0.85;
      ctx.strokeStyle = sa.col;
      ctx.lineWidth = 10 * frac + 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sa.x, sa.y, sa.r * (0.85 + 0.15 * (1 - frac)), sa.ang - sa.halfArc, sa.ang + sa.halfArc);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * frac;
      ctx.beginPath();
      ctx.arc(sa.x, sa.y, sa.r * (0.9 + 0.1 * (1 - frac)), sa.ang - sa.halfArc * 0.9, sa.ang + sa.halfArc * 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Bullets — distinct custom projectile silhouettes per weapon type
    for (let i = 0; i < bulletPool.items.length; i++) {
      const b = bulletPool.items[i];
      if (!b.active) continue;
      const spd = Math.hypot(b.vx, b.vy) || 1;
      const ux = b.vx / spd;
      const uy = b.vy / spd;
      const ang = Math.atan2(uy, ux);
      const lifeFrac = b.maxLife ? clamp(b.life / b.maxLife, 0, 1) : 1;
      const alpha = lifeFrac < 0.4 ? (lifeFrac / 0.4) * 0.95 : 0.96;
      const wId = b.wId || 'pistol';

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);

      if (wId === 'railgun') {
        // High-energy cyan rail slug with white razor core
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(4, 0);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(5, 0);
        ctx.stroke();
      } else if (wId === 'plasma') {
        // Pulsing energy orb with bright core & dark ring
        const r = Math.max(4.5, b.radius * 0.95);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fdf4ff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(1, 0, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else if (wId === 'flamer') {
        // Expanding flame puff (orange -> yellow core)
        const expand = 1 + (1 - lifeFrac) * 1.15;
        ctx.globalAlpha = alpha * 0.68;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * expand, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(1, 0, b.radius * expand * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (wId === 'launcher') {
        // Armored mortar warhead + exhaust flame
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(-5, -3);
        ctx.lineTo(-5, 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.fillRect(-5, -3.5, 8, 7);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(3, -3.5);
        ctx.lineTo(9, 0);
        ctx.lineTo(3, 3.5);
        ctx.closePath();
        ctx.fill();
      } else if (wId === 'carbine') {
        // Crisp elongated needle bolt
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(-7, -1.6);
        ctx.lineTo(5, 0);
        ctx.lineTo(-7, 1.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2, -0.7, 4, 1.4);
      } else if (wId === 'shotgun') {
        // Hot orange pellet spark with stubby wedge tail
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(-5, -1.4);
        ctx.lineTo(3, 0);
        ctx.lineTo(-5, 1.4);
        ctx.closePath();
        ctx.fill();
      } else {
        // Crisp brass tracer dart (pistol, smg, minigun)
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(-6, -1.4);
        ctx.lineTo(3.5, 0);
        ctx.lineTo(-6, 1.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0.5, -0.8, 2.5, 1.6);
      }
      ctx.restore();
    }

    // Shockwave rings
    for (const r of shockRings) {
      ctx.save();
      ctx.globalAlpha = clamp(r.life / r.maxLife, 0, 1);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Chain lightning arcs
    for (const a of lightningArcs) {
      ctx.save();
      ctx.globalAlpha = clamp(a.life / a.maxLife, 0, 1);
      ctx.strokeStyle = '#67e8f9';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(a.x1, a.y1);
      const midX = (a.x1 + a.x2) * 0.5 + rand(-14, 14);
      const midY = (a.y1 + a.y2) * 0.5 + rand(-14, 14);
      ctx.lineTo(midX, midY);
      ctx.lineTo(a.x2, a.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (let i = 0; i < particlePool.items.length; i++) {
      const p = particlePool.items[i];
      if (!p.active) continue;
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating Damage Numbers
    ctx.save();
    ctx.textAlign = 'center';
    for (let i = 0; i < dmgNumPool.items.length; i++) {
      const d = dmgNumPool.items[i];
      if (!d.active) continue;
      const a = clamp(d.life / d.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `900 ${Math.round(13 * d.scale)}px ui-monospace, monospace`;
      ctx.fillStyle = '#000';
      ctx.fillText(d.text, d.x + 1, d.y + 1);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, d.x, d.y);
    }
    ctx.restore();
  }

  function drawOffscreenIndicators() {
    const pad = 42;
    const drawArrow = (wx, wy, color, label) => {
      const sx = viewW * 0.5 + (wx - cam.x) * camZoom;
      const sy = viewH * 0.5 + (wy - cam.y) * camZoom;
      if (sx > 24 && sx < viewW - 24 && sy > 24 && sy < viewH - 24) return;
      const ang = Math.atan2(sy - viewH * 0.5, sx - viewW * 0.5);
      const ax = clamp(sx, pad, viewW - pad);
      const ay = clamp(sy, 72, viewH - pad);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-7, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      if (label) {
        ctx.rotate(-ang);
        ctx.font = '900 9px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, -11);
      }
      ctx.restore();
    };

    for (const p of game.players) {
      if (!p.isSpectator && p.id !== game.localId && p.state === 'downed') {
        drawArrow(p.x, p.y, '#ff3e55', 'REVIVE');
      }
    }
    for (const c of game.crates) {
      drawArrow(c.x, c.y, RARITIES[c.rarityIdx].color, 'CRATE');
    }
    for (const z of game.zombies) {
      if (z.typeIdx === 4 || (game.waveToSpawn === 0 && game.zombies.length <= 2)) {
        drawArrow(z.x, z.y, '#ff6b7d', z.typeIdx === 4 ? 'ALPHA' : '');
      }
    }
  }

  function drawVirtualJoysticks() {
    if (game.phase !== 'playing' || !input.isTouch || input.isGamepad) return;

    // Subtle resting thumb hints before first active press
    if (!input.leftStick.active) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(92, viewH - 86, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '800 9px ui-monospace, monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'center';
      ctx.fillText('MOVE', 92, viewH - 82);
      ctx.restore();
    }

    if (!input.rightStick.active) {
      ctx.save();
      ctx.globalAlpha = 0.20;
      ctx.strokeStyle = '#ffb830';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(viewW - 210, viewH - 86, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '800 9px ui-monospace, monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'center';
      ctx.fillText('AIM', viewW - 210, viewH - 82);
      ctx.restore();
    }

    // Active Left 8-Way Joystick
    if (input.leftStick.active) {
      const s = input.leftStick;
      ctx.save();
      ctx.translate(s.baseX, s.baseY);

      // Translucent base plate
      ctx.fillStyle = 'rgba(10, 16, 26, 0.42)';
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.46)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, s.maxR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 8-Way directional notch indicators
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const active = s.sector === i;
        ctx.strokeStyle = active ? '#00f0ff' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = active ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (s.maxR - 10), Math.sin(ang) * (s.maxR - 10));
        ctx.lineTo(Math.cos(ang) * (s.maxR - 1), Math.sin(ang) * (s.maxR - 1));
        ctx.stroke();
        if (active) {
          ctx.fillStyle = 'rgba(0, 240, 255, 0.16)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, s.maxR, ang - Math.PI / 8, ang + Math.PI / 8);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();

      // Thumb puck
      ctx.save();
      ctx.fillStyle = 'rgba(0, 240, 255, 0.85)';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(s.curX, s.curY, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Active Right Aim & Fire Stick
    if (input.rightStick.active) {
      const s = input.rightStick;
      const lp = getLocalPlayer();
      const col = lp ? RARITIES[lp.rarityIdx].color : '#ffb830';
      ctx.save();
      ctx.translate(s.baseX, s.baseY);
      ctx.fillStyle = 'rgba(14, 16, 24, 0.42)';
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, s.maxR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const ws = lp ? getWeaponStats(lp.weaponId, lp.rarityIdx, lp.upgrades) : null;
      const previewLock = lp && ws && lp.inSmart ? findSmartTarget(lp, input.lastRawAim, ws) : null;
      const isArmedFiring = !!(lp && ws && s.mag >= 0.14 && canAutoFire(lp, ws, previewLock));
      ctx.save();
      ctx.fillStyle = isArmedFiring ? col : 'rgba(255,255,255,0.45)';
      ctx.shadowColor = col;
      ctx.shadowBlur = isArmedFiring ? 16 : 0;
      ctx.beginPath();
      ctx.arc(s.curX, s.curY, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function renderFrame(time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#090b0f';
    ctx.fillRect(0, 0, viewW, viewH);

    // Camera follow local player (or alive ally if dead) with aim look-ahead
    let focus = getLocalPlayer();
    if (!focus || focus.state === 'dead') {
      focus = game.players.find((p) => p.state === 'alive') || focus;
    }
    if (isLocalSpectating() && game.specFreeCam) {
      cam.x = lerp(cam.x, game.specCamX, 0.22);
      cam.y = lerp(cam.y, game.specCamY, 0.22);
    } else if (isLocalSpectating()) {
      const st = getSpectateTarget();
      if (st) {
        cam.x = lerp(cam.x, st.x, 0.14);
        cam.y = lerp(cam.y, st.y, 0.14);
      }
    } else if (focus) {
      const look = focus.state === 'alive' ? 42 : 0;
      const targetX = focus.x + Math.cos(focus.aimAngle) * look;
      const targetY = focus.y + Math.sin(focus.aimAngle) * look;
      cam.x = lerp(cam.x, targetX, 0.14);
      cam.y = lerp(cam.y, targetY, 0.14);
    } else if (game.phase === 'lobby' || game.phase === 'staging') {
      // Gentle cinematic pan over arena during lobby
      cam.x = WORLD_W * 0.5 + Math.sin(time * 0.16) * 260;
      cam.y = WORLD_H * 0.5 + Math.cos(time * 0.12) * 140;
    }

    ctx.save();
    ctx.translate(viewW * 0.5 + cam.shakeX, viewH * 0.5 + cam.shakeY);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-cam.x, -cam.y);

    drawArena(time);
    drawGems(time);
    drawCrates(time);
    drawPlayers(time);
    drawZombies(time);
    drawBulletsAndFX();

    ctx.restore();

    if (game.phase === 'playing') {
      drawOffscreenIndicators();
      drawVirtualJoysticks();
    }
  }

  // ==================== 20. HUD UPDATE ====================
  let hudThrottle = 0;
  function updateHUD() {
    const lp = getLocalPlayer();
    if (!lp) return;
    const ws = getWeaponStats(lp.weaponId, lp.rarityIdx, lp.upgrades);

    // HP & XP
    const hpPct = clamp((lp.hp / lp.maxHp) * 100, 0, 100);
    dom.hudHpBar.style.width = `${hpPct}%`;
    dom.hudHpBar.style.background = hpPct < 30 ? 'linear-gradient(90deg, #dc2626, #ff4d61)' : hpPct < 60 ? 'linear-gradient(90deg, #f59e0b, #fbbf24)' : 'linear-gradient(90deg, #10b981, #2eff8a)';
    dom.hudHpText.textContent = lp.state === 'downed' ? 'DOWNED' : `${Math.round(lp.hp)} / ${lp.maxHp}`;
    dom.hudLevelBadge.textContent = `LVL ${game.level}`;
    dom.hudXpBar.style.width = `${clamp((game.xp / game.xpToNext) * 100, 0, 100)}%`;

    // Wave info
    const aliveHostiles = game.zombies.length + game.waveToSpawn;
    dom.hudWaveText.textContent = `WAVE ${game.wave}`;
    dom.hudAliveText.textContent = aliveHostiles === 0 ? 'CLEARING...' : `${aliveHostiles} HOSTILES`;
    dom.hudKillsText.textContent = `${game.totalKills} KILLS`;

    // Side-by-Side Dual Weapon Slots with crisp SVG weapon icons
    const getWepSVG = (wid) => {
      switch (wid) {
        case 'katana':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><rect x="3" y="8" width="8" height="2.4" rx="0.8"/><rect x="11" y="5.5" width="2" height="7.4" rx="0.6"/><path d="M13 8.2L34 5.8 31 9.8 13 10.2z"/></svg>';
        case 'sledge':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><rect x="3" y="8" width="22" height="2.4" rx="0.8"/><rect x="23" y="3" width="9" height="12" rx="1.6"/></svg>';
        case 'chainsaw':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><rect x="3" y="6" width="12" height="7" rx="1.5"/><path d="M15 7h16a3 3 0 0 1 0 5H15z" opacity=".9"/></svg>';
        case 'shotgun':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><path d="M2 12l5-2h7v3l-4 1-8 2z"/><rect x="13" y="7" width="21" height="3.2" rx="1"/><rect x="17" y="10.2" width="11" height="2" rx="0.6" opacity=".8"/><rect x="13" y="10" width="3" height="5" rx="0.6"/></svg>';
        case 'smg':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><rect x="4" y="6" width="20" height="4" rx="1"/><rect x="24" y="7" width="8" height="2" rx="0.6"/><rect x="10" y="10" width="3.2" height="5.5" rx="0.6"/><rect x="16" y="10" width="2.6" height="6" rx="0.5"/><rect x="11" y="4" width="6" height="2" rx="0.5" opacity=".75"/></svg>';
        case 'carbine':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><path d="M2 11l6-2v4l-6 1z"/><rect x="8" y="6.5" width="20" height="3.6" rx="0.8"/><rect x="28" y="7.4" width="6" height="1.8" rx="0.5"/><rect x="13" y="10" width="3" height="5" rx="0.6"/><path d="M18 10h2.8l-1 6h-2.5z"/><rect x="13" y="4.2" width="7" height="2" rx="0.5" opacity=".8"/></svg>';
        case 'plasma':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><path d="M3 11l5-3v4l-5 1z"/><rect x="8" y="5.5" width="19" height="5" rx="1.4"/><circle cx="29" cy="8" r="2.6" opacity=".9"/><rect x="13" y="10.5" width="3" height="4.8" rx="0.6"/><rect x="18" y="7" width="6" height="2" fill="#0b111c" opacity=".65"/></svg>';
        case 'railgun':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><path d="M2 10.5l6-2.5v3.5l-6 1z"/><rect x="8" y="6" width="12" height="4.2" rx="0.8"/><rect x="20" y="6.2" width="14" height="1.5" rx="0.4"/><rect x="20" y="8.8" width="14" height="1.5" rx="0.4"/><rect x="12" y="10.2" width="3" height="5" rx="0.6"/><rect x="11" y="3.8" width="8" height="1.9" rx="0.5" opacity=".85"/></svg>';
        case 'minigun':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><rect x="4" y="5.5" width="15" height="6.2" rx="1.2"/><rect x="19" y="5.8" width="15" height="1.5" rx="0.4"/><rect x="19" y="7.9" width="15" height="1.5" rx="0.4"/><rect x="19" y="10" width="15" height="1.5" rx="0.4"/><rect x="9" y="11.7" width="6" height="4.2" rx="0.8" opacity=".85"/><rect x="6" y="3.2" width="7" height="2" rx="0.5" opacity=".75"/></svg>';
        case 'flamer':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><rect x="5" y="6.2" width="17" height="4.8" rx="1"/><rect x="22" y="7.2" width="10" height="2.6" rx="0.6"/><circle cx="15" cy="13.2" r="3" opacity=".85"/><rect x="29" y="5.8" width="4" height="5.4" rx="1" opacity=".8"/></svg>';
        case 'launcher':
          return '<svg viewBox="0 0 36 18" fill="currentColor"><rect x="3" y="5.5" width="28" height="6.2" rx="1.8"/><rect x="31" y="6.8" width="3" height="3.6" rx="0.6"/><rect x="12" y="11.7" width="3.5" height="4.5" rx="0.6"/><rect x="20" y="11.7" width="3.2" height="4" rx="0.6" opacity=".8"/><rect x="10" y="3.3" width="6" height="2" rx="0.5" opacity=".8"/></svg>';
        default: // pistol
          return '<svg viewBox="0 0 36 18" fill="currentColor"><rect x="9" y="5" width="19" height="4.5" rx="1"/><rect x="27" y="6" width="3" height="2.4" rx="0.5"/><path d="M11 9.5h4.2l-1.5 6h-4z"/><rect x="15" y="9.5" width="3.5" height="2.2" opacity=".65"/></svg>';
      }
    };

    const renderSlotCard = (slotIdx, btn, rarEl, ammoEl, iconEl, nameEl, subEl) => {
      if (!btn) return;
      const isAct = (lp.activeSlot || 0) === slotIdx;
      const slot = (lp.weaponSlots && lp.weaponSlots[slotIdx]) || (isAct ? { weaponId: lp.weaponId, rarityIdx: lp.rarityIdx, ammo: lp.ammo } : null);
      if (!slot) {
        btn.className = 'wep-slot-card is-empty';
        rarEl.className = 'rarity-tag';
        rarEl.textContent = 'EMPTY';
        ammoEl.textContent = '';
        iconEl.innerHTML = '';
        nameEl.textContent = 'Empty Slot';
        subEl.textContent = 'Pick up crate';
        return;
      }
      const sws = getWeaponStats(slot.weaponId, slot.rarityIdx, lp.upgrades);
      btn.className = `wep-slot-card rarity-${sws.rarity.key}${isAct ? ' is-active' : ''}`;
      rarEl.className = `rarity-tag rarity-${sws.rarity.key}`;
      rarEl.textContent = sws.rarity.label;
      const curAmmo = isAct ? (lp.reloading ? 'RLD' : lp.ammo) : Math.min(sws.mag, typeof slot.ammo === 'number' ? slot.ammo : sws.mag);
      ammoEl.textContent = isAct && lp.reloading ? 'RLD' : (sws.isMelee ? '∞' : `${curAmmo}/${sws.mag}`);
      iconEl.innerHTML = getWepSVG(sws.id);
      nameEl.textContent = sws.name;
      subEl.textContent = isAct
        ? (game.smartAimEnabled ? `LOCK ${Math.round(sws.aimConeHalfDeg * 2)}°` : 'RAW AIM')
        : (input.isGamepad ? '[Y] SWAP' : (input.isTouch ? 'TAP SWAP' : `[${slotIdx + 1}] SWAP`));
    };

    renderSlotCard(0, dom.hudSlot0Btn, dom.hudSlot0Rarity, dom.hudSlot0Ammo, dom.hudSlot0Icon, dom.hudSlot0Name, dom.hudSlot0Sub);
    renderSlotCard(1, dom.hudSlot1Btn, dom.hudSlot1Rarity, dom.hudSlot1Ammo, dom.hudSlot1Icon, dom.hudSlot1Name, dom.hudSlot1Sub);

    const bothFilled = !!(lp.weaponSlots && lp.weaponSlots[0] && lp.weaponSlots[1]);
    if (dom.hudDropWeaponBtn) {
      dom.hudDropWeaponBtn.classList.toggle('hidden', !bothFilled);
      if (dom.hudDropLabel) {
        dom.hudDropLabel.textContent = input.isGamepad ? '[L3] DROP' : (input.isTouch ? 'DROP' : '[G] DROP');
      }
    }

    // Radial progress rings on mobile buttons
    const dashFrac = clamp(lp.dashCd / (lp.dashMaxCd || 2.2), 0, 1);
    dom.dashRing.style.strokeDashoffset = `${DASH_CIRC * dashFrac}`;

    if (lp.reloading) {
      const rldFrac = clamp(lp.reloadTimer / (lp.reloadDur || 1), 0, 1);
      dom.reloadRing.style.strokeDashoffset = `${RLD_CIRC * rldFrac}`;
      dom.reloadBtn.classList.remove('low-ammo');
    } else {
      const ammoFrac = clamp(1 - lp.ammo / (lp.mag || 1), 0, 1);
      dom.reloadRing.style.strokeDashoffset = `${RLD_CIRC * ammoFrac}`;
      dom.reloadBtn.classList.toggle('low-ammo', lp.ammo <= Math.max(2, Math.ceil(lp.mag * 0.2)));
    }

    // Downed banner
    if (lp.state === 'downed') {
      dom.downedBanner.classList.remove('hidden');
      dom.downedTimerText.textContent = `Crawl to a teammate — ${lp.downedTimer.toFixed(1)}s left`;
    } else {
      dom.downedBanner.classList.add('hidden');
    }

    // Red damage vignette & slow-mo status tint
    const lowHpPulse = lp.state === 'alive' && hpPct < 28 ? 0.35 + Math.sin(game.elapsed * 8) * 0.14 : 0;
    dom.damageVignette.style.opacity = `${clamp(Math.max(game.hurtFlash, lowHpPulse), 0, 0.9)}`;
    dom.statusOverlay.style.opacity = game.timeScale < 0.5 ? '0.95' : '0';

    // Draft timer bar in co-op
    if (game.draftActive && game.mode !== 'solo') {
      dom.draftTimerBar.style.width = `${clamp((game.draftTimer / DRAFT_TIMEOUT) * 100, 0, 100)}%`;
    }

    // Squad mini strip + upgrades chips (throttled slightly)
    if (++hudThrottle % 6 === 0) {
      if (game.players.length > 1) {
        dom.hudSquadStrip.innerHTML = game.players
          .filter((p) => p.id !== game.localId)
          .map((p) => {
            const pct = clamp((p.hp / p.maxHp) * 100, 0, 100);
            return `<span class="mini-mate ${p.state === 'downed' ? 'downed' : ''}">
              <span style="color:${p.color}">${escapeHtml(p.name.slice(0, 7))}</span>
              <span class="mini-mate-bar"><span style="width:${p.state === 'dead' ? 0 : pct}%;background:${p.state === 'downed' ? '#ff3e55' : p.color}"></span></span>
            </span>`;
          }).join('');
      } else {
        dom.hudSquadStrip.innerHTML = '';
      }

      const upgEntries = Object.entries(lp.upgrades).filter(([, v]) => v > 0);
      dom.hudUpgradesRow.innerHTML = upgEntries.map(([id, v]) => {
        const u = UPGRADE_BY_ID[id];
        return `<span class="upg-chip">${u ? u.icon : '★'} ${v}</span>`;
      }).join('');
    }
  }

  // ==================== 21. MAIN LOOP ====================
  let lastFrame = performance.now();
  function mainLoop(now) {
    const rawDt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;

    pollGamepad(rawDt);

    if (game.phase === 'playing' && isLocalSpectating()) {
      updateSpectatorUI();
      if (game.specFreeCam) {
        let fx = 0, fy = 0;
        if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) fx -= 1;
        if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) fx += 1;
        if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) fy -= 1;
        if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) fy += 1;
        if (fx || fy) {
          const fl = Math.hypot(fx, fy) || 1;
          game.specCamX = clamp(game.specCamX + (fx / fl) * 520 * dt, 80, WORLD_W - 80);
          game.specCamY = clamp(game.specCamY + (fy / fl) * 520 * dt, 80, WORLD_H - 80);
        }
      }
    }
    if (game.phase === 'playing') {
      if (game.mode === 'client') {
        updateClientInterpolation(rawDt);
      } else {
        updateHostSimulation(rawDt);
        if (game.mode === 'host') {
          game.snapTimer -= rawDt;
          if (game.snapTimer <= 0) {
            game.snapTimer = 1 / SNAPSHOT_RATE;
            broadcast(buildSnapshot());
          }
        }
      }
      updateVisualFX(rawDt);
      updateHUD();
    } else if (game.phase === 'gameover') {
      updateVisualFX(rawDt);
    }

    renderFrame(now * 0.001);
    requestAnimationFrame(mainLoop);
  }

  // ==================== 22. UI BINDINGS ====================
  function renderPauseBuildInspector() {
    renderPauseModeration();
    const lp = getLocalPlayer();
    if (!lp || !dom.pauseLoadoutGrid) return;
    const upg = lp.upgrades || {};

    // Loadout cards (Slot 1 & Slot 2)
    dom.pauseLoadoutGrid.innerHTML = [0, 1].map((idx) => {
      const isAct = (lp.activeSlot || 0) === idx;
      const slot = (lp.weaponSlots && lp.weaponSlots[idx]) || (isAct ? { weaponId: lp.weaponId, rarityIdx: lp.rarityIdx } : null);
      if (!slot) {
        return `<div class="build-wep-box"><div class="build-wep-top"><span class="rarity-tag">SLOT ${idx + 1}</span></div><div class="build-wep-name" style="opacity:.5">Empty</div><div class="build-wep-stats">Pick up a crate</div></div>`;
      }
      const ws = getWeaponStats(slot.weaponId, slot.rarityIdx, upg);
      const dps = Math.round(ws.dmg * ws.pellets * ws.rof);
      return `<div class="build-wep-box${isAct ? ' is-active' : ''}">
        <div class="build-wep-top">
          <span class="rarity-tag rarity-${ws.rarity.key}">${ws.rarity.label}</span>
          <span style="font-family:var(--mono);font-size:8px;color:${isAct ? '#00f0ff' : '#94a3b8'}">${isAct ? 'ACTIVE' : 'STOWED'}</span>
        </div>
        <div class="build-wep-name">${escapeHtml(ws.name)}</div>
        <div class="build-wep-stats">DMG ${ws.dmg}${ws.pellets > 1 ? `×${ws.pellets}` : ''} · DPS ${dps}<br/>AIM ${Math.round(ws.aimConeHalfDeg * 2)}° · MAG ${ws.mag} · RLD ${ws.reload.toFixed(2)}s</div>
      </div>`;
    }).join('');

    // Survivor Stats
    const activeWs = getWeaponStats(lp.weaponId, lp.rarityIdx, upg);
    const spdPct = (upg.speed || 0) * 12;
    const critPct = Math.round(activeWs.critChance * 100);
    const healKill = (upg.vampiric || 0) * 2;
    const cell = (lbl, val) => `<div class="build-stat-cell"><span>${lbl}</span><strong>${val}</strong></div>`;
    dom.pauseStatsGrid.innerHTML = [
      cell('HP', `${Math.round(lp.hp)} / ${lp.maxHp}`),
      cell('MOVE SPD', `+${spdPct}%`),
      cell('DASH CD', `${(lp.dashMaxCd || 2.2).toFixed(2)}s`),
      cell('CRIT CHANCE', `${critPct}%`),
      cell('HEAL / KILL', `${healKill} HP`),
      cell('ARMOR', `-${Math.min(60, (upg.armor || 0) * 12)}%`),
      cell('DMG DEALT', `${Math.round(game.totalDamage || 0)}`),
    ].join('');

    // Upgrade list
    const entries = Object.entries(upg).filter(([, v]) => v > 0);
    const totalStacks = entries.reduce((acc, [, v]) => acc + v, 0);
    if (dom.pauseUpgCount) dom.pauseUpgCount.textContent = String(totalStacks);
    if (!entries.length) {
      dom.pauseUpgradesList.innerHTML = '<span class="build-empty">No upgrades yet — level up to build your loadout.</span>';
    } else {
      dom.pauseUpgradesList.innerHTML = entries.map(([id, v]) => {
        const u = UPGRADE_BY_ID[id];
        return `<span class="build-upg-pill">${u ? u.icon : '★'} ${escapeHtml(u ? u.name : id)} <span style="color:var(--cyan)">Lv.${v}</span></span>`;
      }).join('');
    }
  }

  function togglePause() {
    if (game.mode === 'solo') {
      if (game.phase === 'playing') {
        game.phase = 'paused';
        resetSticks();
        dom.pauseTitle.textContent = 'PAUSED';
        dom.pauseSub.textContent = 'Simulation paused. Ready when you are.';
        dom.pauseWave.textContent = game.wave;
        dom.pauseKills.textContent = game.totalKills;
        dom.pauseLevel.textContent = game.level;
        renderPauseBuildInspector();
        dom.pauseOverlay.classList.remove('hidden');
      } else if (game.phase === 'paused') {
        game.phase = 'playing';
        dom.pauseOverlay.classList.add('hidden');
      }
    } else {
      // In live co-op, modal opens menu without freezing teammates
      if (dom.pauseOverlay.classList.contains('hidden')) {
        dom.pauseTitle.textContent = 'SQUAD MENU';
        dom.pauseSub.textContent = 'Live co-op stays active while this menu is open.';
        dom.pauseWave.textContent = game.wave;
        dom.pauseKills.textContent = game.totalKills;
        dom.pauseLevel.textContent = game.level;
        renderPauseBuildInspector();
        dom.pauseOverlay.classList.remove('hidden');
      } else {
        dom.pauseOverlay.classList.add('hidden');
      }
    }
  }

  function syncMuteButtons() {
    const m = sfx.muted;
    dom.lobbyMuteBtn.classList.toggle('is-muted', m);
    dom.hudMuteBtn.classList.toggle('is-muted', m);
    dom.hudMuteBtn.textContent = m ? 'OFF' : 'ON';
    dom.hudMuteBtn.classList.toggle('active', !m);
  }

  function initColorPicker() {
    dom.colorPicker.innerHTML = '';
    PLAYER_COLORS.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-swatch' + (saveData.colorIdx === idx ? ' selected' : '');
      btn.style.background = c.hex;
      btn.style.color = c.hex;
      btn.title = c.name;
      btn.setAttribute('aria-label', `Color ${c.name}`);
      btn.addEventListener('click', () => {
        sfx.unlock(); sfx.play('click');
        saveData.colorIdx = idx;
        persistSave();
        document.querySelectorAll('.color-swatch').forEach((b, i) => b.classList.toggle('selected', i === idx));
      });
      dom.colorPicker.appendChild(btn);
    });
  }

  // Bind buttons
  dom.callsignInput.value = saveData.callsign || 'SURVIVOR';
  dom.callsignInput.addEventListener('input', () => {
    saveData.callsign = sanitizeName(dom.callsignInput.value);
    persistSave();
  });

  dom.joinCodeInput.addEventListener('input', () => {
    dom.joinCodeInput.value = sanitizeCode(dom.joinCodeInput.value);
  });

  dom.playSoloBtn.addEventListener('click', () => { sfx.unlock(); music.unlock(); sfx.play('click'); startSoloGame(); });
  dom.createRoomBtn.addEventListener('click', () => { sfx.unlock(); sfx.play('click'); hostCreateRoom(0); });
  dom.joinRoomBtn.addEventListener('click', () => { sfx.unlock(); sfx.play('click'); clientJoinRoom(dom.joinCodeInput.value); });
  dom.leaveRoomBtn.addEventListener('click', () => { sfx.play('click'); returnToMenuView(); });

  dom.copyCodeBtn.addEventListener('click', () => copyText(net.roomCode, `Room code ${net.roomCode} copied!`));
  dom.copyLinkBtn.addEventListener('click', () => copyText(getInviteUrl(net.roomCode), 'Invite link copied!'));
  dom.hudRoomBtn.addEventListener('click', () => copyText(getInviteUrl(net.roomCode), 'Invite link copied!'));

  dom.startMatchBtn.addEventListener('click', () => {
    if (!net.isHost) return;
    const hm = net.roster.find((r) => r.isHost);
    if (hm) hm.isSpectator = false;
    sfx.unlock(); music.unlock(); sfx.play('click');
    broadcast({ t: 'start', roster: net.roster, gameMode: game.gameMode, mapId: game.mapId });
    initMatchFromRoster(true);
  });

  if (dom.hostStartSpecBtn) dom.hostStartSpecBtn.addEventListener('click', () => {
    if (!net.isHost) return;
    const others = net.roster.filter((r) => !r.isHost && !r.isSpectator);
    if (!others.length) {
      showToast('Need at least 1 other player to spectate', 'warn');
      return;
    }
    const hm = net.roster.find((r) => r.isHost);
    if (hm) hm.isSpectator = true;
    sfx.unlock(); music.unlock(); sfx.play('click');
    broadcast({ t: 'start', roster: net.roster, gameMode: game.gameMode, mapId: game.mapId });
    initMatchFromRoster(true);
  });

  if (dom.joinSpectateBtn) dom.joinSpectateBtn.addEventListener('click', () => {
    sfx.unlock(); music.unlock(); sfx.play('click');
    clientJoinRoom(dom.joinCodeInput.value, true);
  });

  if (dom.lobbyModeSelect) dom.lobbyModeSelect.addEventListener('change', () => {
    game.gameMode = dom.lobbyModeSelect.value;
    if (dom.stageModeSelect) dom.stageModeSelect.value = game.gameMode;
  });
  if (dom.lobbyMapSelect) dom.lobbyMapSelect.addEventListener('change', () => {
    applyMapById(dom.lobbyMapSelect.value);
    if (dom.stageMapSelect) dom.stageMapSelect.value = game.mapId;
  });
  if (dom.stageModeSelect) dom.stageModeSelect.addEventListener('change', () => {
    if (!net.isHost) return;
    game.gameMode = dom.stageModeSelect.value;
    if (dom.lobbyModeSelect) dom.lobbyModeSelect.value = game.gameMode;
    broadcast({ t: 'roster', roster: net.roster, gameMode: game.gameMode, mapId: game.mapId });
  });
  if (dom.stageMapSelect) dom.stageMapSelect.addEventListener('change', () => {
    if (!net.isHost) return;
    applyMapById(dom.stageMapSelect.value);
    if (dom.lobbyMapSelect) dom.lobbyMapSelect.value = game.mapId;
    broadcast({ t: 'roster', roster: net.roster, gameMode: game.gameMode, mapId: game.mapId });
  });

  if (dom.specPrevBtn) dom.specPrevBtn.addEventListener('click', () => { sfx.play('click'); cycleSpectateTarget(-1); });
  if (dom.specNextBtn) dom.specNextBtn.addEventListener('click', () => { sfx.play('click'); cycleSpectateTarget(1); });
  if (dom.specFreeCamBtn) dom.specFreeCamBtn.addEventListener('click', () => {
    sfx.play('click');
    game.specFreeCam = !game.specFreeCam;
    if (game.specFreeCam) {
      game.specCamX = cam.x;
      game.specCamY = cam.y;
    }
    updateSpectatorUI();
  });
  if (dom.specDropInBtn) dom.specDropInBtn.addEventListener('click', () => {
    sfx.unlock(); sfx.play('revive');
    if (game.mode === 'client') {
      if (net.hostConn && net.hostConn.open) net.hostConn.send({ t: 'spec_drop_in' });
    } else {
      hostDropInSpectator(game.localId);
    }
  });

  dom.lobbyMuteBtn.addEventListener('click', () => { sfx.unlock(); sfx.setMuted(!sfx.muted); syncMuteButtons(); });
  dom.hudMuteBtn.addEventListener('click', () => { sfx.unlock(); sfx.setMuted(!sfx.muted); syncMuteButtons(); });

  const canFullscreen = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled);
  if (dom.hudFullscreenBtn && canFullscreen) {
    if (dom.settingsFullscreenRow) dom.settingsFullscreenRow.classList.remove('hidden');
    dom.hudFullscreenBtn.classList.remove('hidden');
    const syncFsBtn = () => {
      dom.hudFullscreenBtn.classList.toggle('active', !!document.fullscreenElement);
    };
    dom.hudFullscreenBtn.addEventListener('click', () => {
      sfx.unlock(); sfx.play('click');
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    });
    document.addEventListener('fullscreenchange', syncFsBtn);
    syncFsBtn();
  }

  const syncAimBtn = () => {
    dom.hudAimToggleBtn.classList.toggle('active', game.smartAimEnabled);
    dom.hudAimToggleBtn.textContent = game.smartAimEnabled ? 'ON' : 'OFF';
  };
  syncAimBtn();
  const syncMusicUI = () => {
    if (dom.musicMuteBtn) {
      dom.musicMuteBtn.textContent = music.muted ? 'OFF' : 'ON';
      dom.musicMuteBtn.classList.toggle('active', !music.muted);
    }
    if (dom.musicVolSlider) {
      dom.musicVolSlider.value = String(Math.round(music.vol * 100));
    }
  };
  syncMusicUI();
  if (dom.musicMuteBtn) dom.musicMuteBtn.addEventListener('click', () => {
    sfx.unlock(); music.unlock(); sfx.play('click');
    music.setMuted(!music.muted);
    syncMusicUI();
  });
  if (dom.musicVolSlider) dom.musicVolSlider.addEventListener('input', () => {
    sfx.unlock(); music.unlock();
    music.setVolume(parseInt(dom.musicVolSlider.value, 10) / 100);
    if (music.muted && music.vol > 0) music.setMuted(false);
    syncMusicUI();
  });
  dom.hudAimToggleBtn.addEventListener('click', () => {
    sfx.unlock(); sfx.play('click');
    game.smartAimEnabled = !game.smartAimEnabled;
    saveData.smartAim = game.smartAimEnabled;
    persistSave();
    syncAimBtn();
    showToast(game.smartAimEnabled ? 'Smart-Aim Assist ON' : 'Smart-Aim OFF (Raw Aim)', game.smartAimEnabled ? 'ok' : 'warn');
  });

  function syncStickModeButtons() {
    const isTwoZone = saveData.stickMode === 'twozone';
    const label = isTwoZone ? '2-ZONE' : 'AUTO';
    if (dom.hudStickModeBtn) {
      dom.hudStickModeBtn.textContent = label;
      dom.hudStickModeBtn.classList.toggle('active', isTwoZone);
    }

  }

  function toggleStickMode() {
    sfx.unlock(); sfx.play('click');
    saveData.stickMode = saveData.stickMode === 'twozone' ? 'auto' : 'twozone';
    input.rightStick.armed = false;
    persistSave();
    syncStickModeButtons();
    showToast(
      saveData.stickMode === 'twozone'
        ? 'Right Stick: 2-ZONE (push outer ring to fire)'
        : 'Right Stick: AUTO (aim anywhere to fire)',
      saveData.stickMode === 'twozone' ? 'ok' : 'warn'
    );
  }

  if (dom.hudStickModeBtn) dom.hudStickModeBtn.addEventListener('click', toggleStickMode);

  dom.hudPauseBtn.addEventListener('click', () => { sfx.play('click'); togglePause(); });
  dom.resumeBtn.addEventListener('click', () => { sfx.play('click'); dom.pauseOverlay.classList.add('hidden'); if (game.phase === 'paused') game.phase = 'playing'; });
  dom.quitToLobbyBtn.addEventListener('click', () => { sfx.play('click'); returnToMenuView(); });

  dom.crateEquipBtn.addEventListener('click', equipCrateOffer);
  if (dom.hudSlot0Btn) {
    dom.hudSlot0Btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (game.phase === 'playing') requestSwapWeapon(0);
    });
  }
  if (dom.hudSlot1Btn) {
    dom.hudSlot1Btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (game.phase === 'playing') requestSwapWeapon(1);
    });
  }
  if (dom.hudDropWeaponBtn) {
    dom.hudDropWeaponBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (game.phase === 'playing') requestDropWeapon();
    });
  }
  if (dom.touchEquipBtn) {
    dom.touchEquipBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sfx.unlock();
      equipCrateOffer();
    });
  }
  dom.crateSkipBtn.addEventListener('click', () => {
    if (game.activeCrateOffer) game.crateDismissedId = game.activeCrateOffer.id;
    hideCrateOffer();
  });

  dom.playAgainBtn.addEventListener('click', () => {
    sfx.unlock(); sfx.play('click');
    if (game.mode === 'host') {
      broadcast({ t: 'restart' });
      initMatchFromRoster(true);
    } else {
      startSoloGame();
    }
  });
  dom.goLobbyBtn.addEventListener('click', () => { sfx.play('click'); returnToMenuView(); });
  dom.disconnectSoloBtn.addEventListener('click', () => { sfx.unlock(); sfx.play('click'); startSoloGame(); });
  dom.disconnectLobbyBtn.addEventListener('click', () => { sfx.play('click'); returnToMenuView(); });

  // ==================== 23. BOOT ====================
  buildAsphaltPattern();
  initColorPicker();
  syncMuteButtons();
  syncStickModeButtons();
  if (dom.versionBadge) dom.versionBadge.textContent = GAME_VERSION;
  if (dom.settingsVersionTap) dom.settingsVersionTap.textContent = GAME_VERSION;

  // Settings modal open/close (auto-pauses in solo gameplay)
  let settingsPausedSolo = false;
  const openSettings = () => {
    sfx.unlock(); sfx.play('click');
    if (game.mode === 'solo' && game.phase === 'playing') {
      game.phase = 'paused';
      settingsPausedSolo = true;
      resetSticks();
    } else {
      settingsPausedSolo = false;
    }
    dom.settingsOverlay.classList.remove('hidden');
  };
  const closeSettings = () => {
    sfx.play('click');
    dom.settingsOverlay.classList.add('hidden');
    if (settingsPausedSolo && game.mode === 'solo' && game.phase === 'paused' && dom.pauseOverlay.classList.contains('hidden')) {
      game.phase = 'playing';
      settingsPausedSolo = false;
    }
  };
  if (dom.lobbySettingsBtn) dom.lobbySettingsBtn.addEventListener('click', openSettings);
  if (dom.hudSettingsBtn) dom.hudSettingsBtn.addEventListener('click', openSettings);
  if (dom.pauseSettingsBtn) dom.pauseSettingsBtn.addEventListener('click', openSettings);
  if (dom.closeSettingsBtn) dom.closeSettingsBtn.addEventListener('click', closeSettings);

  // Populate dev weapon dropdown with all 9 weapons
  if (dom.devWeaponSelect) {
    dom.devWeaponSelect.innerHTML = WEAPONS.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
  }

  // 5-tap version badge unlock for Dev Cheat Menu
  let devTaps = 0;
  let devTapTimer = null;
  if (dom.settingsVersionTap) {
    dom.settingsVersionTap.addEventListener('click', () => {
      if (game.devUnlocked) return;
      devTaps += 1;
      clearTimeout(devTapTimer);
      devTapTimer = setTimeout(() => { devTaps = 0; }, 1800);
      if (devTaps >= 5) {
        game.devUnlocked = true;
        if (dom.devCheatSection) dom.devCheatSection.classList.remove('hidden');
        sfx.play('levelup');
        showToast('DEV TOOLS UNLOCKED', 'ok');
      } else if (devTaps >= 3) {
        showToast(`${5 - devTaps} more taps for Dev Tools...`, 'warn');
      }
    });
  }

  const canUseDev = () => {
    if (!game.devUnlocked) return false;
    if (game.mode === 'client') {
      showToast('Dev Tools require Solo or Host mode', 'warn');
      return false;
    }
    return true;
  };

  if (dom.devSpawnCrateBtn) dom.devSpawnCrateBtn.addEventListener('click', () => {
    if (!canUseDev()) return;
    const lp = getDevTargetPlayer();
    if (!lp) { showToast('No active player to target', 'warn'); return; }
    const wid = dom.devWeaponSelect.value || 'railgun';
    const rIdx = parseInt(dom.devRaritySelect.value, 10) || 0;
    game.crates.push({
      id: nextEntId++,
      x: clamp(lp.x + Math.cos(lp.aimAngle) * 62, 64, WORLD_W - 64),
      y: clamp(lp.y + Math.sin(lp.aimAngle) * 62, 64, WORLD_H - 64),
      weaponId: wid,
      rarityIdx: clamp(rIdx, 0, RARITIES.length - 1),
      bob: Math.random() * Math.PI * 2,
      ttl: 90,
    });
    sfx.play('revive');
    showToast(`Spawned ${RARITIES[rIdx].label} ${WEAPON_BY_ID[wid].name}`, 'ok');
  });

  if (dom.devLevelUpBtn) dom.devLevelUpBtn.addEventListener('click', () => {
    if (!canUseDev()) return;
    if (!getLocalPlayer()) { showToast('Start a match first', 'warn'); return; }
    closeSettings();
    triggerSquadLevelUp();
  });

  if (dom.devNextWaveBtn) dom.devNextWaveBtn.addEventListener('click', () => {
    if (!canUseDev()) return;
    if (!getLocalPlayer()) { showToast('Start a match first', 'warn'); return; }
    game.zombies = [];
    game.waveToSpawn = 0;
    startWave(game.wave + 1);
    showToast(`Skipped to Wave ${game.wave}`, 'ok');
  });

  if (dom.devSpawnBossBtn) dom.devSpawnBossBtn.addEventListener('click', () => {
    if (!canUseDev()) return;
    const lp = getDevTargetPlayer();
    if (!lp) { showToast('No active player to target', 'warn'); return; }
    const bType = ZOMBIE_TYPES[4];
    const bx = clamp(lp.x + 260, 100, WORLD_W - 100);
    const by = clamp(lp.y, 100, WORLD_H - 100);
    game.zombies.push({
      id: nextEntId++, typeIdx: 4, x: bx, y: by, vx: 0, vy: 0,
      hp: bType.hp + game.wave * 95, maxHp: bType.hp + game.wave * 95,
      speed: bType.speed, radius: bType.radius, dmg: bType.dmg + game.wave * 2,
      xp: bType.xp, kbRes: bType.kbRes, atkCd: 0, spitCd: 0, slamCd: 2.5,
      flash: 0, ang: 0, stateFlag: 0,
    });
    sfx.play('wave');
    showToast('Alpha Brute spawned!', 'warn');
  });

  if (dom.devFullHealBtn) dom.devFullHealBtn.addEventListener('click', () => {
    if (!canUseDev()) return;
    if (isLocalSpectating()) {
      const t = getDevTargetPlayer();
      if (!t) { showToast('No active player to heal', 'warn'); return; }
      t.hp = t.maxHp;
      if (t.state === 'downed') t.state = 'alive';
      sfx.play('revive');
      showToast(`Healed ${t.name}`, 'ok');
      return;
    }
    for (const p of game.players) {
      if (p.isSpectator) continue;
      p.hp = p.maxHp;
      if (p.state === 'downed') p.state = 'alive';
    }
    sfx.play('revive');
    showToast('Squad fully healed!', 'ok');
  });

  if (dom.devGodModeBtn) dom.devGodModeBtn.addEventListener('click', () => {
    if (!canUseDev()) return;
    game.godMode = !game.godMode;
    dom.devGodModeBtn.textContent = game.godMode ? 'GOD: ON' : 'GOD: OFF';
    dom.devGodModeBtn.classList.toggle('active', game.godMode);
    showToast(game.godMode ? 'God Mode ON' : 'God Mode OFF', game.godMode ? 'ok' : 'warn');
  });

  if (dom.devClearZombiesBtn) dom.devClearZombiesBtn.addEventListener('click', () => {
    if (!canUseDev()) return;
    game.zombies = [];
    sfx.play('shock');
    showToast('Arena cleared!', 'ok');
  });
  updateBestDisplay();
  resizeCanvas();

  // Check ?room=CODE invite URL parameter!
  const urlParams = new URLSearchParams(window.location.search);
  const inviteCode = sanitizeCode(urlParams.get('room'));
  if (inviteCode.length === 5) {
    dom.joinCodeInput.value = inviteCode;
    dom.joinRoomBtn.classList.add('btn-lg');
    showToast(`Invite loaded: room ${inviteCode} — tap JOIN SQUAD`);
  }

  requestAnimationFrame(mainLoop);
})();
