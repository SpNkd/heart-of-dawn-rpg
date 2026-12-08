'use strict';
/* Headless-самотест: прогоняет граф сюжета и бои без браузера.
   Запуск: node js/selftest.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const els = {};

function makeEl(tag) {
  const el = {
    tag, children: [], style: {}, onclick: null, onchange: null,
    disabled: false, textContent: '', value: '', _html: '', scrollTop: 0, scrollHeight: 0,
    classList: {add() {}, remove() {}, contains() { return false; }},
    appendChild(c) { this.children.push(c); return c; },
    removeChild(c) { this.children = this.children.filter((x) => x !== c); },
    addEventListener() {},
    getBoundingClientRect() { return {left: 0, top: 0, width: 1, height: 1}; },
    getContext() { return ctxStub; },
    click() { if (this.onclick) this.onclick(); }
  };
  Object.defineProperty(el, 'firstChild', {get() { return this.children[0] || null; }});
  Object.defineProperty(el, 'innerHTML', {
    get() { return this._html; },
    set(v) { this._html = v; if (v === '') this.children = []; }
  });
  return el;
}

const ctxStub = new Proxy({}, {get: () => () => {}});
const readyHandlers = [];

global.document = {
  getElementById(id) { return els[id] || (els[id] = makeEl('div#' + id)); },
  createElement: (tag) => makeEl(tag),
  addEventListener() {}
};
global.window = {
  addEventListener(ev, fn) { if (ev === 'DOMContentLoaded') readyHandlers.push(fn); }
};
global.localStorage = {
  _d: {},
  getItem(k) { return this._d[k] || null; },
  setItem(k, v) { this._d[k] = v; },
  removeItem(k) { delete this._d[k]; }
};
global.fetch = async () => ({
  json: async () => JSON.parse(fs.readFileSync(path.join(ROOT, 'js', 'story.json'), 'utf8'))
});
global.requestAnimationFrame = () => {};
global.location = {hash: ''};

/* детерминированный «случайный» генератор — тесты не флакают */
let seed = 42;
Math.random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', 'sprites.js'), 'utf8'), {filename: 'sprites.js'});
vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', 'engine.js'), 'utf8'), {filename: 'engine.js'});

const G = (expr) => vm.runInThisContext(expr);
const assert = (cond, msg) => {
  if (!cond) { console.error('FAIL:', msg); process.exit(1); }
  console.log('ok:', msg);
};

function clickFirst(id) {
  const kids = els[id].children;
  assert(kids.length > 0, `в #${id} есть кнопка`);
  kids[0].onclick();
}

function textButton(id, prefixes) {
  const kids = els[id].children;
  for (const p of prefixes) {
    const b = kids.find((k) => k.textContent.startsWith(p) && !k.disabled);
    if (b) return b;
  }
  return null;
}

function battleStep() {
  /* бот: лечение при низком HP, иначе лучшая магия, цель — враг с меньшим HP */
  const lowAlly = G('S.party').some((p) => p.hp > 0 && p.hp / p.maxHp < 0.45);
  const cmd = lowAlly ? textButton('cmd-buttons', ['Лечение']) : null
    || textButton('cmd-buttons', ['Молния', 'Огненный шар', 'Удар']);
  assert(cmd, 'выбрана команда боя');
  cmd.onclick();
  const targets = els['target-buttons'].children;
  if (targets.length) {
    let pick = targets[0];
    if (!lowAlly) {
      let best = Infinity;
      for (const t of targets) {
        const hp = parseInt((t.textContent.match(/\((\d+)/) || [0, 999])[1], 10);
        if (hp < best) { best = hp; pick = t; }
      }
    }
    pick.onclick();
  }
}

async function main() {
  await Promise.all(readyHandlers.map((h) => h()));

  /* 1. граф сюжета: все ссылки ведут на существующие сцены */
  const scenes = G('STORY.scenes');
  const names = new Set(Object.keys(scenes));
  for (const [id, sc] of Object.entries(scenes)) {
    for (const link of [sc.goto, ...(sc.choices || []).map((c) => c.goto), sc.battle && sc.battle.onWin, sc.battle && sc.battle.onLose]) {
      if (link) assert(names.has(link) || ['map', 'credits'].includes(link), `сцена «${id}» → «${link}» существует`);
    }
    for (const ch of sc.choices || []) {
      for (const k of Object.keys(ch.give || {})) {
        assert(k === 'gold' || G('ITEMS')[k], `награда «${k}» в «${id}» известна`);
      }
    }
  }
  assert(Object.values(scenes).some((s) => s.battle), 'в сюжете есть битвы');
  assert(Object.values(scenes).some((s) => s.goto === 'credits'), 'есть концовки');

  /* 2. бой с волками: играбельность */
  G('newGame()');
  G("S.sceneId = 'forest_enter'");
  G("startBattle({enemies: ['wolf', 'wolf'], onWin: 'map'})");
  let guard = 0;
  while (G('mode') === 'battle' && !G('battle.finished') && guard++ < 400) battleStep();
  assert(G('battle.finished') && G('mode') !== 'gameover', 'битва с волками выиграна');
  assert(G('S.party[0].xp') > 0 && G('S.gold') > 30, 'начислены опыт и золото');
  clickFirst('cmd-buttons');   // «Продолжить»
  assert(G('mode') === 'map', 'после битвы — на карту');

  /* 3. босс: герои + Лиара против Тени */
  G('S.party.push(makeLiara())');
  G("S.sceneId = 'sanctum_gate'");
  G("startBattle({enemies: ['shadow'], hpMul: 0.72, onWin: 'map'})");
  guard = 0;
  while (G('mode') === 'battle' && !G('battle.finished') && guard++ < 400) battleStep();
  assert(G('battle.finished') && G('mode') !== 'gameover', 'босс повержен');
  assert(G("S.party.some(p => p.level > 1)"), 'после босса есть прокачка');

  /* 4. ветвление сюжета: выборы и награды */
  G('newGame()');
  G("playScene('market')");
  while (G('mode') === 'scene' && els['dlg-choices'].children.length === 0) G('advanceScene()');
  const choiceBtn = els['dlg-choices'].children.find((b) => b.textContent.includes('Зелье'));
  assert(choiceBtn, 'в лавке есть кнопка покупки зелья');
  const goldBefore = G('S.gold');
  choiceBtn.onclick();
  assert(G('S.gold') === goldBefore - 15 && G('S.items.potion') === 3, 'покупка зелья: −15 золота, +1 зелье');

  console.log('\nSELFTEST PASSED — сюжет и боёвка работают');
}

main().catch((e) => { console.error('FAIL:', e); process.exit(1); });
