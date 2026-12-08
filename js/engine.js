'use strict';
/* ===================== «Сердце Зари» — движок RPG ===================== */

const ENEMY_DEFS = {
  slime:    {name: 'Слизень',        sprite: 'slime',    hp: 22,  atk: 7,  def: 4,  xp: 12,  gold: 6},
  wolf:     {name: 'Волк',           sprite: 'wolf',     hp: 30,  atk: 10, def: 3,  xp: 16,  gold: 8},
  skeleton: {name: 'Скелет',         sprite: 'skeleton', hp: 44,  atk: 13, def: 7,  xp: 26,  gold: 14},
  cultist:  {name: 'Культист',       sprite: 'cultist',  hp: 58,  atk: 15, def: 9,  xp: 36,  gold: 22},
  shadow:   {name: "Тень Ксар'гула", sprite: 'shadow',   hp: 190, atk: 17, def: 10, xp: 240, gold: 200, boss: true}
};

const SKILLS = {
  strike:    {name: 'Удар',         mp: 0, kind: 'phys',  power: 1.0},
  fireball:  {name: 'Огненный шар', mp: 4, kind: 'magic', power: 2.4},
  lightning: {name: 'Молния',       mp: 8, kind: 'magic', power: 3.4},
  heal:      {name: 'Лечение',      mp: 5, kind: 'heal'},
  defend:    {name: 'Защита',       mp: 0, kind: 'defend'}
};

const ITEMS = {
  potion: {name: 'Зелье лечения', kind: 'hp', amount: 35, price: 15},
  ether:  {name: 'Эликсир маны',  kind: 'mp', amount: 20, price: 25}
};

const WHO_NAMES = {
  narr: 'Рассказчик', hero: 'Эйрен', liara: 'Лиара',
  king: 'Король Аларик', merchant: 'Марко', shadow: "Ксар'гул"
};
const WHO_SPRITES = {hero: 'hero', liara: 'liara', king: 'king', merchant: 'merchant', shadow: 'shadow', narr: 'heart'};

/* ---------- состояние ---------- */
let STORY = null;
let S = null;
let mode = 'title';           // title | map | scene | battle | gameover | victory
let battle = null;
let sceneState = null;
let animT = 0;

const $ = (id) => document.getElementById(id);

function makeHero() {
  return {id: 'hero', name: 'Эйрен', sprite: 'hero', level: 1, xp: 0,
    hp: 64, maxHp: 64, mp: 22, maxMp: 22, atk: 13, def: 8, mag: 9,
    skills: ['strike', 'fireball', 'heal', 'defend'], guard: false};
}
function makeLiara() {
  return {id: 'liara', name: 'Лиара', sprite: 'liara', level: 1, xp: 0,
    hp: 46, maxHp: 46, mp: 42, maxMp: 42, atk: 7, def: 6, mag: 17,
    skills: ['strike', 'fireball', 'lightning', 'heal', 'defend'], guard: false};
}

/* ---------- формулы ---------- */
const xpNeeded = (level) => 40 + (level - 1) * 35;
function damage(atk, def, power = 1) {
  return Math.max(2, Math.round((atk * 2 * power - def) * (0.85 + Math.random() * 0.3)));
}
function magicDamage(mag, power) {
  return Math.max(3, Math.round((mag * power + 6) * (0.9 + Math.random() * 0.25)));
}
const healAmount = (mag) => Math.round(mag * 1.8 + 12);

/* ---------- сюжет и сохранения ---------- */
async function loadStory() {
  const resp = await fetch('js/story.json');
  STORY = await resp.json();
  const over = localStorage.getItem('dawnstory_override');
  if (over) Object.assign(STORY.scenes, JSON.parse(over).scenes || {});
}

function saveGame() {
  if (!S) return;
  localStorage.setItem('dawnstory_save', JSON.stringify(S));
}
function hasSave() { return !!localStorage.getItem('dawnstory_save'); }
function loadGame() {
  S = JSON.parse(localStorage.getItem('dawnstory_save'));
  showMap();
}
function newGame() {
  S = {
    party: [makeHero()], items: {potion: 2, ether: 1}, gold: 30,
    flags: {}, sceneId: STORY.start, steps: 0
  };
  playScene(STORY.start);
}

