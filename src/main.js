import './style.css';
import { Vector3, Matrix, TransformNode } from './scene/babylon.js';
import { createLab } from './scene/lab.js';
import { STATIONS } from './scene/stations.js';
import { createInteraction } from './scene/interaction.js';
import { LOGIC } from './logic/experiments.js';
import { EXPERIMENTS, SCIENCES, byId } from './data/content.js';
import { migrate, complete, certificates, scoreQuiz, totalStars, allDone } from './logic/progress.js';
import { createPlayvora } from './platform/playvora.js';
import { h, $, stars } from './ui/dom.js';
import { sfx, setSound } from './ui/sound.js';

const VERSION = '0.1.0';
const NAME_KEY = 'little-scientist-lab-3d.name'; // device only, never synced

const canvas = $('#scene');
const lab = createLab(canvas);
const { scene, camera, shadows } = lab;
const pv = createPlayvora();

const app = {
  save: null,
  screen: 'home',
  exp: null, // experiment id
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

// ------------------------------------------------------------ interaction
const input = createInteraction(lab, {
  busy: () => app.busy || app.screen !== 'lab',
  getOptions: () => (app.exp ? LOGIC[app.exp].options(app.state) : { items: [], targets: [], controls: [] }),
  onAction: (a, meta) => act(a, meta),
  onSelect: () => renderTray(),
  onHint: () => toast(LOGIC[app.exp].steps[Math.min(LOGIC[app.exp].step(app.state), LOGIC[app.exp].steps.length - 1)].prompt, 'hint'),
});

async function act(action, meta = {}) {
  if (app.busy || !app.exp) return;
  const L = LOGIC[app.exp];
  const r = L.apply(app.state, action);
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
    if (action.type === 'drop') {
      await Promise.all([playing, input.settle(action.item, app.state)]);
    } else {
      await playing;
    }
    sfx.good();
    toast(r.feedback, 'good');
    app.save = { ...app.save, inProgress: { id: app.exp, state: app.state, phase: 'lab' } };
    await persist();
  } finally {
    app.busy = false;
    renderLab();
  }
  if (L.done(app.state)) {
    await new Promise((res) => setTimeout(res, 1400));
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
  toastTimer = setTimeout(() => el.classList.remove('show'), kind === 'nope' ? 3200 : 4200);
}

// ------------------------------------------------------------ modal
function modal(content, { label = 'Dialog', wide = false, onClose = null } = {}) {
  const root = $('#modal');
  root.replaceChildren(
    h('div.backdrop', { onclick: onClose ? () => { closeModal(); onClose(); } : null }),
    h(`div.card${wide ? '.wide' : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': label }, content),
  );
  root.hidden = false;
  root.querySelector('button, input')?.focus();
}
function closeModal() {
  $('#modal').hidden = true;
  $('#modal').replaceChildren();
}

// ------------------------------------------------------------ home
function showHome() {
  app.screen = 'home';
  leaveStation();
  closeModal();
  $('#tray').hidden = true;
  $('#prompt').hidden = true;
  const s = app.save;
  const certs = certificates(s);
  const ip = s.inProgress;
  $('#hud').replaceChildren(
    h('div.brand', {}, h('span.logo', { 'aria-hidden': 'true' }, '⚗'), h('span', {}, 'Little Scientist Lab')),
    h('div.hud-right', {},
      h('span.total', { 'aria-label': `${totalStars(s)} stars collected` }, `★ ${totalStars(s)} / 18`),
      h('button.ghost', { onclick: showCertificates, 'data-test': 'certs' }, `Certificates (${certs.length})`),
      h('button.ghost.small', { onclick: parentalGate, 'data-test': 'grownups' }, 'Grown-ups'),
    ),
  );
  const home = h('div.home', {},
    h('p.lead', {}, allDone(s) ? 'You finished every experiment. Replay any of them to beat your stars!' : 'Pick an experiment. Finish both in a science to earn its certificate.'),
    h('div.sciences', {}, SCIENCES.map((sc) =>
      h('section.science', { style: { '--c': sc.colour } },
        h('h2', {}, sc.label),
        EXPERIMENTS.filter((e) => e.science === sc.id).map((e) => {
          const done = s.completed[e.id];
          const cont = ip?.id === e.id;
          return h('button.exp', { onclick: () => openExperiment(e.id), 'data-exp': e.id },
            h('span.exp-title', {}, e.title),
            h('span.exp-sum', {}, e.summary),
            h('span.exp-foot', {}, done ? stars(done.stars) : h('span.new', {}, 'New'), h('span.go', {}, cont ? 'Continue' : done ? 'Play again' : 'Start')),
          );
        }),
      ))),
  );
  $('#screen').replaceChildren(home);
  $('#screen').hidden = false;
  setLabels([]);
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

function openExperiment(id) {
  sfx.tap();
  const ip = app.save.inProgress;
  if (ip?.id === id) {
    if (ip.phase === 'quiz') return enterLab(id, ip.state, true);
    return enterLab(id, ip.state);
  }
  showSafety(id);
}

function showSafety(id) {
  const e = byId[id];
  modal(h('div.safety', {},
    h('div.badge', { 'aria-hidden': 'true' }, '🥽'),
    h('h2', {}, 'Safety first'),
    h('p.sub', {}, e.title),
    h('ul', {}, e.safety.map((t) => h('li', {}, t))),
    h('div.row', {},
      h('button.ghost', { onclick: () => { closeModal(); } }, 'Back'),
      h('button.primary', { 'data-test': 'safe', onclick: () => { closeModal(); enterLab(id, LOGIC[id].init()); } }, 'I will be careful'),
    ),
  ), { label: 'Safety first' });
}

function enterLab(id, state, toQuiz = false) {
  leaveStation();
  app.exp = id;
  app.state = state;
  app.root = new TransformNode(`station-${id}`, scene);
  app.station = STATIONS[id](scene, app.root, { shadows });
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
  app.save = { ...app.save, inProgress: { id, state, phase: toQuiz ? 'quiz' : 'lab' } };
  persist();
  if (toQuiz) startQuiz();
}

function renderLab() {
  if (app.screen !== 'lab' && app.screen !== 'quiz') return;
  const e = byId[app.exp];
  const L = LOGIC[app.exp];
  const i = L.step(app.state);
  $('#hud').replaceChildren(
    h('button.ghost', { onclick: showHome, 'aria-label': 'Back to all experiments', 'data-test': 'home' }, '‹ Lab'),
    h('div.title', {}, e.title),
    h('div.hud-right', {}, h('span.steps', {}, i < L.steps.length ? `Step ${i + 1} of ${L.steps.length}` : 'All done!')),
  );
  const p = $('#prompt');
  p.hidden = false;
  p.textContent = i < L.steps.length ? L.steps[i].prompt : 'Great work! Time for a quick quiz.';
  renderTray();
}

function renderTray() {
  const tray = $('#tray');
  if (app.screen !== 'lab') {
    tray.hidden = true;
    return;
  }
  const o = LOGIC[app.exp].options(app.state);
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
    kids.push(h('div.tray-row', { role: 'group', 'aria-label': 'Controls' },
      o.controls.map((c) => h(`button.chip.control${c.pressed ? '.on' : ''}`, {
        'data-control': c.id, disabled: app.busy, 'aria-pressed': c.pressed === undefined ? null : String(!!c.pressed),
        onclick: () => act({ type: 'control', id: c.id }),
      }, c.label))));
  }
  tray.replaceChildren(...kids);
}

// ------------------------------------------------------------ quiz
function startQuiz() {
  app.screen = 'quiz';
  $('#tray').hidden = true;
  app.save = { ...app.save, inProgress: { id: app.exp, state: app.state, phase: 'quiz' } };
  persist();
  const e = byId[app.exp];
  const answers = [];
  const ask = (qi) => {
    const q = e.quiz[qi];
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
      h('p.sub', {}, `${e.title} · Question ${qi + 1} of 3`),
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
  const n = scoreQuiz(e.quiz, answers);
  const before = new Set(certificates(app.save).map((c) => c.id));
  app.save = complete(app.save, e.id, n);
  await persist();
  await pv.unlockAchievement(`done-${e.id}`);
  if (n === 3) await pv.unlockAchievement(`perfect-${e.id}`);
  const fresh = certificates(app.save).filter((c) => !before.has(c.id));
  for (const c of fresh) await pv.unlockAchievement(`certificate-${c.id}`);
  sfx.done();
  modal(h('div.result', {},
    h('h2', {}, n === 3 ? 'Perfect score!' : n === 2 ? 'Great job!' : n === 1 ? 'Good try!' : 'Experiment complete!'),
    h('div.big-stars', {}, stars(n)),
    h('p', {}, `You answered ${n} of 3 questions correctly.`),
    fresh.length ? h('p.new-cert', {}, `New certificate: ${fresh.map((c) => c.title).join(' and ')}!`) : null,
    h('div.row', {},
      h('button.ghost', { onclick: () => { closeModal(); app.save = { ...app.save, inProgress: null }; persist(); showSafety(e.id); } }, 'Try again'),
      fresh.length
        ? h('button.primary', { 'data-test': 'cert-now', onclick: () => { showHome(); showCertificate(fresh[fresh.length - 1]); } }, 'Get my certificate')
        : h('button.primary', { 'data-test': 'to-lab', onclick: showHome }, 'Back to the lab'),
    ),
  ), { label: 'Results' });
}

// ------------------------------------------------------------ certificates
function showCertificates() {
  const list = certificates(app.save);
  modal(h('div.certs', {},
    h('h2', {}, 'Your certificates'),
    list.length
      ? h('div.cert-list', {}, list.map((c) => h('button.chip', { onclick: () => showCertificate(c) }, c.title)))
      : h('p', {}, 'Finish both experiments in a science to earn its certificate. Finish all six to become a Master Scientist.'),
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
    : 'for completing all six experiments in Little Scientist Lab';
  const cert = h('div.certificate', { id: 'printable' },
    h('div.cert-top', {}, 'Certificate of Achievement'),
    h('div.cert-title', {}, c.title),
    h('div.cert-small', {}, 'This is awarded to'),
    shownName,
    h('div.cert-small', {}, what),
    h('div.cert-foot', {}, h('span', {}, date), h('span', {}, `★ ${totalStars(app.save)} stars`)),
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
    h('h3', {}, 'Privacy'),
    h('p', {}, 'Little Scientist Lab has no ads, no accounts, no tracking and no in-app purchases. It collects no personal data. Progress and the name typed on a certificate are stored only on this device.'),
    pv.hosted ? h('p', {}, 'Because this copy runs on Playvora, star progress (not the name) is also saved to the signed-in Playvora account so it follows you between devices.') : null,
    h('h3', {}, 'Real-life experiments'),
    h('p', {}, 'Every experiment can be done at home with kitchen items. Please supervise: the safety card before each one lists what to watch for.'),
    h('h3', {}, 'Progress'),
    h('button.danger', {
      'data-test': 'reset',
      onclick: (ev) => {
        if (ev.currentTarget.dataset.armed) {
          pv.clear();
          writeName('');
          app.save = migrate(null);
          setSound(true);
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
async function boot() {
  app.save = migrate(await pv.load());
  setSound(app.save.sound);
  showHome();
  // A gentle idle sway on the home screen.
  let tt = 0;
  scene.onBeforeRenderObservable.add(() => {
    if (app.screen !== 'home') return;
    tt += scene.getEngine().getDeltaTime() / 1000;
    camera.alpha = -Math.PI / 2 + Math.sin(tt * 0.25) * 0.12;
  });
  scene.onBeforeRenderObservable.add(() => {
    if (app.screen !== 'home' && Math.abs(camera.alpha + Math.PI / 2) > 0.001) camera.alpha += (-Math.PI / 2 - camera.alpha) * 0.1;
  });
  lab.engine.runRenderLoop(() => scene.render());
  document.body.classList.add('ready');
}
boot();

// Read-only hook for automated tests.
window.__lab = {
  snapshot: () => JSON.parse(JSON.stringify({ screen: app.screen, exp: app.exp, state: app.state, save: app.save, busy: app.busy })),
  instant(on) { scene.__instant = !!on; },
  /** Where a station thing is on screen, in page CSS pixels (for tests). */
  screenPos(kind, id) {
    const p = input.toScreen(kind, id);
    if (!p) return null;
    const r = canvas.getBoundingClientRect();
    return { x: p.x + r.left, y: p.y + r.top };
  },

};
