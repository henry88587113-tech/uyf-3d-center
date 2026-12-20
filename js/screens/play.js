// 의왕시청소년수련관 3D 체험관 — 3D 플레이 화면
// 자유 이동(WASD·방향키·바닥 클릭·방향 패드·한국어 음성 이동) + 4개 체험 존 문제 + 스탬프 10개 → EXIT 탈출
import { createEngine, makeTextureLoader, attachOrbit, THREE } from '../three/engine.js?v=20261220-desk3';
import { createCenter } from '../three/center3d.js?v=20261220-desk3';
import { createAvatar } from '../three/avatar.js?v=20261220-desk3';
import { t, getLang, esc } from '../core/i18n.js?v=20261220-desk3';
import { openModal, closeModal, isModalOpen, toast, fmtTime } from '../core/ui.js?v=20261220-desk3';
import { buildRoundPlan } from '../data/questions.js?v=20261220-desk3';
import { ZONES, ZONE_IDS, STAMP_TOTAL, zoneById, STATIONS } from '../data/center.js?v=20261220-desk3';
import * as sfx from '../core/sfx.js?v=20261220-desk3';
import * as store from '../core/store.js?v=20261220-desk3';
import { parseCommands, quickMoveCommands, quickActionCommands, findQuickCommand, DEST } from '../data/move-commands.js?v=20261220-desk3';
import { triggerInstall } from '../core/pwa.js?v=20261220-desk3';
import { reportWebGLError, showWebGLFallback } from '../core/webgl-fallback.js?v=20261220-desk3';