/* ---------- условия и эффекты ---------- */
function checkWhen(w) {
  if (!w) return true;
  if (w.gold_min && S.gold < w.gold_min) return false;
  if (w.item_min) {
    for (const [k, n] of Object.entries(w.item_min)) if ((S.items[k] || 0) < n) return false;
  }
  if (w.flag && !S.flags[w.flag]) return false;
  return true;
}
function checkFlags(obj) {
  if (!obj) return false;
  return Object.entries(obj).every(([k, v]) => S.flags[k] === v);
}
function applyEffects(src) {
  if (!src) return;
  if (src.set) Object.assign(S.flags, src.set);
  if (src.give) {
    for (const [k, v] of Object.entries(src.give)) {
      if (k === 'gold') S.gold = Math.max(0, S.gold + v);
      else S.items[k] = Math.max(0, (S.items[k] || 0) + v);
    }
  }
  if (src.heal) for (const p of S.party) { p.hp = p.maxHp; p.mp = p.maxMp; }
  if (src.join && !S.party.some((p) => p.id === src.join) && src.join === 'liara') S.party.push(makeLiara());
}
function unlockedLocations() {
  return STORY.map.filter((loc) => loc.unlock || checkFlags(loc.unlock_when));
}

/* ---------- сцены ---------- */
function playScene(id) {
  if (id === 'map') return showMap();
  if (id === 'credits') return showVictory();
  const sc = STORY.scenes[id];
  if (!sc) { console.error('Неизвестная сцена:', id); return showMap(); }
  S.sceneId = id;
  S.steps++;
  mode = 'scene';
  battle = null;
  applyEffects(sc);
  sceneState = {sc, idx: 0};
  $('dialogue').classList.remove('hidden');
  $('battle-ui').classList.add('hidden');
  $('map-panel').classList.add('hidden');
  $('title-menu').classList.add('hidden');
  showLine();
  saveGame();
}

function showLine() {
  const {sc, idx} = sceneState;
  const lines = sc.lines || [];
  if (idx >= lines.length) return finishScene();
  const line = lines[idx];
  $('dlg-name').textContent = WHO_NAMES[line.who] || line.who;
  $('dlg-text').textContent = line.text;
  const pc = $('dlg-portrait').getContext('2d');
  const sprite = WHO_SPRITES[line.who];
  if (sprite) Sprites.portrait(pc, sprite, 64);
  else pc.clearRect(0, 0, 64, 64);
  $('dlg-choices').innerHTML = '';
  $('dlg-next').classList.remove('hidden');
}

function advanceScene() {
  if (mode !== 'scene' || !sceneState) return;
  if ($('dlg-choices').children.length) return;
  sceneState.idx++;
  showLine();
}

function finishScene() {
  const sc = sceneState.sc;
  if (sc.battle) return startBattle(sc.battle);
  if (sc.gameover) return showGameOver();
  if (sc.choices) return showChoices(sc.choices);
  if (sc.goto) return playScene(sc.goto);
  showMap();
}

function showChoices(choices) {
  $('dlg-next').classList.add('hidden');
  const box = $('dlg-choices');
  box.innerHTML = '';
  for (const ch of choices) {
    if (!checkWhen(ch.when)) continue;
    const b = document.createElement('button');
    b.textContent = ch.text;
    b.onclick = () => {
      applyEffects(ch);
      playScene(ch.goto || 'map');
    };
    box.appendChild(b);
  }
  if (!box.children.length) playScene('map');
}

function showMap() {
  mode = 'map';
  battle = null;
  sceneState = null;
  $('dialogue').classList.add('hidden');
  $('battle-ui').classList.add('hidden');
  $('title-menu').classList.add('hidden');
  $('map-panel').classList.remove('hidden');
  const list = $('loc-list');
  list.innerHTML = '';
  for (const loc of unlockedLocations()) {
    const b = document.createElement('button');
    b.textContent = loc.name;
    b.onclick = () => playScene(loc.scene);
    list.appendChild(b);
  }
  const menu = document.createElement('button');
  menu.textContent = '☰ В главное меню';
  menu.onclick = showTitle;
  list.appendChild(menu);
  saveGame();
}

