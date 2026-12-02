import './style.css';
import { Vector3, Matrix, TransformNode } from './scene/babylon.js';
import { createLab } from './scene/lab.js';
import { STATIONS } from './scene/stations.js';
import { FUN_STATIONS } from './scene/stations-fun.js';
import { createInteraction } from './scene/interaction.js';
import { LOGIC } from './logic/experiments.js';
import { EXPERIMENTS, SCIENCES, LEVEL_KINDS, byId } from './data/content.js';
import {
  migrate, complete, certificates, scoreQuiz, totalStars, MAX_STARS, LEVELS,
  levelStars, levelDone, levelUnlocked, experimentUnlocked, inScience,
  RANKS, COSMETICS, rankFor, nextRank, unlocked,
} from './logic/progress.js';
import {
  ACTIVITY_LOGIC, REACTIONS, MEDALS, STICKERS, stickersEarned,
  newDuel, duelQuestion, duelAnswer, duelOver, duelWinner, DUEL_ROUNDS, DUEL_SECONDS,
  dayKey, mysteryFor, answerDaily,
} from './logic/activities.js';
import { createPlayvora } from './platform/playvora.js';
import { createArcade } from './arcade/shell.js';
import { GAMES, gameStars, maxGameStars, recordRound, ensureQuests, questEvent, claimQuest, QUESTS, QUEST_COINS, QUEST_BONUS, buy, SHOP } from './arcade/meta.js';
import { h, $, stars } from './ui/dom.js';
import { sfx, setSound } from './ui/sound.js';

const VERSION = '0.4.0';
const NAME_KEY = 'little-scientist-lab-3d.name'; // device only, never synced

const canvas = $('#scene');
const lab = createLab(canvas);
const { scene, camera, shadows } = lab;
const pv = createPlayvora();

const app = {
  save: null,
  screen: 'home',
  exp: null, // experiment or activity id
  kind: 'experiment', // 'experiment' | 'activity'
  level: 1,
  state: null,
  station: null,
  root: null,
  busy: false,
  labels: [],
};

// ------------------------------------------------------------ persistence
async function persist() {
  await pv.save(app.save);
}
function readName() {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
}
function writeName(n) {
  try { localStorage.setItem(NAME_KEY, n); } catch { /* storage blocked: name lasts this session */ }
}
function applyCosmetics() {
  const c = app.save.cosmetics;
  lab.setBench(COSMETICS.bench.find((b) => b.id === c.bench).colour);
  lab.setGadgets(c.gadgets);
}
const coatColour = () => COSMETICS.coat.find((c) => c.id === app.save.cosmetics.coat).colour;

// ------------------------------------------------------------ interaction
const L = () => (app.kind === 'activity' ? ACTIVITY_LOGIC[app.exp] : LOGIC[app.exp]);
const input = createInteraction(lab, {
  busy: () => app.busy || app.screen !== 'lab',
  getOptions: () => (app.exp ? L().options(app.state) : { items: [], targets: [], controls: [] }),
  onAction: (a, meta) => act(a, meta),
  onSelect: () => renderTray(),
  onHint: () => toast(L().prompt(app.state), 'hint'),
});

async function act(action, meta = {}) {
  if (app.busy || !app.exp) return;
  const r = L().apply(app.state, action);
  app.busy = true;
  renderTray();
  try {
    if (!r.ok) {
      sfx.nope();
      toast(r.feedback, 'nope');
      if (action.type === 'drop') {
        if (meta.fromDrag) await input.settle(action.item, app.state);
        await input.shake(action.item);
      }
      return;
    }
    sfx.tap();
    if (action.type === 'drop') await input.useItem(action.item, action.target);
    app.state = r.state;
    const playing = app.station.play(r.events, app.state);
    if (action.type === 'drop') await Promise.all([playing, input.settle(action.item, app.state)]);
    else await playing;
    sfx.good();
    toast(r.feedback, r.events.some((e) => e.type === 'predict') ? 'hint' : 'good');
    if (app.kind === 'activity') {
      const before = stickersEarned(app.save);
      const a = { ...app.save.activities };
      if (app.exp === 'potion-mixer') a.potions = [...app.state.found];
      if (app.exp === 'potion-mixer' && r.events.some((e) => e.type === 'reaction')) {
        app.save = { ...app.save, activities: a };
        questToast(quest('potion'));
      }
      if (app.exp === 'rocket-launch') a.rocketBest = Math.max(a.rocketBest, app.state.best);
      app.save = { ...app.save, activities: a };
      await persist();
      awardStickers(before);
    } else {
      app.save = { ...app.save, inProgress: { id: app.exp, level: app.level, state: app.state, phase: 'lab' } };
      await persist();
    }
  } finally {
    app.busy = false;
    renderLab();
  }
  if (app.kind === 'experiment' && L().done(app.state)) {
    await new Promise((res) => setTimeout(res, 1600));
    if (app.screen === 'lab') startQuiz();
  }
}

// ------------------------------------------------------------ 3D labels
const labelLayer = $('#labels');
function setLabels(list) {
  labelLayer.replaceChildren();
  app.labels = list.map((l) => {
    const el = h('div.label');
    labelLayer.append(el);
    return { ...l, el };
  });
}
scene.onAfterRenderObservable.add(() => {
  if (!app.labels.length) return;
  const w = canvas.clientWidth;
  const hgt = canvas.clientHeight;
  const vp = camera.viewport.toGlobal(w, hgt);
  const tm = scene.getTransformMatrix();
  for (const l of app.labels) {
    const text = l.node.isEnabled() ? l.text(app.state) : '';
    if (l.el.textContent !== text) l.el.textContent = text;
    l.el.hidden = !text;
    if (!text) continue;
    const p = Vector3.Project(l.node.getAbsolutePosition().add(new Vector3(0, l.dy, 0)), Matrix.Identity(), tm, vp);
    l.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
  }
});

// ------------------------------------------------------------ toasts
let toastTimer = null;
function toast(text, kind = 'good') {
  const el = $('#toast');
  el.className = `toast ${kind} show`;
  el.textContent = text;
  el.setAttribute('role', kind === 'nope' ? 'alert' : 'status');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), kind === 'nope' ? 3400 : Math.max(4200, text.length * 55));
}