const MOVE_KEY_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const PAD_DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function mountPlay(root, { query = {}, onExit } = {}) {
  let cleanedUp = false;
  let savedName = String(query.name || store.getSavedName() || '').trim().slice(0, 20);
  if (savedName) store.saveName(savedName);

  // ---------- 상태 ----------
  const state = {
    learner: savedName || t('play.guest'),
    score: 0, answers: [], startedAt: Date.now(), finished: false, saved: false,
    zoneStamps: { barista: 0, gym: 0, history: 0, science: 0 },
    zonesDone: new Set(), stamps: 0, seed: (Date.now() % 1000000007) | 0,
  };
  let plans = null;
  let activeZone = null;
  let currentQ = null;
  let pendingZone = query.zone && ZONE_IDS.includes(query.zone) ? query.zone : null;

  function saveProgress() {
    store.saveProgress({
      learner: state.learner, seed: state.seed, stamps: state.stamps,
      zoneStamps: { ...state.zoneStamps }, zonesDone: [...state.zonesDone],
      answers: state.answers, score: state.score, startedAt: new Date(state.startedAt).toISOString(),
      updatedAt: new Date().toISOString(), finished: state.finished,
    });
  }
  function restoreOrInit() {
    const prog = store.getProgress();
    if (prog && prog.learner === state.learner && prog.zoneStamps) {
      state.seed = Number(prog.seed) || state.seed;
      state.stamps = Number(prog.stamps) || 0;
      ZONE_IDS.forEach((id) => { state.zoneStamps[id] = Math.min(zoneById(id).stamps, Number(prog.zoneStamps[id]) || 0); });
      state.zonesDone = new Set((prog.zonesDone || []).filter((id) => ZONE_IDS.includes(id)));
      state.answers = Array.isArray(prog.answers) ? prog.answers : [];
      state.score = Number(prog.score) || 0;
      state.startedAt = prog.startedAt ? new Date(prog.startedAt).getTime() : Date.now();
      state.finished = false; state.saved = false;
    } else {
      state.stamps = 0; state.score = 0; state.answers = []; state.startedAt = Date.now();
      state.zonesDone = new Set();
      ZONE_IDS.forEach((id) => { state.zoneStamps[id] = 0; });
      state.finished = false; state.saved = false;
    }
    plans = buildRoundPlan(ZONES, { seed: state.seed });
  }

  // ---------- 이름 입력 모달 ----------
  function showNameModal() {
    openModal(`
      <div class="name-modal">
        <button class="x" data-close>✕</button>
        <h3>🏛️ ${esc(t('play.nameTitle'))}</h3>
        <p>${esc(t('play.nameSub'))}</p>
        <div class="field"><input id="nm-input" maxlength="20" placeholder="${esc(t('play.namePh'))}" autocomplete="off"></div>
        <div class="mode-pills">
          <button type="button" class="mode-pill on" data-mode="3d">${esc(t('mode.3d'))}</button>
          <button type="button" class="mode-pill" data-mode="quiz">${esc(t('mode.quiz'))}</button>
        </div>
        <button type="button" class="btn btn-blue btn-big" id="nm-go" style="width:100%;margin-top:12px">${esc(t('play.nameGo'))}</button>
      </div>`, {
      onMount: () => {
        const inp = document.querySelector('#nm-input');
        const go = () => {
          const v = inp.value.trim();
          if (!v) { toast(t('play.nameErr')); inp.focus(); return; }
          store.saveName(v); state.learner = v;
          closeModal();
          restoreOrInit(); saveProgress(); startGame(); renderPanel(); updateHud();
        };
        document.querySelector('#nm-go')?.addEventListener('click', go);
        inp?.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
        document.querySelectorAll('.name-modal .mode-pill').forEach((b) => b.addEventListener('click', () => {
          if (b.dataset.mode === 'quiz') { closeModal(); location.hash = '#/play?mode=quiz'; return; }
          document.querySelectorAll('.name-modal .mode-pill').forEach((x) => x.classList.toggle('on', x === b));
        }));
        setTimeout(() => inp && inp.focus(), 60);
      },
    });
  }

  // ---------- DOM ----------
  root.innerHTML = `
  <div class="play-page notranslate" translate="no">
    <div class="play-top">
      <button type="button" class="pt-btn" id="pg-back">${esc(t('play.leave'))}</button>
      <span class="pt-title">🏛️ ${esc(t('play.title'))}</span>
      <span class="pt-pill hide-sm">👤 <b>${esc(state.learner)}</b></span>
      <span class="pt-pill">⭐ <b id="pg-score">0</b></span>
      <span class="pt-pill">🏆 <b id="pg-stamps-top">0/${STAMP_TOTAL}</b></span>
      <span class="pt-pill">⏱ <b id="pg-time">00:00</b></span>
      <span class="spacer"></span>
      <button type="button" class="pt-btn" id="pg-sound">${sfx.isMuted() ? '🔇' : '🔊'}</button>
      <button type="button" class="pt-btn hide-sm" id="pg-install">📲</button>
    </div>
    <div class="play-stage" id="pg-stage">
      <div class="play-canvas-wrap" id="pg-canvas"></div>
      <div class="stamp-bar" id="pg-stamps"></div>
      <div class="exit-hint" id="pg-exit-hint">${esc(t('play.exitLockedBadge'))}</div>
      <div class="move-hint" id="pg-movehint">${esc(t('play.moveHint'))}</div>
      <div class="assistant-bubble hide" id="pg-bubble"></div>
      <button type="button" class="near-prompt" id="pg-near" hidden></button>
      <div class="move-dock" id="pg-movedock">
        <div class="move-pad" id="pg-pad" role="group" aria-label="${esc(t('play.movePad'))}">
          <button type="button" class="mp-btn mp-up" data-dir="up" aria-label="${esc(t('play.moveUp'))}">▲</button>
          <button type="button" class="mp-btn mp-left" data-dir="left" aria-label="${esc(t('play.moveLeft'))}">◀</button>
          <button type="button" class="mp-btn mp-center" data-dir="stop" aria-label="${esc(t('play.moveStop'))}">⏹</button>
          <button type="button" class="mp-btn mp-right" data-dir="right" aria-label="${esc(t('play.moveRight'))}">▶</button>
          <button type="button" class="mp-btn mp-down" data-dir="down" aria-label="${esc(t('play.moveBack'))}">▼</button>
        </div>
      </div>
      <div class="voice-dock" id="pg-voicedock">
        <div class="voice-panel" id="pg-voicepanel" hidden>
          <div class="vp-head">
            <b>🎤 ${esc(t('play.voiceTitle'))}</b>
            <button type="button" class="vp-close" id="pg-voice-close" aria-label="${esc(t('common.close'))}">✕</button>
          </div>
          <div class="vp-ex">${esc(t('play.voiceEx'))}</div>
          <button type="button" class="vp-mic" id="pg-voice-mic">${esc(t('play.voiceMic'))}</button>
          <div class="vp-sub">${esc(t('play.voiceActionLabel'))}</div>
          <div class="vp-chips" id="pg-voice-actions"></div>
          <div class="vp-sub">${esc(t('play.voiceMoveLabel'))}</div>
          <div class="vp-chips" id="pg-voice-moves"></div>
          <div class="vp-heard" id="pg-voice-heard"></div>
        </div>
        <button type="button" class="voice-toggle" id="pg-voice-toggle" aria-expanded="false">🎤 ${esc(t('play.voiceToggle'))}</button>
      </div>
      <div class="stage-toast" id="pg-stagetoast"></div>
    </div>
    <div class="play-panel" id="pg-panel"></div>
  </div>`;

  const stage = root.querySelector('#pg-stage');
  const canvasWrap = root.querySelector('#pg-canvas');
  const panel = root.querySelector('#pg-panel');
  const bubble = root.querySelector('#pg-bubble');
  const stampsEl = root.querySelector('#pg-stamps');
  const exitHint = root.querySelector('#pg-exit-hint');
  const stageToastEl = root.querySelector('#pg-stagetoast');
  const nearEl = root.querySelector('#pg-near');
  const voicePanel = root.querySelector('#pg-voicepanel');
  const voiceToggle = root.querySelector('#pg-voice-toggle');
  const voiceHeardEl = root.querySelector('#pg-voice-heard');
  const voiceMicBtn = root.querySelector('#pg-voice-mic');
  if (window.innerWidth >= 981) panel.classList.add('desktop');

  // ---------- 3D ----------
  let engine;
  try {
    engine = createEngine(canvasWrap);
  } catch (err) {
    // WebGL을 열 수 없는 기기·브라우저: 친절한 안내 + [다시 시도] + [📝 2D 문제 풀이만 바로 열기]
    console.warn('[play 3D]', err && err.message);
    reportWebGLError(err);
    try { closeModal(); } catch (_) {}
    showWebGLFallback(root, { quizHref: '#/play?mode=quiz' });
    return { cleanup: () => {}, debug: window.__uyfPlay = null };
  }
  const tex = makeTextureLoader();
  const center = createCenter(engine.scene, { tex, engine });
  const avatar = createAvatar({});
  engine.scene.add(avatar.root);
  const CAM_AHEAD = 1.4;
  avatar.root.position.set(0, 0, 4.5);
  avatar.root.rotation.y = Math.PI;
  const isSmall = window.innerWidth <= 720;
  const orbit = attachOrbit(engine.camera, engine.renderer.domElement, {
    target: new THREE.Vector3(0, 1.05, 4.5 - CAM_AHEAD), startTheta: 0, startPolar: isSmall ? 1.16 : 1.14,
    startDist: isSmall ? 9.8 : 8.0, minDist: 3.4, maxDist: 13.5, minPolar: 0.62, maxPolar: 1.44,
  });
  const brand = store.getBranding();
  if (brand.logo) center.setBranding(brand.logo);

  // ============================================================
  // 자유 이동 (WASD · 방향키 · 바닥 클릭 · 방향 패드 · 음성)
  // ============================================================
  const move = { keys: new Set(), pad: { x: 0, y: 0, active: false }, walk: null, target: null, moving: false, speed: 3.15 };

  function camBasis() {
    const cam = engine.camera; const tgt = orbit.state.target;
    let fx = tgt.x - cam.position.x, fz = tgt.z - cam.position.z;
    const len = Math.hypot(fx, fz) || 1; fx /= len; fz /= len;
    return { fx, fz, rx: -fz, rz: fx };
  }
  function stopAvatarWalk() { move.moving = false; avatar.setWalking(false); }
  function stopMoving() {
    move.pad.active = false; move.pad.x = 0; move.pad.y = 0;
    move.walk = null; move.target = null;
    if (avatar.moveActive) avatar.cancelMove();
    stopAvatarWalk();
  }
  function walkTarget(x, z, onDone = null) {
    move.walk = null;
    if (avatar.moveActive) avatar.cancelMove();
    move.target = { x, z, onDone, stuck: 0 };
  }
  function startDirWalk(ix, iz, dist = 2.8, onDone = null) {
    const b = camBasis();
    let wx = b.rx * ix + b.fx * iz, wz = b.rz * ix + b.fz * iz;
    const l = Math.hypot(wx, wz) || 1;
    move.target = null;
    if (avatar.moveActive) avatar.cancelMove();
    move.walk = { dirX: wx / l, dirZ: wz / l, distLeft: dist, onDone };
  }
  let lastMoveTs = 0;
  function applyMove(wx, wz, step, rdt) {
    const len = Math.hypot(wx, wz) || 1; wx /= len; wz /= len;
    const cur = avatar.root.position;
    const nx = cur.x + wx * step, nz = cur.z + wz * step;
    const c = center.collide(nx, nz, cur.x, cur.z);
    const moved = Math.hypot(c.x - cur.x, c.z - cur.z);
    avatar.root.position.x = c.x; avatar.root.position.z = c.z;
    avatar.faceDir(Math.atan2(wx, wz), Math.min(1, rdt * 12));
    avatar.setWalking(true);
    move.moving = true;
    return moved;
  }
  function updateMove(dt) {
    if (cleanedUp) return;
    const nowTs = performance.now();
    const rdt = lastMoveTs ? Math.min(0.3, (nowTs - lastMoveTs) / 1000) : dt;
    lastMoveTs = nowTs;
    const k = move.keys;
    let ix = 0, iz = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) iz += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) iz -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) ix += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) ix -= 1;
    if (move.pad.active) { ix += move.pad.x; iz += move.pad.y; }
    const step = move.speed * rdt;
    let moved = false;
    if (ix !== 0 || iz !== 0) {
      if (move.walk || move.target) { move.walk = null; move.target = null; }
      if (cmdBusy) cancelCommands();
      if (avatar.moveActive) avatar.cancelMove();
      const b = camBasis();
      const wx = b.rx * ix + b.fx * iz, wz = b.rz * ix + b.fz * iz;
      applyMove(wx, wz, step, rdt); moved = true;
    } else if (move.walk) {
      if (avatar.moveActive) avatar.cancelMove();
      const w = move.walk; const s = Math.min(w.distLeft, step); w.distLeft -= s;
      applyMove(w.dirX, w.dirZ, s, rdt); moved = true;
      if (w.distLeft <= 0.001) { const cb = w.onDone; move.walk = null; stopAvatarWalk(); if (cb) cb(); }
    } else if (move.target) {
      if (avatar.moveActive) avatar.cancelMove();
      const tg = move.target; const cur = avatar.root.position;
      const dx = tg.x - cur.x, dz = tg.z - cur.z; const d = Math.hypot(dx, dz);
      if (d <= Math.max(0.14, step)) {
        const c = center.collide(tg.x, tg.z, cur.x, cur.z);
        avatar.root.position.x = c.x; avatar.root.position.z = c.z;
        const cb = tg.onDone; move.target = null; stopAvatarWalk(); if (cb) cb();
      } else {
        const mv = applyMove(dx / d, dz / d, step, rdt);
        if (mv < step * 0.25) tg.stuck += rdt; else tg.stuck = Math.max(0, tg.stuck - rdt * 0.6);
        if (tg.stuck > 1.3) { const cb = tg.onDone; move.target = null; stopAvatarWalk(); if (cb) cb(); }
        moved = true;
      }
    }
    if (!moved && move.moving) stopAvatarWalk();
  }

  function isTypingTarget(el) {
    if (!el) return false;
    const tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }
  function onKeyDown(e) {
    if (cleanedUp) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTypingTarget(e.target)) return;
    if (!MOVE_KEY_CODES.has(e.code)) return;
    move.keys.add(e.code);
    if (e.code.startsWith('Arrow')) e.preventDefault();
  }
  function onKeyUp(e) { move.keys.delete(e.code); }
  function onWindowBlur() { move.keys.clear(); releasePad(); }
  function releasePad() { move.pad.active = false; move.pad.x = 0; move.pad.y = 0; root.querySelectorAll('.mp-btn.active').forEach((b) => b.classList.remove('active')); }
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', onWindowBlur);

  // 화면 위 방향 패드 (꾹 누르면 계속 · 톡 누르면 한 걸음)
  let padHold = null;
  root.querySelectorAll('#pg-pad .mp-btn').forEach((btn) => {
    const dir = btn.dataset.dir;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (dir === 'stop') { stopMoving(); if (cmdBusy) cancelCommands(); btn.classList.add('active'); return; }
      const v = PAD_DIRS[dir]; if (!v) return;
      if (cmdBusy) cancelCommands();
      if (move.walk || move.target) { move.walk = null; move.target = null; }
      move.pad.x = v[0]; move.pad.y = v[1]; move.pad.active = true;
      padHold = { dir, startT: performance.now() };
      btn.classList.add('active');
    });
    const end = () => {
      btn.classList.remove('active');
      if (dir === 'stop' || !padHold || padHold.dir !== dir) return;
      const held = performance.now() - padHold.startT; padHold = null;
      move.pad.active = false; move.pad.x = 0; move.pad.y = 0;
      if (held < 190) { const v = PAD_DIRS[dir]; if (v) startDirWalk(v[0], v[1], 1.2); }
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', () => { btn.classList.remove('active'); if (padHold && padHold.dir === dir) { padHold = null; releasePad(); } });
    btn.addEventListener('pointerleave', () => { if (padHold && padHold.dir === dir) { padHold = null; releasePad(); } });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // 바닥·키오스크·EXIT 클릭 (레이캐스트)
  let downPt = null;
  const dom = engine.renderer.domElement;
  dom.addEventListener('pointerdown', (e) => { downPt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  dom.addEventListener('pointerup', (e) => {
    if (!downPt) return;
    const moved = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
    const dt = performance.now() - downPt.t; downPt = null;
    if (moved > 9 || dt > 650) return;
    if (isModalOpen()) return;
    const hit = center.pick(e.clientX, e.clientY, engine.camera);
    if (!hit) return;
    if (hit.kind === 'zone') { visitZone(hit.id); }
    else if (hit.kind === 'exit') { visitExit(); }
    else if (hit.kind === 'floor') {
      if (cmdBusy) cancelCommands();
      move.walk = null; move.keys.clear();
      walkTarget(hit.x, hit.z);
    }
  });

  // ============================================================
  // 음성 이동 · 동작 명령
  // ============================================================
  const cmdQueue = [];
  let cmdBusy = false;
  let cmdRecog = null, cmdListening = false;

  function setVoicePanel(open) {
    voicePanel.hidden = !open;
    voiceToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    voiceToggle.classList.toggle('on', open);
  }
  voiceToggle.addEventListener('click', () => setVoicePanel(voicePanel.hidden));
  root.querySelector('#pg-voice-close').addEventListener('click', () => setVoicePanel(false));

  function renderVoiceChips() {
    root.querySelector('#pg-voice-moves').innerHTML = quickMoveCommands()
      .map((c) => `<button type="button" class="vp-chip ${c.kind === 'stop' ? 'stop' : ''}" data-cmd="${esc(c.id)}">${esc(c.chip)}</button>`).join('');
    root.querySelector('#pg-voice-actions').innerHTML = quickActionCommands()
      .map((c) => `<button type="button" class="vp-chip action" data-cmd="${esc(c.id)}">${esc(c.chip)}</button>`).join('');
    root.querySelectorAll('.vp-chip').forEach((b) => b.addEventListener('click', () => {
      const cmd = findQuickCommand(b.dataset.cmd); if (!cmd) return;
      if (voiceHeardEl) voiceHeardEl.textContent = `👉 ${cmd.label}`;
      cancelCommands(); stopMoving();
      if (cmd.kind === 'stop') { setBubble(`⏹️ ${t('play.cmdStop')}`); return; }
      runCommands([cmd]);
    }));
  }
  renderVoiceChips();

  function cancelCommands() { cmdQueue.length = 0; cmdBusy = false; }
  function runCommands(cmds) {
    if (!cmds || !cmds.length) return;
    if (cmds[0].kind === 'stop') {
      cancelCommands(); stopMoving(); setBubble(`⏹️ ${t('play.cmdStop')}`);
      if (cmds.length > 1) { cmds.slice(1).forEach((c) => cmdQueue.push(c)); nextCommand(); }
      return;
    }
    cmds.forEach((c) => cmdQueue.push(c));
    if (!cmdBusy) nextCommand();
  }
  function nextCommand() {
    if (cleanedUp) { cancelCommands(); return; }
    const cmd = cmdQueue.shift();
    if (!cmd) { cmdBusy = false; return; }
    cmdBusy = true;
    const done = (delay = 0) => { setTimeout(() => { if (!cleanedUp) nextCommand(); }, delay); };
    if (cmd.kind === 'walk') {
      setBubble(`👣 ${cmd.label}`);
      startDirWalk(cmd.vec[0], cmd.vec[1], 2.8, () => done(60));
    } else if (cmd.kind === 'goto') {
      const d = DEST[cmd.dest]; if (!d) { done(0); return; }
      if (cmd.dest === 'exit' && state.stamps < STAMP_TOTAL) {
        toast(t('play.exitLockedToast', { n: state.stamps }));
        setBubble(t('play.descExitLocked', { n: STAMP_TOTAL - state.stamps, have: state.stamps }));
        done(200); return;
      }
      setBubble(`${d.emoji} ${t('play.cmdGoing')} ${d.label}`);
      if (cmd.dest === 'exit') {
        walkTarget(d.x, d.z, () => { setBubble(t('play.exitArrive')); done(80); setTimeout(() => { if (!cleanedUp && !state.finished) escapeRun(); }, 280); });
      } else if (ZONE_IDS.includes(cmd.dest)) {
        walkTarget(d.x, d.z, () => {
          if (state.zonesDone.has(cmd.dest)) { setBubble(t('play.alreadyDone')); done(120); }
          else { setBubble(t('play.zoneArrive', { name: zoneById(cmd.dest).ko })); done(60); openZone(cmd.dest); }
        });
      } else {
        walkTarget(d.x, d.z, () => done(80));
      }
    } else if (cmd.kind === 'stop') {
      stopMoving(); setBubble(`⏹️ ${t('play.cmdStop')}`); done(120);
    } else if (cmd.kind === 'quiz') {
      const z = recommendedZone();
      if (!z) { setBubble(t('play.descExit')); done(120); return; }
      openZone(z.id); done(400);
    } else if (cmd.kind === 'action') {
      doCommandAction(cmd); done(480);
    } else done(0);
  }
  function doCommandAction(cmd) {
    stopMoving();
    avatar.play(cmd.anim);
    setBubble(`${cmd.emoji} ${cmd.ko}`);
    sfx.sfxTap();
    if (cmd.actionId === 'wave') toast(t('voice.waved'));
    else if (cmd.actionId === 'sit') toast(t('voice.sat'));
    else if (cmd.actionId === 'stand') toast(t('voice.stood'));
    else if (cmd.actionId === 'greet') toast(t('voice.bowed'));
    else if (cmd.actionId === 'cheer') toast(t('voice.cheered'));
  }

  function handleCommandHeard(alts) {
    const list = (Array.isArray(alts) ? alts : [alts]).filter(Boolean).map(String);
    const text = list[0] || '';
    if (voiceHeardEl) voiceHeardEl.textContent = text ? t('play.voiceHeard', { text }) : '';
    if (!list.length) return;
    for (const alt of list) {
      const cmds = parseCommands(alt);
      if (cmds.length) { runCommands(cmds); return; }
    }
    setBubble(`${t('play.cmdUnknown')}${text ? ` (${text})` : ''}`);
    toast(t('voice.unknown'), 2600);
  }
  function stopCmdListenUI() { cmdListening = false; voiceMicBtn.classList.remove('listening'); voiceMicBtn.textContent = t('play.voiceMic'); }
  voiceMicBtn.addEventListener('click', () => {
    if (cmdListening) { try { cmdRecog && cmdRecog.stop(); } catch (_) {} stopCmdListenUI(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast(t('voice.unsupported'), 2800); return; }
    try { cmdRecog = new SR(); } catch (_) { toast(t('voice.unsupported'), 2800); return; }
    cmdRecog.lang = 'ko-KR'; cmdRecog.interimResults = false; cmdRecog.maxAlternatives = 3; cmdRecog.continuous = false;
    cmdRecog.onstart = () => { cmdListening = true; voiceMicBtn.classList.add('listening'); voiceMicBtn.textContent = t('voice.listening'); avatar.play('listen'); };
    cmdRecog.onresult = (ev) => {
      const alts = [];
      for (let i = 0; i < ev.results.length; i++) for (let j = 0; j < ev.results[i].length; j++) alts.push(ev.results[i][j].transcript);
      if (!alts.length) { toast(t('voice.none')); return; }
      handleCommandHeard(alts);
    };
    cmdRecog.onerror = (e) => {
      stopCmdListenUI();
      const err = e && e.error ? e.error : 'error';
      if (err === 'not-allowed' || err === 'service-not-allowed') toast(t('voice.denied'), 3000);
      else if (err === 'no-speech') toast(t('voice.none'));
    };
    cmdRecog.onend = () => { stopCmdListenUI(); if (avatar.animName === 'listen') avatar.stop(); };
    try { cmdRecog.start(); } catch (_) { toast(t('voice.denied'), 2600); }
  });

  // ============================================================
  // HUD · 패널
  // ============================================================
  function setBubble(txt) { bubble.textContent = txt; bubble.classList.remove('hide'); }
  function hideBubble() { bubble.classList.add('hide'); }
  function stageToast(txt, ms = 1700) {
    stageToastEl.textContent = txt; stageToastEl.classList.add('on');
    clearTimeout(stageToast._t); stageToast._t = setTimeout(() => stageToastEl.classList.remove('on'), ms);
  }
  function burst(emoji) {
    for (let i = 0; i < 6; i++) {
      const el = document.createElement('div'); el.className = 'emoji-burst'; el.textContent = emoji;
      el.style.left = `${30 + Math.random() * 40}%`; el.style.top = `${34 + Math.random() * 24}%`; el.style.animationDelay = `${i * 0.07}s`;
      stage.appendChild(el); setTimeout(() => el.remove(), 1900);
    }
  }
  function syncCenter() {
    ZONES.forEach((z) => center.setZoneState(z.id, { done: state.zonesDone.has(z.id), have: state.zoneStamps[z.id], goal: z.stamps }));
    center.setExitOpen(state.stamps >= STAMP_TOTAL);
  }
  function updateHud() {
    const sc = root.querySelector('#pg-score'); if (sc) sc.textContent = String(state.score);
    const st = root.querySelector('#pg-stamps-top'); if (st) st.textContent = `${state.stamps}/${STAMP_TOTAL}`;
    if (stampsEl) {
      stampsEl.innerHTML = ZONES.map((z) => {
        const have = state.zoneStamps[z.id]; const done = state.zonesDone.has(z.id);
        return Array.from({ length: z.stamps }, (_, i) => `<span class="stamp-slot ${i < have ? 'on' : ''} ${done ? 'done' : ''}" style="--zc:${z.color}" data-zone="${z.id}" title="${esc(z.short)} ${i + 1}/${z.stamps}">${i < have ? z.emoji : '☆'}</span>`).join('');
      }).join('');
    }
    if (state.stamps >= STAMP_TOTAL) { exitHint.textContent = t('play.exitOpenBadge'); exitHint.classList.add('open'); }
    else { exitHint.textContent = t('play.exitLockedBadge'); exitHint.classList.remove('open'); }
    exitHint.style.setProperty('--stamp-pct', `${Math.round((state.stamps / STAMP_TOTAL) * 100)}%`);
  }

  function recommendedZone() {
    if (state.stamps >= STAMP_TOTAL) return null;
    const p = avatar.root.position;
    let best = null, bd = 1e9;
    ZONES.forEach((z) => {
      if (state.zonesDone.has(z.id)) return;
      const d = Math.hypot(p.x - STATIONS[z.id].x, p.z - STATIONS[z.id].z);
      if (d < bd) { bd = d; best = z; }
    });
    return best;
  }

  function renderPanel() {
    if (!panel) return;
    const rec = recommendedZone();
    const allDone = state.stamps >= STAMP_TOTAL;
    let obj;
    if (allDone) {
      obj = { kind: 'exit', emoji: '🚪', title: t('play.actExit'), sub: t('play.descExit'), label: t('play.actExit'), act: () => visitExit() };
    } else if (rec) {
      const have = state.zoneStamps[rec.id]; const left = rec.stamps - have;
      obj = {
        kind: 'zone', emoji: rec.emoji, title: t(rec.key),
        sub: `${t(rec.descKey)} ${t('play.descZone', { name: rec.ko, have, goal: rec.stamps })}`,
        label: t('play.actZoneQuiz', { name: rec.ko, n: left }),
        act: () => visitZone(rec.id),
      };
    } else {
      obj = { kind: 'exit', emoji: '🚪', title: t('play.actExit'), sub: t('play.descExit'), label: t('play.actExit'), act: () => visitExit() };
    }
    panel.innerHTML = `
      <div class="pp-head">
        <span class="pp-step">🏛️ ${esc(t('brand.sub').split('·')[0].trim())}</span>
        <span class="pp-emoji">${obj.emoji}</span>
      </div>
      <div class="pp-title">${esc(obj.title)}</div>
      <div class="pp-sub">${esc(obj.sub)}</div>
      <button type="button" class="btn btn-amber btn-big main-action" id="pg-main">${esc(obj.label)}</button>
      <div class="class-list">
        ${ZONES.map((z) => {
          const have = state.zoneStamps[z.id]; const done = state.zonesDone.has(z.id);
          const isNow = rec && rec.id === z.id;
          const st = done ? 'done' : isNow ? 'now' : 'open';
          const icon = done ? '✅' : isNow ? '▶' : (have ? '▶' : '🔑');
          return `<button type="button" class="class-row ${st}" data-zone="${z.id}" style="--zc:${z.color}">
            <span class="cr-code">${z.emoji}</span>
            <span class="cr-name">${esc(t(z.key))} <small>${have}/${z.stamps}</small></span>
            <span class="cr-st">${icon}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="pp-progress"><i style="width:${Math.round((state.stamps / STAMP_TOTAL) * 100)}%"></i></div>
      <div class="pp-hint">${esc(t('play.stampBadge', { n: state.stamps }))} · ${esc(t('play.keyHint'))}</div>`;
    panel.querySelector('#pg-main')?.addEventListener('click', () => { sfx.sfxTap(); obj.act(); });
    panel.querySelectorAll('.class-row').forEach((b) => b.addEventListener('click', () => {
      sfx.sfxTap();
      const zid = b.dataset.zone;
      if (state.zonesDone.has(zid)) { toast(t('play.alreadyDone')); return; }
      visitZone(zid);
    }));
    updateHud();
  }

  // ---------- 근처 상호작용 프롬프트 ----------
  let nearKey = '';
  function updateNear() {
    const p = avatar.root.position;
    let best = null, bd = 2.1;
    ZONE_IDS.forEach((id) => {
      if (state.zonesDone.has(id)) return;
      const s = STATIONS[id]; const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < bd) { bd = d; best = { kind: 'zone', id }; }
    });
    const es = STATIONS.exit; const de = Math.hypot(p.x - es.x, p.z - es.z);
    if (de < 2.4 && (best === null || de < bd)) { best = { kind: 'exit' }; bd = de; }
    const key = best ? (best.kind === 'zone' ? `z:${best.id}:${state.zonesDone.has(best.id)}` : `exit:${state.stamps >= STAMP_TOTAL}`) : '';
    if (key === nearKey) return;
    nearKey = key;
    if (!best) { nearEl.hidden = true; nearEl.classList.remove('on'); return; }
    nearEl.hidden = false; nearEl.classList.add('on');
    if (best.kind === 'zone') {
      const z = zoneById(best.id);
      nearEl.textContent = t('play.nearZone', { name: z.ko });
      nearEl.dataset.kind = 'zone'; nearEl.dataset.id = best.id;
    } else {
      nearEl.textContent = state.stamps >= STAMP_TOTAL ? t('play.nearExitOpen') : t('play.nearExitLocked', { n: state.stamps });
      nearEl.dataset.kind = 'exit'; nearEl.dataset.id = '';
    }
  }
  nearEl.addEventListener('click', () => {
    sfx.sfxTap();
    if (nearEl.dataset.kind === 'zone') { const id = nearEl.dataset.id; if (state.zonesDone.has(id)) { toast(t('play.alreadyDone')); return; } openZone(id); }
    else visitExit();
  });

  // ============================================================
  // 체험 존 방문 · 문제 풀이
  // ============================================================
  function visitZone(id) {
    const z = zoneById(id); if (!z) return;
    if (state.zonesDone.has(id)) { toast(t('play.alreadyDone')); return; }
    const s = STATIONS[id]; const p = avatar.root.position;
    if (Math.hypot(p.x - s.x, p.z - s.z) < 1.35) { openZone(id); return; }
    if (cmdBusy) cancelCommands();
    setBubble(`👣 ${t('play.cmdGoing')} ${z.ko}`);
    walkTarget(s.x, s.z, () => { setBubble(t('play.zoneArrive', { name: z.ko })); openZone(id); });
  }

  function openZone(id) {
    const z = zoneById(id); if (!z) return;
    if (state.zonesDone.has(id)) { toast(t('play.alreadyDone')); return; }
    if (!plans) restoreOrInit();
    activeZone = id;
    const goal = z.stamps;
    // 키오스크 쪽 바라보기
    const kd = center.zoneDir[id]; if (kd) avatar.faceTo(kd.kiosk.position.x, kd.kiosk.position.z, true);
    let recorded = false; let solved = false;
    const dotsHtml = () => {
      const now = state.zoneStamps[id];
      return `<div class="quiz-dots">${Array.from({ length: goal }, (_, i) => `<span class="qdot ${i < now ? 'ok' : (i === now ? 'on' : '')}"></span>`).join('')}</div>`;
    };
    openModal(`<button type="button" class="x" data-close aria-label="${esc(t('common.close'))}">✕</button><div class="quiz-inner" id="quiz-inner"></div>`, {
      cls: 'quiz-modal', onMount: () => paintQ(),
    });
    document.querySelector('#modal-root .x')?.addEventListener('click', () => { activeZone = null; });

    function paintQ() {
      const inner = document.querySelector('#quiz-inner'); if (!inner) return;
      const now = state.zoneStamps[id];
      if (now >= goal) { paintZoneFinish(); return; }
      const q = plans[id][now % plans[id].length];
      recorded = false; solved = false;
      inner.innerHTML = `
        <div class="quiz-head">
          <h3>${z.emoji} ${esc(t('play.quizTitle', { name: z.ko }))}</h3>
          ${dotsHtml()}
        </div>
        <div style="margin-top:8px">
          <span class="quiz-subject" style="background:${z.color}">${esc(t(z.key))}</span>
          <span class="quiz-grade">${esc(t('home.stamps', { n: goal }))} · ${now + 1} / ${goal}</span>
        </div>
        <div class="quiz-q" id="quiz-q">${esc(q.q)}</div>
        <div class="quiz-opts" id="quiz-opts">
          ${q.options.map((o, i) => `<button type="button" class="quiz-opt" data-i="${i}"><span class="num">${i + 1}</span><span>${esc(o)}</span></button>`).join('')}
        </div>
        <div class="quiz-feedback" id="quiz-fb"></div>
        <div class="quiz-explain hidden" id="quiz-ex"></div>
        <div id="quiz-next-slot"></div>`;
      inner.querySelectorAll('.quiz-opt').forEach((b) => b.addEventListener('click', () => answer(q, Number(b.dataset.i))));
      currentQ = { id: q.id, zone: id, answer: q.answer, q: q.q, options: q.options };
    }

    function answer(q, choice) {
      const opts = [...document.querySelectorAll('#quiz-opts .quiz-opt')];
      const btn = opts[choice]; if (!btn || btn.disabled) return;
      const ok = choice === q.answer;
      if (!recorded) {
        recorded = true;
        state.answers.push({ qid: q.id, zone: id, correct: ok });
      }
      const fb = document.querySelector('#quiz-fb'); const ex = document.querySelector('#quiz-ex');
      if (ok) {
        if (solved) return; solved = true;
        opts.forEach((b, i) => { b.disabled = true; if (i === q.answer) b.classList.add('correct'); });
        fb.textContent = t('play.correct'); fb.className = 'quiz-feedback ok'; sfx.sfxCorrect();
        ex.innerHTML = `<b>💡 ${esc(t('play.explain'))}:</b> ${esc(q.explain)}`; ex.classList.remove('hidden');
        state.zoneStamps[id] += 1; state.stamps += 1; state.score += 10;
        const zDone = state.zoneStamps[id] >= goal;
        if (zDone) state.zonesDone.add(id);
        saveProgress(); syncCenter(); updateHud(); renderPanel();
        if (zDone) sfx.sfxDoor(); else sfx.sfxStamp();
        const msg = zDone ? t('play.zoneDoneToast', { name: z.ko }) : t('play.stampToast', { n: state.stamps });
        stageToast(msg, 1900); toast(msg);
        const dots = document.querySelector('.quiz-dots'); if (dots) dots.outerHTML = dotsHtml();
        if (state.stamps >= STAMP_TOTAL) {
          sfx.sfxDoor();
          setTimeout(() => {
            if (cleanedUp) return;
            toast(t('play.exitToast'), 3000); setBubble(t('play.descExit'));
          }, 700);
        }
        const slot = document.querySelector('#quiz-next-slot');
        if (zDone) { paintZoneFinish(); }
        else {
          slot.innerHTML = `<button type="button" class="btn btn-blue btn-big quiz-next" id="quiz-next-btn">${esc(t('play.next'))}</button>`;
          slot.querySelector('#quiz-next-btn').addEventListener('click', () => paintQ());
        }
      } else {
        btn.disabled = true; btn.classList.add('wrong');
        fb.textContent = t('play.wrong'); fb.className = 'quiz-feedback no'; sfx.sfxWrong();
        ex.innerHTML = `<b>💡 ${esc(t('play.explain'))}:</b> ${esc(q.explain)}`; ex.classList.remove('hidden');
        saveProgress();
      }
    }

    function paintZoneFinish() {
      const inner = document.querySelector('#quiz-inner'); if (!inner) return;
      const allDone = state.stamps >= STAMP_TOTAL;
      inner.innerHTML = `
        <div class="quiz-result zone-finish">
          <div class="big">🏆</div>
          <h2>${esc(t('play.zoneFinish'))}</h2>
          <p>${esc(t('play.zoneFinishSub', { name: z.ko, goal }))}</p>
          <div class="complete-stats">
            <div class="cstat"><b>${state.zoneStamps[id]} / ${goal}</b><span>${esc(t('home.stamps', { n: goal }))}</span></div>
            <div class="cstat"><b>${state.stamps} / ${STAMP_TOTAL}</b><span>${esc(t('play.stampBadge', { n: state.stamps }).split(' ')[0])}</span></div>
            <div class="cstat"><b>${state.score}</b><span>${esc(t('play.score'))}</span></div>
          </div>
          <button type="button" class="btn ${allDone ? 'btn-green' : 'btn-blue'} btn-big" id="quiz-next-btn" style="width:100%">${esc(allDone ? t('play.actExit') : t('play.zoneFinishBtn'))}</button>
        </div>`;
      inner.querySelector('#quiz-next-btn').addEventListener('click', () => {
        closeModal(); activeZone = null;
        if (allDone) { setBubble(t('play.descExit')); toast(t('play.exitToast'), 2800); }
        renderPanel();
      });
    }
  }

  // ---------- EXIT 탈출 ----------
  function visitExit() {
    if (state.stamps < STAMP_TOTAL) {
      toast(t('play.exitLockedToast', { n: state.stamps }));
      setBubble(t('play.descExitLocked', { n: STAMP_TOTAL - state.stamps, have: state.stamps }));
      return;
    }
    const s = STATIONS.exit; const p = avatar.root.position;
    if (Math.hypot(p.x - s.x, p.z - s.z) < 1.7) { escapeRun(); return; }
    if (cmdBusy) cancelCommands();
    setBubble(`${t('play.cmdGoing')} 🚪 EXIT`);
    walkTarget(s.x, s.z, () => {
      setBubble(t('play.exitArrive'));
      setTimeout(() => { if (!cleanedUp && !state.finished) escapeRun(); }, 260);
    });
  }
  function escapeRun() {
    if (state.finished) return;
    state.finished = true;
    sfx.sfxFanfare(); avatar.play('celebrate');
    burst('🎉'); burst('🏁'); burst('✨'); burst('⭐');
    savePlayRecord(true);
    updateHud(); renderPanel();
    showComplete();
  }
  function savePlayRecord(completed) {
    if (state.saved) return null;
    state.saved = true;
    const endAt = Date.now();
    const total = state.answers.length;
    const correct = state.answers.filter((a) => a.correct).length;
    const play = {
      id: 'p' + endAt.toString(36) + Math.floor(Math.random() * 99), learner: state.learner, grade: '', mode: '3d',
      stamps: state.stamps, stampsTotal: STAMP_TOTAL, zonesDone: [...state.zonesDone], score: state.score,
      correct, total, durationMs: Math.max(0, endAt - state.startedAt), completed: !!completed,
      startedAt: new Date(state.startedAt).toISOString(), endedAt: new Date(endAt).toISOString(), answers: state.answers,
    };
    store.savePlay(play);
    return play;
  }

  function showComplete() {
    const total = state.answers.length;
    const correct = state.answers.filter((a) => a.correct).length;
    const acc = total ? Math.round((correct / total) * 100) : 0;
    const dur = Date.now() - state.startedAt;
    const byZone = ZONES.map((z) => {
      const arr = state.answers.filter((a) => a.zone === z.id);
      const c = arr.filter((a) => a.correct).length;
      return { zone: z, correct: c, total: arr.length, pct: arr.length ? Math.round((c / arr.length) * 100) : 0 };
    });
    const weak = byZone.filter((s) => s.total > 0 && s.pct < 70).sort((a, b) => a.pct - b.pct);
    const strong = byZone.filter((s) => s.total > 0 && s.pct >= 85).sort((a, b) => b.pct - a.pct);
    const barRow = (s) => `<div class="cbar-row"><span class="lb">${s.zone.emoji} ${esc(s.zone.short)}</span><span class="bar"><i style="width:${s.pct}%;background:${s.pct >= 70 ? 'linear-gradient(90deg,#52dfa1,#16a566)' : 'linear-gradient(90deg,#ffb07a,#e2564a)'}"></i></span><span>${s.pct}%</span></div>`;
    openModal(`
      <div class="quiz-result">
        <button class="x" data-close>✕</button>
        <div class="big">🎉</div>
        <h2>${esc(t('play.completeTitle'))}</h2>
        <p>${esc(t('play.completeSub'))}</p>
        <div class="complete-stats">
          <div class="cstat"><b>${fmtTime(dur)}</b><span>${esc(t('play.completeTime'))}</span></div>
          <div class="cstat"><b>${state.score}</b><span>${esc(t('play.completeScore'))}</span></div>
          <div class="cstat"><b>${acc}%</b><span>${esc(t('play.completeAcc'))}</span></div>
        </div>
        <div class="cbars">
          <div style="font-weight:900;color:var(--navy);margin-top:6px">${esc(t('play.zoneStatsTitle'))}</div>
          ${byZone.map(barRow).join('')}
          ${weak.length ? `<div style="font-weight:900;color:#b02a1f;margin-top:8px">${esc(t('admin.weakTitle'))}: ${weak.map((s) => `${esc(s.zone.short)} ${s.pct}%`).join(', ')}</div>` : `<div style="font-size:13px;color:#0c7a4c;font-weight:900;margin-top:8px">${esc(t('play.completeNone'))}</div>`}
          ${strong.length ? `<div style="font-weight:900;color:#0c7a4c;margin-top:6px">${esc(t('play.strongTitle'))}: ${strong.map((s) => `${esc(s.zone.short)} ${s.pct}%`).join(', ')}</div>` : ''}
        </div>
        <div class="row" style="justify-content:center;margin-top:14px">
          <button type="button" class="btn btn-amber" id="pg-again">${esc(t('play.again'))}</button>
          <a class="btn btn-white" href="#/admin" id="pg-goadmin">${esc(t('play.goAdmin'))}</a>
          <button type="button" class="btn btn-ghost" id="pg-gohome">${esc(t('play.goHome'))}</button>
        </div>
      </div>`, {
      onMount: () => {
        document.querySelector('#pg-again')?.addEventListener('click', () => { closeModal(); store.clearProgress(); location.hash = '#/'; location.reload(); });
        document.querySelector('#pg-gohome')?.addEventListener('click', () => { closeModal(); leave(); });
      },
    });
  }

  // ---------- 나가기 ----------
  function leave() {
    if (!state.saved && state.answers.length > 0 && !state.finished) savePlayRecord(false);
    cleanup();
    if (onExit) onExit(); else location.hash = '#/';
  }
  root.querySelector('#pg-back')?.addEventListener('click', leave);
  root.querySelector('#pg-sound')?.addEventListener('click', (e) => { sfx.setMuted(!sfx.isMuted()); e.currentTarget.textContent = sfx.isMuted() ? '🔇' : '🔊'; });
  root.querySelector('#pg-install')?.addEventListener('click', () => triggerInstall());

  const timerId = setInterval(() => {
    if (cleanedUp) return;
    const el = root.querySelector('#pg-time'); if (el) el.textContent = fmtTime(Date.now() - state.startedAt);
  }, 500);

  // ---------- 카메라 추적 ----------
  const _tv = new THREE.Vector3();
  function updateCamera(dt) {
    const ap = avatar.root.position;
    _tv.set(ap.x, 1.05, ap.z - CAM_AHEAD);
    orbit.state.target.lerp(_tv, Math.min(1, dt * 3.4));
    orbit.apply();
    const cam = engine.camera;
    cam.position.x = clamp(cam.position.x, -14.4, 14.4);
    cam.position.z = clamp(cam.position.z, -10.4, 10.4);
    cam.position.y = clamp(cam.position.y, 1.2, 6.2);
    cam.lookAt(orbit.state.target);
  }

  // ---------- 엔진 루프 ----------
  let nearAcc = 0;
  engine.onUpdate((dt, tt, realDt) => {
    if (cleanedUp) return;
    updateMove(dt);
    avatar.update(dt, tt, realDt);
    center.update(dt, tt);
    updateCamera(dt);
    nearAcc += dt; if (nearAcc > 0.12) { nearAcc = 0; updateNear(); }
  });

  // 느린 기기 자동 품질 조정
  setTimeout(() => { if (!cleanedUp && engine.fps < 24) engine.setLowQuality(true); }, 3500);
  setTimeout(() => { if (!cleanedUp && engine.fps < 12) engine.setLowQuality(true); }, 7500);

  // ---------- 시작 ----------
  function startGame() {
    restoreOrInit();
    saveProgress();
    syncCenter(); updateHud(); renderPanel();
    avatar.root.position.set(0, 0, 4.5);
    avatar.root.rotation.y = Math.PI;
    orbit.state.theta = 0; orbit.state.phi = isSmall ? 1.16 : 1.14; orbit.state.dist = isSmall ? 9.8 : 8.0;
    orbit.state.target.set(0, 1.05, 4.5 - CAM_AHEAD);
    orbit.apply();
    const rec = ZONES.find((z) => !state.zonesDone.has(z.id));
    if (state.stamps >= STAMP_TOTAL) setBubble(t('play.descExit'));
    else if (rec) setBubble(t('play.descZone', { name: rec.ko, have: state.zoneStamps[rec.id], goal: rec.stamps }));
    if (pendingZone) {
      const zid = pendingZone; pendingZone = null;
      setTimeout(() => { if (!cleanedUp && !state.zonesDone.has(zid)) visitZone(zid); }, 700);
    }
  }

  window.__uyfPlay = {
    state, center, avatar, engine, orbit,
    get plans() { return plans; },
    get currentQ() { return currentQ; },
    get activeZone() { return activeZone; },
    get near() { return nearEl && !nearEl.hidden ? { kind: nearEl.dataset.kind, id: nearEl.dataset.id, text: nearEl.textContent } : null; },
    actions: {
      openZone, visitZone, visitExit, escapeRun, visitExitNow: () => visitExit(), leave,
      walkTarget, startDirWalk, stopMoving,
      runCommand(text) { const cmds = parseCommands(text); runCommands(cmds); return cmds; },
      parse(text) { return parseCommands(text).map((c) => ({ kind: c.kind, id: c.id, dest: c.dest, actionId: c.actionId, label: c.label })); },
      cancelCommands, stopMoving,
      quick(id) { const c = findQuickCommand(id); if (c) { cancelCommands(); stopMoving(); runCommands([c]); } return c; },
      answerText(choice) { const b = document.querySelector(`#quiz-opts .quiz-opt[data-i="${choice}"]`); if (b) b.click(); },
      nextBtn() { const b = document.querySelector('#quiz-next-btn'); if (b) b.click(); },
    },
  };

  if (savedName) { startGame(); }
  else { startGame(); showNameModal(); }

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    clearInterval(timerId);
    try { cmdRecog && cmdRecog.stop(); } catch (_) {}
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    window.removeEventListener('blur', onWindowBlur);
    orbit.dispose();
    engine.dispose();
  }
  return { cleanup };
}