function showTitle() {
  mode = 'title';
  $('dialogue').classList.add('hidden');
  $('battle-ui').classList.add('hidden');
  $('map-panel').classList.add('hidden');
  $('title-menu').classList.remove('hidden');
  $('btn-continue').disabled = !hasSave();
}

function showGameOver() {
  mode = 'gameover';
  $('dialogue').classList.add('hidden');
  $('battle-ui').classList.add('hidden');
  $('map-panel').classList.add('hidden');
  $('title-menu').classList.remove('hidden');
  $('btn-continue').disabled = !hasSave();
}

function showVictory() {
  mode = 'victory';
  $('dialogue').classList.add('hidden');
  $('battle-ui').classList.add('hidden');
  $('map-panel').classList.add('hidden');
  $('title-menu').classList.remove('hidden');
  $('btn-continue').disabled = !hasSave();
}

/* ---------- битва ---------- */
function makeEnemy(key, mul, index) {
  const d = ENEMY_DEFS[key];
  const suffix = String.fromCharCode(65 + index);
  return {
    id: key, name: `${d.name} ${suffix}`, sprite: d.sprite, boss: !!d.boss,
    hp: Math.round(d.hp * mul), maxHp: Math.round(d.hp * mul),
    atk: Math.round(d.atk * mul), def: Math.round(d.def * mul),
    xp: Math.round(d.xp * mul), gold: Math.round(d.gold * mul), guard: false
  };
}
const aliveParty = () => S.party.filter((p) => p.hp > 0);
const aliveEnemies = () => battle.enemies.filter((e) => e.hp > 0);

function log(msg) {
  const box = $('battle-log');
  const div = document.createElement('div');
  div.textContent = msg;
  box.appendChild(div);
  while (box.children.length > 5) box.removeChild(box.firstChild);
  box.scrollTop = box.scrollHeight;
}

function startBattle(spec) {
  const mul = spec.hpMul || 1;
  const counts = {};
  battle = {
    enemies: spec.enemies.map((k) => makeEnemy(k, mul, counts[k] = (counts[k] || 0), counts[k]++)),
    onWin: spec.onWin, onLose: spec.onLose || 'gameover',
    bg: (STORY.scenes[S.sceneId] && STORY.scenes[S.sceneId].bg) || 'forest',
    turn: 1, queue: [], finished: false
  };
  mode = 'battle';
  $('dialogue').classList.add('hidden');
  $('map-panel').classList.add('hidden');
  $('title-menu').classList.add('hidden');
  $('battle-ui').classList.remove('hidden');
  $('battle-log').innerHTML = '';
  log(`Появляются враги: ${battle.enemies.map((e) => e.name).join(', ')}!`);
  if (!S.flags.tips) {
    S.flags.tips = true;
    log('Совет: выберите действие, затем кликните цель. Магия сильнее удара, но тратит MP.');
    log('Лечение восстанавливает HP. Защита — половина урона до конца раунда. HP/MP отряда — внизу экрана.');
  }
  battle.queue = aliveParty().map((p) => ({actor: p, action: null}));
  promptCommands();
  saveGame();
}

function promptCommands() {
  const next = battle.queue.find((q) => !q.action && q.actor.hp > 0);
  if (!next) return resolveRound();
  const actor = next.actor;
  $('actor-label').textContent = `Ход: ${actor.name} (HP ${actor.hp}/${actor.maxHp} · MP ${actor.mp})`;
  const box = $('cmd-buttons');
  box.innerHTML = '';
  $('target-buttons').innerHTML = '';
  for (const skId of actor.skills) {
    const sk = SKILLS[skId];
    const b = document.createElement('button');
    b.textContent = sk.mp ? `${sk.name} (${sk.mp} MP)` : sk.name;
    b.disabled = actor.mp < sk.mp;
    b.onclick = () => pickSkill(actor, skId);
    box.appendChild(b);
  }
  for (const itemId of Object.keys(S.items)) {
    if ((S.items[itemId] || 0) <= 0) continue;
    const b = document.createElement('button');
    b.textContent = `${ITEMS[itemId].name} ×${S.items[itemId]}`;
    b.onclick = () => pickItem(actor, itemId);
    box.appendChild(b);
  }
}