// ------------------------------------------------------------ modal
function modal(content, { label = 'Dialog', wide = false } = {}) {
  const root = $('#modal');
  root.replaceChildren(
    h('div.backdrop'),
    h(`div.card${wide ? '.wide' : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': label }, content),
  );
  root.hidden = false;
  root.querySelector('button, input')?.focus();
}
function closeModal() {
  $('#modal').hidden = true;
  $('#modal').replaceChildren();
}

// ------------------------------------------------------------ HUD pieces
function rankBadge() {
  const total = totalStars(app.save);
  const r = rankFor(total);
  return h('button.rank', { onclick: showMyLab, 'data-test': 'mylab', 'aria-label': `${r.title}, ${total} stars. Open My Lab` },
    h('span.coat', { style: { '--coat': coatColour() }, 'aria-hidden': 'true' }),
    h('span.rank-text', {}, h('b', {}, r.title), h('small', {}, `★ ${total} / ${MAX_STARS}`)));
}

// ------------------------------------------------------------ home
function showHome() {
  app.screen = 'home';
  leaveStation();
  lab.showGadgetShelf(true);
  closeModal();
  $('#tray').hidden = true;
  document.documentElement.style.setProperty('--tray-h', '0px');
  $('#prompt').hidden = true;
  const s = app.save;
  const certs = certificates(s);
  const ip = s.inProgress;
  $('#hud').replaceChildren(
    h('div.brand', {}, h('span.logo', { 'aria-hidden': 'true' }, '⚗'), h('span', {}, 'Little Scientist Lab')),
    h('div.hud-right', {},
      rankBadge(),
      h('span.coins-chip', { 'aria-label': `${s.arcade.coins} lab coins`, 'data-test': 'coins' }, h('i', { 'aria-hidden': 'true' }), `${s.arcade.coins}`),
      h('button.ghost', { onclick: showCertificates, 'data-test': 'certs' }, `Certificates (${certs.length})`),
      h('button.ghost.small', { onclick: parentalGate, 'data-test': 'grownups' }, 'Grown-ups'),
    ),
  );
  const nr = nextRank(totalStars(s));
  const ac = s.activities;
  const today = dayKey();
  const funCards = [
    { id: 'potion-mixer', title: 'Potion Mixer', art: '⚗️', sub: `Mix anything! ${ac.potions.length} / ${REACTIONS.length} potions discovered`, go: () => enterActivity('potion-mixer') },
    { id: 'rocket-launch', title: 'Rocket Launch', art: '🚀', sub: ac.rocketBest ? `Best: ${ac.rocketBest} m. Can you reach gold at ${MEDALS[2].height} m?` : 'Design a rocket and launch it sky high', go: () => enterActivity('rocket-launch') },
    { id: 'duel', title: 'Family Quiz Duel', art: '🏆', sub: 'Two players, one device: kids vs grown-ups!', go: showDuelSetup },
    { id: 'daily', title: 'Daily Mystery', art: '🔍', sub: ac.daily.last === today ? `Solved today · streak ${ac.daily.streak}` : 'A new science puzzle every day', badge: ac.daily.last === today ? null : 'New today', go: showDaily },
    { id: 'stickers', title: 'Sticker Book', art: '📒', sub: `${stickersEarned(s).length} of ${STICKERS.length} stickers collected`, go: showStickers },
  ];
  app.save = { ...app.save, arcade: ensureQuests(app.save.arcade, today) };
  const ar = app.save.arcade;
  const ARC = [
    { id: 'match', art: '⚛️', tag: 'Puzzle', blurb: 'Swap elements, chain combos', colour: '#7048e8' },
    { id: 'orbit', art: '🛰️', tag: 'Physics', blurb: 'Slingshot round planets', colour: '#1c2541' },
    { id: 'germs', art: '🦠', tag: 'Action', blurb: 'Zap germs, survive the waves', colour: '#c92a2a' },
    { id: 'circuit', art: '⚡', tag: 'Speed', blurb: 'Turn wires, light the bulbs', colour: '#0b6e4f' },
  ];
  const questsPanel = h('section.quests', { 'aria-label': 'Today’s quests' },
    h('div.quests-head', {}, h('h2', {}, 'Today’s quests'), h('small', {}, `${QUEST_COINS} coins each · +${QUEST_BONUS} for all three`)),
    h('div.quest-list', {}, ar.quests.list.map((q) => {
      const Q = QUESTS[q.id];
      const pct = Math.round((q.progress / Q.target) * 100);
      const ready = q.progress >= Q.target && !q.claimed;
      return h(`div.quest${q.claimed ? '.claimed' : ''}`, { 'data-quest': q.id },
        h('span.quest-text', {}, Q.text),
        h('span.quest-bar', { 'aria-hidden': 'true' }, h('i', { style: { width: `${pct}%` } })),
        q.claimed ? h('span.quest-done', {}, '✓ Claimed')
          : ready ? h('button.primary.small', { 'data-test': `claim-${q.id}`, onclick: () => {
            const r = claimQuest(app.save.arcade, q.id);
            app.save = { ...app.save, arcade: r.arcade };
            persist();
            sfx.coin();
            toast(`+${r.coins} coins!`, 'good');
            showHome();
          } }, `Claim ●${QUEST_COINS}`)
            : h('span.quest-prog', {}, `${Math.min(q.progress, Q.target)} / ${Q.target}`));
    })));
  const home = h('div.home', {},
    h('section.arcade-row', { 'aria-label': 'Arcade' },
      h('h2', {}, 'Arcade'),
      h('div.arc-grid', {}, ARC.map((c) => h('button.arc-card', { style: { '--a': c.colour }, 'data-arcade': c.id, onclick: () => { sfx.tap(); arcade.open(c.id); } },
        h('span.arc-art', { 'aria-hidden': 'true' }, c.art),
        h('span.arc-tag', {}, c.tag),
        h('b', {}, GAMES[c.id].title),
        h('small', {}, c.blurb),
        h('span.arc-stars', {}, c.id === 'germs' ? `Best wave ${ar.games.germs.bestWave}` : `★ ${gameStars(ar, c.id)} / ${maxGameStars(c.id)}`))))),
    questsPanel,
    h('section.fun', { 'aria-label': 'Play and discover' },
      h('h2', {}, 'Play & discover'),
      h('div.fun-grid', {}, funCards.map((c) => h('button.fun-card', { onclick: () => { sfx.tap(); c.go(); }, 'data-fun': c.id },
        h('span.fun-art', { 'aria-hidden': 'true' }, c.art),
        h('span.fun-body', {}, h('b', {}, c.title), h('small', {}, c.sub)),
        c.badge ? h('span.fun-badge', {}, c.badge) : null)))),
    h('p.lead', {}, nr ? `Collect ${nr.stars - totalStars(s)} more ★ to become ${nr.title}!` : 'You are a Professor! Replay any level to beat your stars.'),
    h('div.sciences', {}, SCIENCES.map((sc) =>
      h('section.science', { style: { '--c': sc.colour } },
        h('h2', {}, sc.label),
        inScience(sc.id).map((e, k, all) => {
          const open = experimentUnlocked(s, e.id);
          const cont = ip?.id === e.id;
          const doneLv = LEVELS.filter((lv) => levelDone(s, e.id, lv)).length;
          return h(`button.exp${open ? '' : '.locked'}`, {
            onclick: () => (open ? showLevels(e.id) : toast(`Finish level 1 of ${all[k - 1].title} to unlock this.`, 'hint')),
            'data-exp': e.id, 'aria-disabled': open ? null : 'true',
          },
          h('span.exp-title', {}, open ? e.title : `🔒 ${e.title}`),
          h('span.exp-sum', {}, open ? e.summary : `Unlocks after level 1 of ${all[k - 1].title}.`),
          h('span.exp-foot', {},
            h('span.pips', { 'aria-label': `${doneLv} of 3 levels done` }, LEVELS.map((lv) => {
              const st = levelStars(s, e.id, lv);
              return h(`span.pip${st !== undefined ? '.done' : levelUnlocked(s, e.id, lv) ? '.open' : ''}`, { title: `Level ${lv}` }, st !== undefined ? `${lv}★${st}` : `${lv}`);
            })),
            open ? h('span.go', {}, cont ? 'Continue' : doneLv === 3 ? 'Play again' : doneLv ? 'Next level' : 'Start') : null,
          ));
        }),
      ))),
  );
  $('#screen').replaceChildren(home);
  $('#screen').hidden = false;
  setLabels([]);
}

function showLevels(id) {
  sfx.tap();
  const e = byId[id];
  const s = app.save;
  const ip = s.inProgress;
  modal(h('div.levels', {},
    h('p.sub', {}, SCIENCES.find((x) => x.id === e.science).label),
    h('h2', {}, e.title),
    h('div.level-list', {}, LEVELS.map((lv) => {
      const meta = e.levels[lv - 1];
      const open = levelUnlocked(s, id, lv);
      const st = levelStars(s, id, lv);
      const cont = ip?.id === id && ip.level === lv;
      return h(`button.level${open ? '' : '.locked'}`, {
        'data-level': lv, disabled: !open,
        onclick: () => openLevel(id, lv),
      },
      h('span.lv-num', {}, `${lv}`),
      h('span.lv-body', {},
        h('span.lv-kind', {}, `Level ${lv} · ${LEVEL_KINDS[lv - 1]}`),
        h('span.lv-name', {}, meta.name),
        h('span.lv-goal', {}, open ? meta.goal : `Finish level ${lv - 1} to unlock.`)),
      h('span.lv-end', {}, cont ? h('span.go', {}, 'Continue') : st !== undefined ? stars(st) : open ? h('span.go', {}, 'Start') : '🔒'));
    })),
    h('div.row.end', {}, h('button.ghost', { onclick: closeModal }, 'Back')),
  ), { label: `${e.title} levels` });
}

// ------------------------------------------------------------ experiment
function leaveStation() {
  input.clear();
  if (app.root) app.root.dispose(false, true);
  app.root = null;
  app.station = null;
  app.exp = null;
  app.state = null;
  setLabels([]);
}

function openLevel(id, lv) {
  sfx.tap();
  const ip = app.save.inProgress;
  if (ip?.id === id && ip.level === lv) return enterLab(id, lv, ip.state, ip.phase === 'quiz');
  showSafety(id, lv);
}

function showSafety(id, lv) {
  const e = byId[id];
  modal(h('div.safety', {},
    h('div.badge', { 'aria-hidden': 'true' }, '🥽'),
    h('h2', {}, 'Safety first'),
    h('p.sub', {}, `${e.title} · Level ${lv}: ${e.levels[lv - 1].name}`),
    h('ul', {}, e.safety.map((t) => h('li', {}, t))),
    h('div.row', {},
      h('button.ghost', { onclick: () => showLevels(id) }, 'Back'),
      h('button.primary', { 'data-test': 'safe', onclick: () => { closeModal(); enterLab(id, lv, LOGIC[id].init(lv)); } }, 'I will be careful'),
    ),
  ), { label: 'Safety first' });
}

function enterLab(id, lv, state, toQuiz = false, kind = 'experiment') {
  leaveStation();
  app.kind = kind;
  app.exp = id;
  app.level = lv;
  app.state = state;
  lab.showGadgetShelf(false);
  app.root = new TransformNode(`station-${id}`, scene);
  app.station = (app.kind === 'activity' ? FUN_STATIONS : STATIONS)[id](scene, app.root, { shadows, camera }, state);
  for (const m of app.root.getChildMeshes()) {
    shadows.addShadowCaster(m);
    m.receiveShadows = false;
  }
  app.station.sync(state);
  input.register(app.station);
  setLabels(app.station.labels);
  app.screen = 'lab';
  $('#screen').hidden = true;
  closeModal();
  renderLab();
  if (app.kind === 'activity') {
    toast(id === 'potion-mixer' ? 'Drag ingredients into the cauldron. Find all the potions!' : 'Pick your parts with the buttons, then launch!', 'hint');
    return;
  }
  app.save = { ...app.save, inProgress: { id, level: lv, state, phase: toQuiz ? 'quiz' : 'lab' } };
  persist();
  if (toQuiz) startQuiz();
  else toast(byId[id].levels[lv - 1].goal, 'hint');
}

const ACTIVITY_TITLES = { 'potion-mixer': 'Potion Mixer', 'rocket-launch': 'Rocket Launch' };
const ACTIVITY_SAFETY = {
  'potion-mixer': ['In real life, only mix kitchen liquids with a grown-up, and never mix cleaning products: some make dangerous gases.', 'Never drink a potion!'],
  'rocket-launch': ['Real model rockets are launched outdoors with a grown-up, far from people, trees and buildings.', 'Never stand over a rocket on the launch pad.'],
};
function enterActivity(id) {
  modal(h('div.safety', {},
    h('div.badge', { 'aria-hidden': 'true' }, '🥽'),
    h('h2', {}, 'Safety first'),
    h('p.sub', {}, ACTIVITY_TITLES[id]),
    h('ul', {}, ACTIVITY_SAFETY[id].map((t) => h('li', {}, t))),
    h('div.row', {},
      h('button.ghost', { onclick: closeModal }, 'Back'),
      h('button.primary', { 'data-test': 'safe', onclick: () => {
        const st = ACTIVITY_LOGIC[id].init();
        if (id === 'potion-mixer') st.found = [...app.save.activities.potions];
        if (id === 'rocket-launch') st.best = app.save.activities.rocketBest;
        enterLab(id, 1, st, false, 'activity');
      } }, 'I will be careful'),
    ),
  ), { label: 'Safety first' });
}

function renderLab() {
  if (app.screen !== 'lab' && app.screen !== 'quiz') return;
  const steps = L().steps(app.state);
  const i = L().step(app.state);
  const predicting = !!L().pending(app.state);
  const fun = app.kind === 'activity';
  $('#hud').replaceChildren(
    h('button.ghost', { onclick: showHome, 'aria-label': 'Back to all experiments', 'data-test': 'home' }, '‹ Lab'),
    h('div.title', {}, fun ? ACTIVITY_TITLES[app.exp] : `${byId[app.exp].title} · L${app.level}`),
    h('div.hud-right', {}, h('span.steps', {}, fun ? 'Free play' : predicting ? 'Predict!' : i < steps.length ? `Step ${i + 1} of ${steps.length}` : 'All done!')),
  );
  const p = $('#prompt');
  p.hidden = false;
  p.classList.toggle('predict', predicting);
  p.textContent = i < steps.length ? L().prompt(app.state) : 'Great work! Time for a quick quiz.';
  renderTray();
}

function renderTray() {
  const tray = $('#tray');
  if (app.screen !== 'lab') {
    tray.hidden = true;
    document.documentElement.style.setProperty('--tray-h', '0px');
    return;
  }
  const o = L().options(app.state);
  const sel = input.selected;
  tray.hidden = !(o.items.length || o.controls.length);
  const kids = [];
  if (o.items.length) {
    kids.push(h('div.tray-row', { role: 'group', 'aria-label': 'Things you can use' },
      h('span.tray-label', {}, sel ? 'Holding:' : 'Pick up:'),
      o.items.map((it) => h(`button.chip${sel === it.id ? '.on' : ''}`, {
        'aria-pressed': String(sel === it.id), 'data-item': it.id, disabled: app.busy,
        onclick: () => { sfx.tap(); input.select(sel === it.id ? null : it.id); },
      }, it.label))));
    if (sel) {
      kids.push(h('div.tray-row', { role: 'group', 'aria-label': 'Where to put it' },
        h('span.tray-label', {}, 'Put it on:'),
        o.targets.map((t) => h('button.chip.target', {
          'data-target': t.id, disabled: app.busy,
          onclick: () => { input.select(null); act({ type: 'drop', item: sel, target: t.id }); },
        }, t.label))));
    } else {
      kids.push(h('p.tray-tip', {}, 'Drag it on the bench, or tap it here and then choose where it goes.'));
    }
  }
  if (o.controls.length) {
    const chip = (c) => h(`button.chip.control${c.pressed ? '.on' : ''}`, {
      'data-control': c.id, disabled: app.busy, 'aria-pressed': c.pressed === undefined ? null : String(!!c.pressed),
      onclick: () => act({ type: 'control', id: c.id }),
    }, c.label);
    if (o.controls.length > 6) {
      // Many controls (the rocket designer): one row per kind of choice.
      const groups = new Map();
      for (const c of o.controls) {
        const k = c.id.includes('-') ? c.id.split('-')[0] : c.id;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(c);
      }
      kids.push(h('div.tray-grid', { role: 'group', 'aria-label': 'Controls' }, [...groups.values()].map((g) => h('div.tray-row.compact', {}, g.map(chip)))));
    } else {
      kids.push(h('div.tray-row', { role: 'group', 'aria-label': 'Controls' }, o.controls.map(chip)));
    }
  }
  tray.replaceChildren(...kids);
  // Keep messages just above the tray, however tall it is.
  document.documentElement.style.setProperty('--tray-h', `${tray.hidden ? 0 : tray.offsetHeight}px`);
}

// ------------------------------------------------------------ quiz
function startQuiz() {
  app.screen = 'quiz';
  $('#tray').hidden = true;
  document.documentElement.style.setProperty('--tray-h', '0px');
  app.save = { ...app.save, inProgress: { id: app.exp, level: app.level, state: app.state, phase: 'quiz' } };
  persist();
  const e = byId[app.exp];
  const quiz = e.levels[app.level - 1].quiz;
  const answers = [];
  const ask = (qi) => {
    const q = quiz[qi];
    let picked = null;
    const feedback = h('p.explain', { 'aria-live': 'polite' });
    const next = h('button.primary', { hidden: true, 'data-test': 'next', onclick: () => (qi < 2 ? ask(qi + 1) : finishQuiz(answers)) }, qi < 2 ? 'Next question' : 'See my stars');
    const opts = q.options.map((o, oi) => h('button.option', {
      'data-option': oi,
      onclick: () => {
        if (picked !== null) return;
        picked = oi;
        answers[qi] = oi;
        const right = oi === q.answer;
        right ? sfx.good() : sfx.nope();
        opts.forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.answer) b.classList.add('right');
          else if (bi === oi) b.classList.add('wrong');
        });
        feedback.textContent = `${right ? 'Correct! ' : 'Not quite. '}${q.explain}`;
        next.hidden = false;
        next.focus();
      },
    }, o));
    modal(h('div.quiz', {},
      h('p.sub', {}, `${e.title} · Level ${app.level} · Question ${qi + 1} of 3`),
      h('h2', {}, q.q),
      h('div.options', {}, opts),
      feedback,
      h('div.row.end', {}, next),
    ), { label: 'Quiz' });
  };
  ask(0);
}

async function finishQuiz(answers) {
  const e = byId[app.exp];
  const lv = app.level;
  const n = scoreQuiz(e.levels[lv - 1].quiz, answers);
  const stickersBefore = stickersEarned(app.save);
  const before = new Set(certificates(app.save).map((c) => c.id));
  const rankBefore = rankFor(totalStars(app.save));
  const unlockedBefore = new Set(EXPERIMENTS.filter((x) => experimentUnlocked(app.save, x.id)).map((x) => x.id));
  app.save = complete(app.save, e.id, lv, n);
  questToast(quest('lab-level'));
  await persist();
  await pv.unlockAchievement(`done-${e.id}-l${lv}`);
  if (n === 3) await pv.unlockAchievement(`perfect-${e.id}-l${lv}`);
  const fresh = certificates(app.save).filter((c) => !before.has(c.id));
  for (const c of fresh) await pv.unlockAchievement(`certificate-${c.id}`);
  const rankAfter = rankFor(totalStars(app.save));
  const rankUp = rankAfter.id !== rankBefore.id;
  if (rankUp) await pv.unlockAchievement(`rank-${rankAfter.id}`);
  const newExp = EXPERIMENTS.filter((x) => experimentUnlocked(app.save, x.id) && !unlockedBefore.has(x.id));
  const rewards = rankUp ? Object.values(COSMETICS).flat().filter((c) => c.rank === rankAfter.id).map((c) => c.label) : [];
  sfx.done();
  setTimeout(() => awardStickers(stickersBefore), 400);
  const nextLv = lv < 3 && levelUnlocked(app.save, e.id, lv + 1) ? lv + 1 : null;
  const goNext = () => { closeModal(); showSafety(e.id, nextLv); };
  modal(h('div.result', {},
    h('h2', {}, n === 3 ? 'Perfect score!' : n === 2 ? 'Great job!' : n === 1 ? 'Good try!' : 'Level complete!'),
    h('div.big-stars', {}, stars(n)),
    h('p', {}, `Level ${lv} done. You answered ${n} of 3 questions correctly.`),
    rankUp ? h('div.rank-up', {},
      h('span.coat.big', { style: { '--coat': coatColour() }, 'aria-hidden': 'true' }),
      h('div', {}, h('b', {}, `New rank: ${rankAfter.title}!`), rewards.length ? h('span', {}, `Unlocked: ${rewards.join(', ')}. Open My Lab to use them.`) : null)) : null,
    newExp.length ? h('p.new-cert', {}, `New experiment unlocked: ${newExp.map((x) => x.title).join(' and ')}!`) : null,
    fresh.length ? h('p.new-cert', {}, `New certificate: ${fresh.map((c) => c.title).join(' and ')}!`) : null,
    h('div.row', {},
      h('button.ghost', { 'data-test': 'retry', onclick: () => { closeModal(); app.save = { ...app.save, inProgress: null }; persist(); showSafety(e.id, lv); } }, 'Try again'),
      fresh.length ? h('button.ghost', { 'data-test': 'cert-now', onclick: () => { showHome(); showCertificate(fresh[fresh.length - 1]); } }, 'Get my certificate') : null,
      nextLv
        ? h('button.primary', { 'data-test': 'next-level', onclick: goNext }, `Level ${nextLv}: ${e.levels[nextLv - 1].name}`)
        : h('button.primary', { 'data-test': 'to-lab', onclick: showHome }, 'Back to the lab'),
    ),
  ), { label: 'Results' });
}

// ------------------------------------------------------------ stickers
function awardStickers(before, { quiet = false } = {}) {
  const fresh = stickersEarned(app.save).filter((id) => !before.includes(id));
  if (!fresh.length) return [];
  const st = STICKERS.filter((x) => fresh.includes(x.id));
  for (const x of st) pv.unlockAchievement(`sticker-${x.id}`);
  if (quiet) return st.map((x) => x.name);
  const el = h('div.sticker-pop', { role: 'status' }, h('span.sticker-art', { 'aria-hidden': 'true' }, st[0].art), h('span', {}, h('b', {}, fresh.length > 1 ? `${fresh.length} new stickers!` : 'New sticker!'), h('small', {}, st.map((x) => x.name).join(', '))));
  document.body.append(el);
  sfx.done();
  setTimeout(() => el.classList.add('show'), 20);
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, 3800);
  return st.map((x) => x.name);
}

// ------------------------------------------------------------ arcade, quests, coins
/** Feeds an event to today's quests; returns the texts of quests it completed. */
function quest(event, value = 1) {
  const r = questEvent(app.save.arcade, dayKey(), event, value);
  app.save = { ...app.save, arcade: r.arcade };
  return r.completed.map((id) => QUESTS[id].text);
}
function questToast(done) {
  if (done.length) toast(`Quest complete: ${done.join(' · ')}! Claim your coins on the home screen.`, 'hint');
}

const arcade = createArcade({
  getArcade: () => app.save.arcade,
  onBusy: (on) => {
    // Pause the 3D lab while the arcade covers it: saves battery on phones.
    if (on) lab.engine.stopRenderLoop();
    else lab.engine.runRenderLoop(() => scene.render());
  },
  onClose: () => showHome(),
  onRound(game, result) {
    const stickersBefore = stickersEarned(app.save);
    const rec = recordRound(app.save.arcade, result);
    app.save = { ...app.save, arcade: rec.arcade };
    const done = [...quest('arcade-round')];
    if (game === 'match') { done.push(...quest('match-score', result.score)); done.push(...quest('match-combo', result.combo || 0)); }
    if (game === 'orbit') { done.push(...quest('orbit-stars', result.stars)); if (result.dust) done.push(...quest('orbit-dust', result.dust)); }
    if (game === 'germs') { done.push(...quest('germ-wave', result.wave)); done.push(...quest('germ-zap', result.zapped || 0)); }
    if (game === 'circuit' && result.win) done.push(...quest('circuit-win'));
    persist();
    pv.unlockAchievement(`arcade-${game}-played`);
    const stickers = awardStickers(stickersBefore, { quiet: true });
    return { coins: rec.coins, newBest: rec.newBest, quests: done, stickers };
  },
});

function showStickers() {
  const got = new Set(stickersEarned(app.save));
  const detail = h('p.sticker-detail', { 'aria-live': 'polite' }, 'Tap a sticker to read about it.');
  modal(h('div.stickers', {},
    h('h2', {}, 'Sticker Book'),
    h('p.sub', {}, `${got.size} of ${STICKERS.length} collected`),
    h('div.sticker-grid', {}, STICKERS.map((x) => {
      const has = got.has(x.id);
      return h(`button.sticker${has ? '.got' : ''}`, {
        'data-sticker': x.id, 'aria-label': has ? x.name : `Locked: ${x.how}`,
        onclick: () => { detail.textContent = has ? `${x.name}: ${x.fact}` : `Locked. ${x.how}`; },
      }, h('span.sticker-art', { 'aria-hidden': 'true' }, has ? x.art : '?'), h('small', {}, has ? x.name : '???'));
    })),
    detail,
    h('div.row.end', {}, h('button.primary', { onclick: () => { closeModal(); showHome(); } }, 'Close')),
  ), { label: 'Sticker Book', wide: true });
}

// ------------------------------------------------------------ Daily Mystery
function showDaily() {
  const key = dayKey();
  const m = mysteryFor(key);
  const d = app.save.activities.daily;
  const done = d.last === key;
  const out = h('p.explain', { 'aria-live': 'polite' }, done ? `${d.lastCorrect ? 'You got it! ' : 'Not this time. '}${m.explain}` : '');
  const opts = m.options.map((o, i) => h(`button.option${done && i === m.answer ? '.right' : ''}`, {
    'data-option': i, disabled: done,
    onclick: async () => {
      const before = stickersEarned(app.save);
      const r = answerDaily(app.save.activities.daily, key, i);
      app.save = { ...app.save, activities: { ...app.save.activities, daily: r.daily } };
      if (!r.already) questToast(quest('daily'));
      await persist();
      r.correct ? sfx.good() : sfx.nope();
      opts.forEach((b, bi) => {
        b.disabled = true;
        if (bi === m.answer) b.classList.add('right');
        else if (bi === i) b.classList.add('wrong');
      });
      out.textContent = `${r.correct ? 'You got it! ' : 'Not this time. '}${m.explain}`;
      streak.textContent = `Streak: ${r.daily.streak} day${r.daily.streak === 1 ? '' : 's'} · best ${r.daily.best}`;
      awardStickers(before);
    },
  }, o));
  const streak = h('p.sub', {}, `Streak: ${d.streak} day${d.streak === 1 ? '' : 's'} · best ${d.best}`);
  modal(h('div.daily', {},
    h('p.sub', {}, `Daily Mystery · ${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}`),
    h('h2', {}, m.q),
    h('div.options', {}, opts),
    out,
    streak,
    h('p.small', {}, done ? 'Come back tomorrow for a new mystery!' : 'Talk it over with your family before you answer!'),
    h('div.row.end', {}, h('button.primary', { onclick: () => { closeModal(); showHome(); } }, 'Close')),
  ), { label: 'Daily Mystery' });
}

// ------------------------------------------------------------ Family Quiz Duel
function showDuelSetup() {
  const players = [{ name: '', level: 'kid' }, { name: '', level: 'grown-up' }];
  const rows = players.map((p, i) => {
    const name = h('input', { type: 'text', maxLength: 14, placeholder: `Player ${i + 1}`, 'aria-label': `Player ${i + 1} name`, autocomplete: 'off', 'data-test': `p${i}-name` });
    name.addEventListener('input', () => { p.name = name.value.trim(); });
    const btn = (lvl, label) => h(`button.chip${p.level === lvl ? '.on' : ''}`, {
      'data-test': `p${i}-${lvl}`, 'aria-pressed': String(p.level === lvl),
      onclick: (ev) => {
        p.level = lvl;
        ev.currentTarget.parentElement.querySelectorAll('.chip').forEach((c) => { const on = c === ev.currentTarget; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
      },
    }, label);
    return h('div.duel-player', {}, h('b', {}, `Player ${i + 1}`), name, h('div.duel-levels', {}, btn('kid', 'Kid questions'), btn('grown-up', 'Grown-up questions')));
  });
  modal(h('div.duel', {},
    h('h2', {}, 'Family Quiz Duel'),
    h('p', {}, `${DUEL_ROUNDS} questions each, taking turns. Answer fast for bonus points! Kids get questions from the lab; grown-ups get harder ones.`),
    rows,
    h('p.small', {}, 'Names are only used for this game and are not saved.'),
    h('div.row', {}, h('button.ghost', { onclick: closeModal }, 'Cancel'), h('button.primary', { 'data-test': 'duel-start', onclick: () => {
      const d = newDuel(players.map((p, i) => ({ name: p.name || `Player ${i + 1}`, level: p.level })));
      duelPass(d);
    } }, 'Start the duel')),
  ), { label: 'Family Quiz Duel' });
}

function duelScores(d) {
  return h('div.duel-scores', {}, d.players.map((p, i) => h(`span${d.turn === i ? '.turn' : ''}`, {}, h('b', {}, p.name), ` ${p.score}`)));
}

function duelPass(d) {
  const p = d.players[d.turn];
  modal(h('div.duel', {},
    duelScores(d),
    h('div.pass', {}, h('span.pass-art', { 'aria-hidden': 'true' }, '📱'), h('h2', {}, `Pass to ${p.name}!`), h('p.sub', {}, `Question ${p.answers.length + 1} of ${DUEL_ROUNDS} · ${p.level === 'grown-up' ? 'Grown-up' : 'Kid'} question`)),
    h('div.row.end', {}, h('button.primary', { 'data-test': 'duel-ready', onclick: () => duelAsk(d) }, `I'm ${p.name}, ready!`)),
  ), { label: 'Pass the device' });
}