function showTargets(targets, cb) {
  const box = $('target-buttons');
  box.innerHTML = '';
  for (const t of targets) {
    const b = document.createElement('button');
    b.textContent = `${t.name} (${t.hp}/${t.maxHp})`;
    b.onclick = () => cb(t);
    box.appendChild(b);
  }
}

function pickSkill(actor, skId) {
  const sk = SKILLS[skId];
  if (sk.kind === 'defend') return setAction(actor, {skill: skId}, null);
  const targets = sk.kind === 'heal' ? aliveParty() : aliveEnemies();
  showTargets(targets, (t) => setAction(actor, {skill: skId}, t));
}
function pickItem(actor, itemId) {
  showTargets(aliveParty(), (t) => setAction(actor, {item: itemId}, t));
}
function setAction(actor, action, target) {
  const q = battle.queue.find((x) => x.actor === actor);
  q.action = {...action, target};
  promptCommands();
}

function performAction(cmd) {
  const a = cmd.actor;
  if (a.hp <= 0) return;
  if (cmd.item) {
    const it = ITEMS[cmd.item];
    const t = cmd.target && cmd.target.hp > 0 ? cmd.target : a;
    const amount = it.amount;
    if (it.kind === 'hp') t.hp = Math.min(t.maxHp, t.hp + amount);
    else t.mp = Math.min(t.maxMp, t.mp + amount);
    S.items[cmd.item]--;
    log(`${a.name} использует «${it.name}» — ${t.name} восстанавливает ${amount} ${it.kind === 'hp' ? 'HP' : 'MP'}.`);
    return;
  }
  const sk = SKILLS[cmd.skill];
  a.mp = Math.max(0, a.mp - sk.mp);
  if (sk.kind === 'defend') {
    a.guard = true;
    log(`${a.name} принимает защитную стойку.`);
    return;
  }
  if (sk.kind === 'heal') {
    const t = cmd.target && cmd.target.hp > 0 ? cmd.target : a;
    const amount = healAmount(a.mag);
    t.hp = Math.min(t.maxHp, t.hp + amount);
    log(`${a.name} использует «${sk.name}» — ${t.name} получает ${amount} HP.`);
    return;
  }
  let t = cmd.target && cmd.target.hp > 0 ? cmd.target : aliveEnemies()[0];
  if (!t) return;
  const dmg = sk.kind === 'phys' ? damage(a.atk, t.def, sk.power) : magicDamage(a.mag, sk.power);
  t.hp = Math.max(0, t.hp - dmg);
  log(`${a.name}: «${sk.name}» — ${t.name} получает ${dmg} урона${t.hp <= 0 ? ' и падает!' : '.'}`);
}

function enemyTurn(e) {
  const party = aliveParty();
  if (!party.length) return;
  if (e.boss && battle.turn % 3 === 0) {
    for (const p of party) {
      let dmg = damage(e.atk, p.def, 0.8);
      if (p.guard) dmg = Math.round(dmg / 2);
      p.hp = Math.max(0, p.hp - dmg);
    }
    log(`${e.name} обрушивает «Теневую волну» на всю группу!`);
    return;
  }
  const target = party[Math.floor(Math.random() * party.length)];
  const rage = Math.random() < 0.18;
  let dmg = damage(e.atk, target.def, rage ? 1.5 : 1);
  if (target.guard) dmg = Math.round(dmg / 2);
  target.hp = Math.max(0, target.hp - dmg);
  log(`${e.name} ${rage ? 'яростно бьёт' : 'атакует'} ${target.name} — ${dmg} урона${target.hp <= 0 ? `, ${target.name} повержен!` : '.'}`);
}

function resolveRound() {
  for (const q of battle.queue) {
    if (q.actor.hp <= 0) continue;
    performAction({...q.action, actor: q.actor});
    if (!aliveEnemies().length) return battleWin();
    if (!aliveParty().length) return battleLose();
  }
  for (const e of battle.enemies) {
    if (e.hp <= 0) continue;
    enemyTurn(e);
    if (!aliveParty().length) return battleLose();
  }
  for (const p of S.party) p.guard = false;
  battle.turn++;
  battle.queue = aliveParty().map((p) => ({actor: p, action: null}));
  promptCommands();
}