let duelTimer = null;
function duelAsk(d) {
  const q = duelQuestion(d);
  let left = DUEL_SECONDS;
  let answered = false;
  const bar = h('div.timer-bar');
  const fb = h('p.explain', { 'aria-live': 'polite' });
  const next = h('button.primary', { hidden: true, 'data-test': 'duel-next' });
  const finish = (choice) => {
    if (answered) return;
    answered = true;
    clearInterval(duelTimer);
    const r = duelAnswer(d, choice, left);
    r.correct ? sfx.good() : sfx.nope();
    opts.forEach((b, i) => {
      b.disabled = true;
      if (i === q.answer) b.classList.add('right');
      else if (i === choice) b.classList.add('wrong');
    });
    fb.textContent = `${choice === -1 ? 'Time’s up! ' : r.correct ? `Correct! +${r.pts} points. ` : 'Not quite. '}${q.explain}`;
    next.textContent = duelOver(r.duel) ? 'See who won!' : 'Next player';
    next.hidden = false;
    next.onclick = () => (duelOver(r.duel) ? duelEnd(r.duel) : duelPass(r.duel));
    next.focus();
  };
  const opts = q.options.map((o, i) => h('button.option', { 'data-option': i, onclick: () => finish(i) }, o));
  modal(h('div.duel', {},
    duelScores(d),
    h('p.sub', {}, `${d.players[d.turn].name} · question ${d.players[d.turn].answers.length + 1} of ${DUEL_ROUNDS}`),
    h('div.timer', { 'aria-hidden': 'true' }, bar),
    h('h2', {}, q.q),
    h('div.options', {}, opts),
    fb,
    h('div.row.end', {}, next),
  ), { label: 'Duel question' });
  clearInterval(duelTimer);
  duelTimer = setInterval(() => {
    left = Math.max(0, left - 0.1);
    bar.style.width = `${(left / DUEL_SECONDS) * 100}%`;
    if (left <= 0) finish(-1);
  }, 100);
}