function battleWin() {
  battle.finished = true;
  const xp = battle.enemies.reduce((s, e) => s + e.xp, 0);
  const gold = battle.enemies.reduce((s, e) => s + e.gold, 0);
  S.gold += gold;
  log(`ПОБЕДА! Получено ${xp} опыта и ${gold} золота.`);
  for (const p of S.party) grantXp(p, xp);
  $('actor-label').textContent = 'ПОБЕДА!';
  const box = $('cmd-buttons');
  box.innerHTML = '';
  $('target-buttons').innerHTML = '';
  const b = document.createElement('button');
  b.textContent = 'Продолжить ▸';
  b.onclick = () => playScene(battle.onWin);
  box.appendChild(b);
  saveGame();
}

function grantXp(p, xp) {
  p.xp += xp;
  while (p.xp >= xpNeeded(p.level)) {
    p.xp -= xpNeeded(p.level);
    p.level++;
    p.maxHp += 10; p.hp = p.maxHp;
    p.maxMp += 6; p.mp = p.maxMp;
    p.atk += 2; p.def += 2; p.mag += p.id === 'liara' ? 3 : 2;
    log(`${p.name} достигает уровня ${p.level}!`);
  }
}

function battleLose() {
  battle.finished = true;
  log('Группа повержена...');
  playScene(battle.onLose);
}

/* ---------- отрисовка ---------- */
function drawScene(ctx) {
  const sc = sceneState ? sceneState.sc : {bg: 'castle'};
  Bg.draw(ctx, sc.bg || 'castle', 320, 200, animT >> 4);
  Sprites.draw(ctx, 'hero', 30, 122, 3);
  const line = sceneState && (sc.lines || [])[sceneState.idx];
  const sprite = line && WHO_SPRITES[line.who];
  if (sprite && sprite !== 'hero' && sprite !== 'heart') Sprites.draw(ctx, sprite, 238, 122, 3);
  if (line && line.who === 'narr') Sprites.draw(ctx, 'heart', 250, 20, 2);
}

function drawBattle(ctx) {
  Bg.draw(ctx, battle.bg, 320, 200, animT >> 4);
  ctx.fillStyle = '#0c081888';   // затемнение фона — спрайты читаются ярче
  ctx.fillRect(0, 0, 320, 200);
  battle.enemies.forEach((e, i) => {
    const x = 10 + i * 66;
    if (e.hp > 0) {
      ctx.fillStyle = '#00000055';
      ctx.fillRect(x, 84, 48, 6);
      Sprites.draw(ctx, e.sprite, x, 34, 3);
      ctx.fillStyle = '#101018';
      ctx.fillRect(x, 92, 48, 8);
      ctx.fillStyle = e.hp / e.maxHp > 0.5 ? '#5cc85c' : (e.hp / e.maxHp > 0.25 ? '#e8c840' : '#e8543f');
      ctx.fillRect(x + 1, 93, Math.round(46 * e.hp / e.maxHp), 6);
    }
  });
  S.party.forEach((p, i) => {
    if (p.hp > 0) {
      const px = 212 + i * 52, py = 62 + i * 58;
      ctx.fillStyle = '#00000055';
      ctx.fillRect(px, py + 42, 48, 6);
      Sprites.draw(ctx, p.sprite, px, py, 3);
    }
  });
}

function objectiveText() {
  if (!S) return 'новая игра';
  if (!S.flags.quest) return 'принять поручение короля (Замок Аргенхольм)';
  if (!S.flags.cave_open) return 'разведать Тёмный лес и Деревню Ветров';
  if (!S.flags.sanctum_open) return 'пройти Пещеры Пепла';
  return 'сразиться с Тенью в Святилище';
}