async function duelEnd(d) {
  const w = duelWinner(d);
  const before = stickersEarned(app.save);
  if (w !== null) {
    app.save = { ...app.save, activities: { ...app.save.activities, duelWins: app.save.activities.duelWins + 1 } };
    await persist();
  }
  sfx.done();
  modal(h('div.duel.duel-end', {},
    h('div.confetti', { 'aria-hidden': 'true' }, Array.from({ length: 24 }, (_, i) => h('i', { style: { '--i': i } }))),
    h('h2', {}, w === null ? 'It’s a tie!' : `${d.players[w].name} wins!`),
    h('div.duel-final', {}, d.players.map((p, i) => h(`div${w === i ? '.win' : ''}`, {}, h('b', {}, p.name), h('span', {}, `${p.score} points`), h('small', {}, `${p.answers.filter((a) => a.correct).length} of ${DUEL_ROUNDS} right`)))),
    h('div.row', {},
      h('button.ghost', { onclick: () => { closeModal(); showHome(); } }, 'Back to the lab'),
      h('button.primary', { 'data-test': 'duel-again', onclick: showDuelSetup }, 'Play again')),
  ), { label: 'Duel results' });
  awardStickers(before);
}

// ------------------------------------------------------------ My Lab (ranks & cosmetics)
function showMyLab() {
  sfx.tap();
  const total = totalStars(app.save);
  const r = rankFor(total);
  const nr = nextRank(total);
  const from = r.stars;
  const pct = nr ? Math.round(((total - from) / (nr.stars - from)) * 100) : 100;
  const pick = (kind, id) => {
    const c = { ...app.save.cosmetics };
    if (kind === 'gadget') c.gadgets = c.gadgets.includes(id) ? c.gadgets.filter((g) => g !== id) : [...c.gadgets, id];
    else c[kind] = id;
    app.save = { ...app.save, cosmetics: c };
    applyCosmetics();
    persist();
    sfx.tap();
    showMyLab();
  };
  const rankName = (id) => RANKS.find((x) => x.id === id).title;
  const section = (kind, title) => h('section.cos', {},
    h('h3', {}, title),
    h('div.cos-list', {}, COSMETICS[kind].map((c) => {
      const open = unlocked(app.save, kind, c.id);
      const on = kind === 'gadget' ? app.save.cosmetics.gadgets.includes(c.id) : app.save.cosmetics[kind] === c.id;
      if (c.price && !open) {
        const afford = app.save.arcade.coins >= c.price;
        return h(`button.cos-item.shop${afford ? '' : '.locked'}`, {
          'data-buy': c.id, disabled: !afford,
          onclick: () => {
            const r = buy(app.save.arcade, c.id);
            if (!r.ok) return;
            app.save = { ...app.save, arcade: r.arcade };
            persist();
            sfx.coin();
            pick(kind, c.id);
          },
        },
        c.colour ? h('span.swatch', { style: { background: c.colour }, 'aria-hidden': 'true' }) : null,
        h('span', {}, c.label),
        h('small.price', {}, `● ${c.price}`));
      }
      return h(`button.cos-item${on ? '.on' : ''}${open ? '' : '.locked'}`, {
        disabled: !open, 'aria-pressed': String(on), 'data-cos': `${kind}:${c.id}`,
        onclick: () => pick(kind, c.id),
      },
      c.colour ? h('span.swatch', { style: { background: c.colour }, 'aria-hidden': 'true' }) : null,
      h('span', {}, c.label),
      open ? null : h('small', {}, `🔒 ${rankName(c.rank)}`));
    })));
  modal(h('div.mylab', {},
    h('div.rank-head', {},
      h('span.coat.big', { style: { '--coat': coatColour() }, 'aria-hidden': 'true' }),
      h('div', {}, h('h2', {}, r.title), h('p.sub', {}, `★ ${total} of ${MAX_STARS} stars · ● ${app.save.arcade.coins} coins`))),
    h('p.small', {}, 'Earn stars in the lab to climb the ranks. Earn coins in the Arcade and from daily quests to buy the items marked ●. Coins can only be earned by playing.'),
    h('div.ladder', { role: 'list', 'aria-label': 'Rank ladder' }, RANKS.map((x) =>
      h(`div.rung${total >= x.stars ? '.reached' : ''}${x.id === r.id ? '.current' : ''}`, { role: 'listitem' }, h('b', {}, x.title), h('small', {}, `${x.stars} ★`)))),
    nr ? h('div.progress', { 'aria-label': `${pct}% of the way to ${nr.title}` }, h('div.bar', { style: { width: `${pct}%` } }), h('span', {}, `${nr.stars - total} ★ to ${nr.title}`)) : null,
    section('coat', 'Lab coat'),
    section('bench', 'Bench colour'),
    section('gadget', 'Gadgets on the shelf'),
    h('div.row.end', {}, h('button.primary', { onclick: closeModal }, 'Done')),
  ), { label: 'My Lab', wide: true });
}