function overlayText(ctx, text, yReal, size = 18, color = '#ffe14d') {
  ctx.font = `bold ${size}px "Trebuchet MS", Tahoma, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, 320, yReal);
}

function drawMapMarkers(ctx) {
  const icons = {castle: '\u{1F3F0}', forest: '\u{1F332}', town: '\u{1F3D8}', cave: '\u{26F0}', sanctum: '\u{1F52E}'};
  for (const loc of unlockedLocations()) {
    const rx = loc.x * 2, ry = loc.y * 2;
    ctx.textAlign = 'center';
    if (S && loc.id === S.sceneId) {
      ctx.fillStyle = '#ffe14d88';
      ctx.beginPath();
      ctx.arc(rx, ry - 4, 22 + (animT % 20) / 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = '22px sans-serif';
    ctx.fillText(icons[loc.id] || '\u2B50', rx, ry + 8);
    ctx.font = 'bold 13px Tahoma, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#16240e';
    ctx.strokeText(loc.name, rx, ry + 32);
    ctx.fillStyle = '#f8f4e8';
    ctx.fillText(loc.name, rx, ry + 32);
  }
}

function render() {
  animT++;
  const ctx = $('screen').getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.scale(2, 2);   // мир рисуется в «виртуальных» пикселях 320x200
  if (mode === 'title') {
    Bg.draw(ctx, 'castle', 320, 200, animT >> 4);
    Sprites.draw(ctx, 'heart', 136, 72, 3);
  } else if (mode === 'map') {
    Bg.drawMap(ctx, null, null, animT >> 5);
  } else if (mode === 'scene') {
    drawScene(ctx);
  } else if (mode === 'battle') {
    drawBattle(ctx);
  } else if (mode === 'gameover') {
    Bg.draw(ctx, 'sanctum', 320, 200, animT >> 4);
    ctx.fillStyle = '#00000088';
    ctx.fillRect(0, 0, 320, 200);
  } else if (mode === 'victory') {
    Bg.draw(ctx, 'castle', 320, 200, animT >> 4);
    Sprites.draw(ctx, 'heart', 132, 34, 3);
  }
  ctx.restore();

  /* текст поверх графики в полном разрешении — чёткий, без мыла */
  if (mode === 'title') {
    overlayText(ctx, '\u0421\u0415\u0420\u0414\u0426\u0415 \u0417\u0410\u0420\u0418', 82, 42);
    overlayText(ctx, '\u0444\u044D\u043D\u0442\u0435\u0437\u0438\u0439\u043D\u0430\u044F RPG \u00B7 \u0434\u0435\u043C\u043E 1998', 116, 16, '#c8c8e8');
    overlayText(ctx, '\u0441\u044E\u0436\u0435\u0442 \u043C\u043E\u0436\u043D\u043E \u043F\u0440\u0430\u0432\u0438\u0442\u044C \u043F\u0440\u044F\u043C\u043E \u0432 \u0438\u0433\u0440\u0435', 262, 15, '#8cc8ff');
    overlayText(ctx, '\u043A\u043D\u043E\u043F\u043A\u0430 \u00AB? \u041F\u043E\u043C\u043E\u0449\u044C\u00BB \u2014 \u043A\u0430\u043A \u0438\u0433\u0440\u0430\u0442\u044C', 288, 14, '#8c84b0');
  } else if (mode === 'map') {
    overlayText(ctx, '\u041A\u0410\u0420\u0422\u0410 \u0410\u0420\u0413\u0415\u041D\u0425\u041E\u041B\u042C\u041C\u0410', 36, 24);
    overlayText(ctx, '\u0426\u0435\u043B\u044C: ' + objectiveText(), 62, 15, '#f8f4e8');
    drawMapMarkers(ctx);
  } else if (mode === 'battle') {
    overlayText(ctx, `\u0420\u0410\u0423\u041D\u0414 ${battle ? battle.turn : 1}`, 30, 16);
  } else if (mode === 'gameover') {
    overlayText(ctx, '\u0422\u042C\u041C\u0410 \u041F\u041E\u0411\u0415\u0414\u0418\u041B\u0410', 180, 40, '#e8543f');
    overlayText(ctx, '\u043D\u043E \u0443 \u0432\u0430\u0441 \u0435\u0441\u0442\u044C \u0435\u0449\u0451 \u043E\u0434\u043D\u0430 \u043F\u043E\u043F\u044B\u0442\u043A\u0430', 224, 17, '#e8e8f8');
  } else if (mode === 'victory') {
    overlayText(ctx, '\u0420\u0410\u0421\u0421\u0412\u0415\u0422 \u0412\u0415\u0420\u041D\u0423\u041B\u0421\u042F', 188, 34, '#ffe14d');
    if (S) overlayText(ctx, `\u0443\u0440\u043E\u0432\u0435\u043D\u044C ${S.party[0].level} \u00B7 \u0437\u043E\u043B\u043E\u0442\u043E ${S.gold} \u00B7 \u0448\u0430\u0433\u043E\u0432 ${S.steps}`, 226, 15, '#e8e8f8');
  }
  updateHud();   // HUD каждый кадр — дёшево и надёжно
}

function updateHud() {
  if (!S) { $('party-hud').innerHTML = ''; return; }
  $('party-hud').innerHTML = S.party.map((p) => {
    const hpPct = Math.round(100 * p.hp / p.maxHp);
    const mpPct = Math.round(100 * p.mp / p.maxMp);
    return `<div class="unit"><b>${p.name}</b> <span class="lvl">\u0443\u0440. ${p.level}</span>
      <span class="stat">HP</span><span class="bar"><span class="hp" style="width:${hpPct}%"></span></span><span class="num">${p.hp}/${p.maxHp}</span>
      <span class="stat">MP</span><span class="bar mp"><span style="width:${mpPct}%"></span></span><span class="num">${p.mp}/${p.maxMp}</span></div>`;
  }).join('') + `<div class="unit gold">\u{1F4B0} ${S.gold} \u00B7 \u{1F9EA} \u0417\u0435\u043B\u044C\u044F: ${S.items.potion || 0} \u00B7 \u{1F4A7} \u042D\u043B\u0438\u043A\u0441\u0438\u0440\u044B: ${S.items.ether || 0} \u00B7 <b>\u0426\u0435\u043B\u044C:</b> ${objectiveText()}</div>`;
}


/* ---------- ввод ---------- */
function bindUI() {
  $('dlg-next').onclick = advanceScene;
  $('btn-help').onclick = () => $('help').classList.remove('hidden');
  $('help-close').onclick = () => $('help').classList.add('hidden');
  $('btn-continue').onclick = loadGame;
  $('btn-new').onclick = newGame;
  $('btn-save').onclick = () => { saveGame(); $('hud-right').classList.add('flash'); setTimeout(() => $('hud-right').classList.remove('flash'), 300); };
  $('btn-load').onclick = () => { if (hasSave()) loadGame(); };
  $('screen').addEventListener('click', (ev) => {
    if (mode !== 'map') return;
    const r = ev.target.getBoundingClientRect();
    const x = (ev.clientX - r.left) * (320 / r.width);
    const y = (ev.clientY - r.top) * (200 / r.height);
    for (const loc of unlockedLocations()) {
      if (Math.abs(loc.x - x) < 14 && Math.abs(loc.y - y) < 14) { playScene(loc.scene); return; }
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      if (mode === 'scene') { ev.preventDefault(); advanceScene(); }
    }
    if (ev.key === 'Escape') $('editor').classList.add('hidden');
  });
}

/* ---------- старт ---------- */
window.addEventListener('DOMContentLoaded', async () => {
  await loadStory();
  bindUI();
  showTitle();
  requestAnimationFrame(function loop() { render(); requestAnimationFrame(loop); });
});

/* ---------- демо-режимы для скриншотов: #map, #battle, #boss, #scene ---------- */
window.addEventListener('DOMContentLoaded', async () => {
  const shot = location.hash.replace('#', '');
  if (!shot) return;
  await loadStory();
  await new Promise((r) => setTimeout(r, 400));
  if (!S) newGame();
  if (shot === 'map') {
    S.flags = {quest: 'help', cave_open: true, sanctum_open: true};
    showMap();
  }
  else if (shot === 'battle') {
    S.sceneId = 'forest_enter';
    startBattle({enemies: ['wolf', 'wolf'], onWin: 'map'});
  }
  else if (shot === 'boss') {
    S.sceneId = 'sanctum_gate';
    S.party.push(makeLiara());
    startBattle({enemies: ['shadow'], hpMul: 0.72, onWin: 'map'});
  } else if (shot === 'scene') playScene('sanctum_gate');
});