// ------------------------------------------------------------ certificates
function showCertificates() {
  const list = certificates(app.save);
  modal(h('div.certs', {},
    h('h2', {}, 'Your certificates'),
    list.length
      ? h('div.cert-list', {}, list.map((c) => h('button.chip', { onclick: () => showCertificate(c) }, c.title)))
      : h('p', {}, 'Finish level 1 of all three experiments in a science to earn its certificate. Finish all nine to become a Master Scientist, and every level to become a Lab Legend.'),
    h('div.row.end', {}, h('button.primary', { onclick: closeModal }, 'Close')),
  ), { label: 'Certificates' });
}

function showCertificate(c) {
  const name = readName();
  const nameField = h('input', { type: 'text', maxLength: 24, value: name, placeholder: 'Your name', 'aria-label': 'Your name for the certificate', autocomplete: 'off' });
  const shownName = h('div.cert-name', {}, name || 'Little Scientist');
  nameField.addEventListener('input', () => {
    const v = nameField.value.trim().slice(0, 24);
    shownName.textContent = v || 'Little Scientist';
    writeName(v);
  });
  const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const sc = SCIENCES.find((s) => s.id === c.id);
  const what = sc
    ? `for completing every ${sc.label.toLowerCase()} experiment in Little Scientist Lab`
    : c.id === 'legend' ? 'for completing all 27 levels of Little Scientist Lab' : 'for completing all nine experiments in Little Scientist Lab';
  const cert = h('div.certificate', { id: 'printable' },
    h('div.cert-top', {}, 'Certificate of Achievement'),
    h('div.cert-title', {}, c.title),
    h('div.cert-small', {}, 'This is awarded to'),
    shownName,
    h('div.cert-small', {}, what),
    h('div.cert-foot', {}, h('span', {}, date), h('span', {}, `${rankFor(totalStars(app.save)).title} · ★ ${totalStars(app.save)}`)),
  );
  modal(h('div.cert-wrap', {},
    cert,
    h('label.name-row', {}, 'Name on the certificate (stays on this device): ', nameField),
    h('div.row', {},
      h('button.ghost', { onclick: showCertificates }, 'All certificates'),
      h('button.primary', { onclick: () => window.print() }, 'Print'),
    ),
  ), { label: 'Certificate', wide: true });
}

// ------------------------------------------------------------ grown-ups
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
function parentalGate() {
  const a = 3 + Math.floor(Math.random() * 7);
  const b = 3 + Math.floor(Math.random() * 7);
  const field = h('input', { type: 'text', inputMode: 'numeric', 'aria-label': 'Answer', autocomplete: 'off', 'data-test': 'gate-input' });
  const msg = h('p.explain', { 'aria-live': 'polite' });
  const check = () => {
    if (Number(field.value.trim()) === a * b) grownUps();
    else {
      msg.textContent = 'That is not right. Ask a grown-up to help.';
      field.value = '';
    }
  };
  field.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') check(); });
  modal(h('div.gate', {},
    h('h2', {}, 'For grown-ups'),
    h('p', {}, `To continue, type the answer to ${WORDS[a]} times ${WORDS[b]}.`),
    field,
    msg,
    h('div.row', {}, h('button.ghost', { onclick: closeModal }, 'Cancel'), h('button.primary', { onclick: check, 'data-test': 'gate-ok' }, 'Continue')),
  ), { label: 'For grown-ups' });
}

function grownUps() {
  const sound = h('input', { type: 'checkbox', checked: app.save.sound, id: 'snd' });
  sound.addEventListener('change', () => {
    app.save = { ...app.save, sound: sound.checked };
    setSound(sound.checked);
    persist();
  });
  modal(h('div.grownups', {},
    h('h2', {}, 'For grown-ups'),
    h('label.toggle', { for: 'snd' }, sound, ' Sound effects'),
    h('h3', {}, 'Break reminder'),
    h('p', {}, 'Shows a friendly “time for a break” screen after this much continuous play.'),
    h('div.cos-list', { role: 'group', 'aria-label': 'Break reminder' }, [0, 20, 30, 45, 60].map((m) => h(`button.cos-item${app.save.arcade.reminder === m ? '.on' : ''}`, {
      'data-reminder': m, 'aria-pressed': String(app.save.arcade.reminder === m),
      onclick: () => { app.save = { ...app.save, arcade: { ...app.save.arcade, reminder: m } }; playSeconds = 0; persist(); grownUps(); },
    }, m ? `${m} min` : 'Off'))),
    h('h3', {}, 'How it works'),
    h('p', {}, 'Nine experiments across chemistry, physics and biology. Each has three levels: Explore (guided), Predict (guess first, then test) and Challenge (a twist to solve). New experiments unlock one after another; stars from the quizzes raise the lab rank and unlock lab coats, bench colours and gadgets.'),
    h('h3', {}, 'Privacy'),
    h('p', {}, 'Little Scientist Lab has no ads, no accounts, no tracking and no in-app purchases. It collects no personal data. Progress and the name typed on a certificate are stored only on this device.'),
    pv.hosted ? h('p', {}, 'Because this copy runs on Playvora, star progress (not the name) is also saved to the signed-in Playvora account so it follows you between devices.') : null,
    h('h3', {}, 'Real-life experiments'),
    h('p', {}, 'Every experiment can be done at home with household items. Please supervise: the safety card before each level lists what to watch for.'),
    h('h3', {}, 'Progress'),
    h('button.danger', {
      'data-test': 'reset',
      onclick: (ev) => {
        if (ev.currentTarget.dataset.armed) {
          pv.clear();
          writeName('');
          app.save = migrate(null);
          setSound(true);
          applyCosmetics();
          showHome();
          toast('Progress reset.', 'good');
        } else {
          ev.currentTarget.dataset.armed = '1';
          ev.currentTarget.textContent = 'Tap again to erase all progress';
        }
      },
    }, 'Reset all progress'),
    h('p.small', {}, `Version ${VERSION} · ZC Smart Digital · Playvora`),
    h('div.row.end', {}, h('button.primary', { onclick: closeModal }, 'Done')),
  ), { label: 'For grown-ups' });
}

// ------------------------------------------------------------ boot
// ------------------------------------------------------------ break reminder
let playSeconds = 0;
setInterval(() => {
  if (document.hidden || !app.save) return;
  playSeconds += 1;
  const limit = app.save.arcade.reminder * 60;
  if (limit && playSeconds >= limit) {
    playSeconds = 0;
    const el = h('div.break', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Break time' },
      h('div.break-card', {},
        h('div.break-art', { 'aria-hidden': 'true' }, '🧃'),
        h('h2', {}, 'Time for a break, scientist!'),
        h('p', {}, 'Stand up, stretch, look out of the window and have a drink of water. Your lab will be right here.'),
        h('button.primary.big', { 'data-test': 'break-ok', onclick: () => el.remove() }, 'OK!')));
    document.body.append(el);
  }
}, 1000);

async function boot() {
  app.save = migrate(await pv.load());
  setSound(app.save.sound);
  applyCosmetics();
  showHome();
  let tt = 0;
  scene.onBeforeRenderObservable.add(() => {
    if (app.screen !== 'home') {
      if (Math.abs(camera.alpha + Math.PI / 2) > 0.001) camera.alpha += (-Math.PI / 2 - camera.alpha) * 0.1;
      return;
    }
    tt += scene.getEngine().getDeltaTime() / 1000;
    camera.alpha = -Math.PI / 2 + Math.sin(tt * 0.25) * 0.12;
  });
  lab.engine.runRenderLoop(() => scene.render());
  document.body.classList.add('ready');
}
boot();

// Read-only hooks for automated tests.
window.__lab = {
  snapshot: () => JSON.parse(JSON.stringify({ screen: app.screen, kind: app.kind, exp: app.exp, level: app.level, state: app.state, save: app.save, busy: app.busy })),
  instant(on) { scene.__instant = !!on; },
  /** Test hook: make the break reminder fire after `s` more seconds. */
  breakIn(s) { playSeconds = Math.max(0, app.save.arcade.reminder * 60 - s); },
  /** Where a station thing is on screen, in page CSS pixels. */
  screenPos(kind, id) {
    const p = input.toScreen(kind, id);
    if (!p) return null;
    const r = canvas.getBoundingClientRect();
    return { x: p.x + r.left, y: p.y + r.top };
  },
};
