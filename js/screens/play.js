// 의왕시청소년수련관 3D 체험관 — 3D 플레이 화면
// 자유 이동(WASD·방향키·바닥 클릭·방향 패드·한국어 음성 이동) + 4개 체험 존 문제 + 스탬프 10개 → EXIT 탈출
import { createEngine, makeTextureLoader, attachOrbit, THREE } from '../three/engine.js?v=20261221-muse1';
import { createCenter } from '../three/center3d.js?v=20261221-muse1';
import { createAvatar } from '../three/avatar.js?v=20261221-muse1';
import { t, getLang, esc } from '../core/i18n.js?v=20261221-muse1';
import { openModal, closeModal, isModalOpen, toast, fmtTime, ICON_X } from '../core/ui.js?v=20261221-muse1';
import { buildRoundPlan } from '../data/questions.js?v=20261221-muse1';
import { ZONES, ZONE_IDS, STAMP_TOTAL, zoneById, STATIONS } from '../data/center.js?v=20261221-muse1';
import * as sfx from '../core/sfx.js?v=20261221-muse1';
import * as store from '../core/store.js?v=20261221-muse1';
import { parseCommands, parseChainCommands, quickMoveCommands, quickActionCommands, findQuickCommand, DEST } from '../data/move-commands.js?v=20261221-muse1';
import { createActionQueue } from '../core/action-queue.js?v=20261221-muse1';
import { mountModeToggle } from '../core/control-mode.js?v=20261221-muse1';
import { triggerInstall } from '../core/pwa.js?v=20261221-muse1';
import { reportWebGLError, showWebGLFallback } from '../core/webgl-fallback.js?v=20261221-muse1';
import { speak as speakNeural, stopSpeak as stopNeuralSpeak } from '../core/neural-tts.js?v=20261221-muse1';

const MOVE_KEY_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const PAD_DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 연속 명령 칩 — "바리스타 존 가서 인사해" 처럼 이동 + 행동을 한 번에 (공통 정밀 이동 시스템)
const CHAIN_CHIPS = [
  ['vmode.chip1', '바리스타 존 가서 인사해'], ['vmode.chip2', '체육관 가서 슛 해'], ['vmode.chip3', '벤치에 앉아'],
  ['vmode.chip4', '한국사 존 봐'], ['vmode.chip5', '출구로 가'], ['vmode.chip6', '손 흔들어'],
];

export function mountPlay(root, { query = {}, onExit } = {}) {
  let cleanedUp = false;
  let savedName = String(query.name || store.getSavedName() || '').trim().slice(0, 20);
  if (savedName) store.saveName(savedName);

  // ---------- 상태 ----------
  const state = {
    learner: savedName || t('play.guest'),
    score: 0, answers: [], startedAt: Date.now(), finished: false, saved: false, resumed: false,
    zoneStamps: { barista: 0, gym: 0, history: 0, science: 0 },
    zonesDone: new Set(), stamps: 0, seed: (Date.now() % 1000000007) | 0,
  };
  let started = false;
  let modalClickHandler = null;
  // '이름 없이 체험'은 화면 언어가 바뀌어도 같은 사람으로 이어지도록 공용 게스트 키로 기록합니다.
  const GUEST_NAMES = new Set(['__guest__', '체험자', 'Explorer', '体験者', '体验者', 'Người trải nghiệm', 'Pengunjung', 'Visitante']);
  function isGuestName(n) { const v = String(n || '').trim(); return !v || GUEST_NAMES.has(v); }
  function learnerKey(n) { return isGuestName(n) ? '__guest__' : String(n || '').trim(); }
  // 예전 버전이 '체험자/Explorer' 같은 게스트 이름을 저장해 둔 경우는 이름 없는 체험으로 취급 (이름 모달을 다시 보여 줌)
  if (savedName && isGuestName(savedName)) savedName = '';
  let plans = null;
  let activeZone = null;
  let currentQ = null;
  let pendingZone = query.zone && ZONE_IDS.includes(query.zone) ? query.zone : null;

  function saveProgress() {
    store.saveProgress({
      learner: state.learner, learnerId: learnerKey(state.learner), seed: state.seed, stamps: state.stamps,
      zoneStamps: { ...state.zoneStamps }, zonesDone: [...state.zonesDone],
      answers: state.answers, score: state.score, startedAt: new Date(state.startedAt).toISOString(),
      updatedAt: new Date().toISOString(), finished: state.finished,
    });
  }
  function restoreOrInit() {
    const prog = store.getProgress();
    // 같은 이름이거나, 둘 다 '이름 없는 체험자'(언어가 바뀌어도 같은 게스트)면 진행도를 이어서 복원합니다.
    const sameLearner = !!prog && (learnerKey(prog.learnerId || prog.learner) === learnerKey(state.learner) || (isGuestName(prog.learner) && isGuestName(state.learner)));
    if (sameLearner && prog.zoneStamps) {
      state.seed = Number(prog.seed) || state.seed;
      state.stamps = Number(prog.stamps) || 0;
      ZONE_IDS.forEach((id) => { state.zoneStamps[id] = Math.min(zoneById(id).stamps, Number(prog.zoneStamps[id]) || 0); });
      state.zonesDone = new Set((prog.zonesDone || []).filter((id) => ZONE_IDS.includes(id)));
      state.answers = Array.isArray(prog.answers) ? prog.answers : [];
      state.score = Number(prog.score) || 0;
      state.startedAt = prog.startedAt ? new Date(prog.startedAt).getTime() : Date.now();
      state.finished = false; state.saved = false;
      state.resumed = state.stamps > 0 || state.zonesDone.size > 0 || state.answers.length > 0;
    } else {
      state.stamps = 0; state.score = 0; state.answers = []; state.startedAt = Date.now();
      state.zonesDone = new Set();
      ZONE_IDS.forEach((id) => { state.zoneStamps[id] = 0; });
      state.finished = false; state.saved = false; state.resumed = false;
    }
    plans = buildRoundPlan(ZONES, { seed: state.seed });
  }

  // 이름을 정한 뒤(또는 '이름 없이 바로 체험'·닫기를 누른 뒤)에만 게임·타이머를 시작합니다.
  function beginGame(name) {
    if (started || cleanedUp) return;
    started = true;
    const v = String(name || '').trim().slice(0, 20);
    state.learner = v || t('play.guest');
    if (modalClickHandler) { try { document.getElementById('modal-root')?.removeEventListener('click', modalClickHandler, true); } catch (_) {} modalClickHandler = null; }
    closeModal();
    const pill = root.querySelector('.play-top .pt-pill b'); if (pill) pill.textContent = state.learner;
    startGame();
  }

  // ---------- 이름 입력 모달 ----------
  function showNameModal() {
    const modalRoot = document.getElementById('modal-root');
    const finishAsGuest = () => { if (!started) beginGame(t('play.guest')); };
    openModal(`
      <div class="name-modal">
        <button class="x" data-close aria-label="${esc(t('common.close'))}">${ICON_X}</button>
        <h3>🏛️ ${esc(t('play.nameTitle'))}</h3>
        <p>${esc(t('play.nameSub'))}</p>
        <p class="name-note">🔒 ${esc(t('play.nameNote'))}</p>
        <div class="field"><input id="nm-input" maxlength="20" placeholder="${esc(t('play.namePh'))}" autocomplete="off"></div>
        <div class="mode-pills">
          <button type="button" class="mode-pill on" data-mode="3d">${esc(t('mode.3d'))}</button>
          <button type="button" class="mode-pill" data-mode="quiz">${esc(t('mode.quiz'))}</button>
        </div>
        <button type="button" class="btn btn-blue btn-big" id="nm-go" style="width:100%;margin-top:12px">${esc(t('play.nameGo'))}</button>
        <button type="button" class="btn btn-white btn-big" id="nm-skip" style="width:100%;margin-top:8px">${esc(t('play.nameSkip'))}</button>
      </div>`, {
      onMount: () => {
        const inp = document.querySelector('#nm-input');
        const go = () => {
          const v = inp.value.trim();
          if (!v) { toast(t('play.nameErr')); inp.focus(); return; }
          store.saveName(v);
          beginGame(v);
        };
        document.querySelector('#nm-go')?.addEventListener('click', go);
        document.querySelector('#nm-skip')?.addEventListener('click', () => { try { sfx.sfxTap(); } catch (_) {} finishAsGuest(); });
        // X(닫기) 또는 바깥을 눌러 닫아도 이름 없이 체험으로 바로 시작됩니다 (타이머는 이 순간부터).
        document.querySelector('.name-modal .x')?.addEventListener('click', () => finishAsGuest());
        if (modalRoot) {
          modalClickHandler = (e) => { if (e.target === modalRoot && document.querySelector('#modal-root .name-modal')) finishAsGuest(); };
          modalRoot.addEventListener('click', modalClickHandler, true);
        }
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
      <div class="quick-chips" id="pg-quick" aria-label="${esc(t('ux.quickMove'))}"></div>
      <div class="cam-ctl" id="pg-camctl" role="group" aria-label="${esc(t('cam.group'))}">
        <button type="button" class="cam-btn" data-cam="left" aria-label="${esc(t('cam.left'))}" title="${esc(t('cam.left'))}">◀</button>
        <button type="button" class="cam-btn cam-reset" data-cam="reset" aria-label="${esc(t('cam.reset'))}" title="${esc(t('cam.reset'))}">🔄</button>
        <button type="button" class="cam-btn" data-cam="right" aria-label="${esc(t('cam.right'))}" title="${esc(t('cam.right'))}">▶</button>
      </div>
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
            <button type="button" class="vp-close" id="pg-voice-close" aria-label="${esc(t('common.close'))}">${ICON_X}</button>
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
      <div class="vmode-bar" id="pg-vmode"></div>
      <div class="vcmd-dock" id="pg-vcmd">
        <div class="vcmd-row">
          <input type="text" class="vcmd-input" id="pg-vcmd-input" maxlength="120" autocomplete="off" spellcheck="false" enterkeyhint="send" placeholder="">
          <button type="button" class="vcmd-send" id="pg-vcmd-send">▶</button>
          <button type="button" class="vcmd-mic" id="pg-vcmd-mic">🎤</button>
        </div>
        <div class="vcmd-chips" id="pg-vcmd-chips"></div>
      </div>
      <div class="stage-toast" id="pg-stagetoast"></div>
    </div>
    <button type="button" class="panel-slim" id="pg-panelslim" aria-expanded="false"><span class="ps-text" id="pg-panelslim-text"></span><span class="ps-act" id="pg-panelslim-act"></span></button>
    <div class="play-panel" id="pg-panel"></div>
  </div>`;

  const stage = root.querySelector('#pg-stage');
  const canvasWrap = root.querySelector('#pg-canvas');
  const panel = root.querySelector('#pg-panel');
  // ---------- 모바일 심플 내비게이션: 하단 패널 기본 접힘(1줄 슬림 바 + ▲ 펼치기) ----------
  const panelSlim = root.querySelector('#pg-panelslim');
  const panelSlimText = root.querySelector('#pg-panelslim-text');
  const panelSlimAct = root.querySelector('#pg-panelslim-act');
  let panelExpanded = false;
  function syncPanelSlim() {
    const el = panel.querySelector('.pp-title') || panel.querySelector('.mission-phrase') || panel.querySelector('.pp-step');
    const txt = el && el.textContent ? el.textContent.trim() : '';
    panelSlimText.textContent = txt ? `📍 ${txt}` : '📍';
  }
  function applyPanelUi() {
    const small = window.innerWidth <= 980;
    panel.classList.toggle('desktop', window.innerWidth >= 981);
    panel.classList.toggle('m-collapsed', small && !panelExpanded);
    panelSlim.classList.toggle('is-open', small && panelExpanded);
    panelSlim.setAttribute('aria-expanded', panelExpanded ? 'true' : 'false');
    panelSlimAct.textContent = panelExpanded ? t('ux.hidePanel') : t('ux.showPanel');
    syncPanelSlim();
  }
  panelSlim.addEventListener('click', () => { panelExpanded = !panelExpanded; applyPanelUi(); if (panelExpanded) panel.scrollTop = 0; try { panelSlim.blur(); } catch (_) {} });
  const panelObserver = new MutationObserver(() => syncPanelSlim());
  panelObserver.observe(panel, { childList: true, subtree: true, characterData: true });
  function onPanelResize() { applyPanelUi(); }
  window.addEventListener('resize', onPanelResize);
  applyPanelUi();
  // 20261221-ctrl1: UI 언어에 맞춘 존 이름·짧은 이름 (영어/일본어 등에서 한글 누출 제거)
  const zName = (z) => (z ? t(`zoneName.${z.id}`) : '');
  const zShort = (z) => (z ? t(`zoneShort.${z.id}`) : '');
  const bubble = root.querySelector('#pg-bubble');
  const stampsEl = root.querySelector('#pg-stamps');
  const exitHint = root.querySelector('#pg-exit-hint');
  const stageToastEl = root.querySelector('#pg-stagetoast');
  const nearEl = root.querySelector('#pg-near');
  const quickEl = root.querySelector('#pg-quick');
  // 우하단 빠른 이동 칩 — 체험 존으로 바로 걷기 (도착 가까워지면 [👆 클릭하세요] 뜼음)
  function renderQuick() {
    if (!quickEl) return;
    const allDone = state.stamps >= STAMP_TOTAL;
    quickEl.innerHTML = ZONES.map((z) => {
      const done = state.zonesDone.has(z.id); const have = state.zoneStamps[z.id] || 0;
      return `<button type="button" class="quick-chip ${done ? 'done' : ''}" data-qzone="${z.id}"><span class="qc-ic">${z.emoji}</span>${esc(zShort(z))}${done ? ' ✅' : ` ${have}/${z.stamps}`}</button>`;
    }).join('') + `<button type="button" class="quick-chip ${allDone ? 'open' : ''}" data-qexit="1"><span class="qc-ic">🚪</span>EXIT</button>`;
    quickEl.querySelectorAll('.quick-chip').forEach((b) => b.addEventListener('click', () => {
      sfx.sfxTap();
      try { b.blur(); } catch (_) {}
      if (b.dataset.qexit) {
        if (allDone) visitExit(); else toast(t('play.exitLockedBadge'));
        return;
      }
      const id = b.dataset.qzone; const z = zoneById(id); const s = STATIONS[id]; if (!z || !s) return;
      if (state.zonesDone.has(id)) { toast(t('play.alreadyDone')); return; }
      if (queue.busy) cancelCommands();
      standIfSeated();
      setBubble(`👣 ${t('play.cmdGoing')} ${zName(z)}`);
      const via = routeVia(avatar.root.position, s);
      walkTarget(s.x, s.z, null, via);
    }));
  }
  const voicePanel = root.querySelector('#pg-voicepanel');
  const voiceToggle = root.querySelector('#pg-voice-toggle');
  const voiceHeardEl = root.querySelector('#pg-voice-heard');
  const voiceMicBtn = root.querySelector('#pg-voice-mic');
  const vmodeHost = root.querySelector('#pg-vmode');
  const vcmdInput = root.querySelector('#pg-vcmd-input');
  const vcmdSend = root.querySelector('#pg-vcmd-send');
  const vcmdMic = root.querySelector('#pg-vcmd-mic');
  const vcmdChips = root.querySelector('#pg-vcmd-chips');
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
  
    onTap: handleCanvasTap,
  });
  // ---------- 오른쪽 시선 회전 필(◀ 🔄 ▶) — 톡(≈30°) · 꾹(연속) · 🔄 정면 복귀 (20261221-ctrl1) ----------
  const CAM_HOME = { theta: orbit.state.theta, phi: orbit.state.phi };
  const ROT_SPEED = 2.1, ROT_TAP_STEP = 0.52;
  let rotHold = null;
  const camCtl = root.querySelector('#pg-camctl');
  function endRotHold(e) {
    if (!rotHold) return;
    if (e && e.pointerId != null && rotHold.id != null && e.pointerId !== rotHold.id) return;
    const { btn, applied, dir } = rotHold;
    rotHold = null; btn.classList.remove('active');
    if (applied < ROT_TAP_STEP) orbit.state.theta += dir * (ROT_TAP_STEP - applied);
  }
  camCtl?.querySelectorAll('.cam-btn').forEach((btn) => {
    const kind = btn.dataset.cam;
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    if (kind === 'reset') {
      btn.addEventListener('click', (e) => {
        e.preventDefault(); try { btn.blur(); } catch (_) {}
        try { sfx.sfxTap(); } catch (_) {}
        orbit.state.theta = CAM_HOME.theta; orbit.state.phi = CAM_HOME.phi;
        orbit.apply();
      });
      return;
    }
    const dir = kind === 'left' ? 1 : -1; // ◀ = 시점 왼쪽 · ▶ = 시점 오른쪽
    btn.addEventListener('pointerdown', (e) => {
      if (e.button != null && e.button > 0) return;
      e.preventDefault(); try { sfx.sfxTap(); } catch (_) {}
      try { btn.setPointerCapture && btn.setPointerCapture(e.pointerId); } catch (_) {}
      if (rotHold && rotHold.btn) rotHold.btn.classList.remove('active');
      rotHold = { dir, id: e.pointerId, btn, applied: 0 };
      btn.classList.add('active');
    });
    btn.addEventListener('pointerup', endRotHold);
    btn.addEventListener('pointercancel', endRotHold);
    btn.addEventListener('lostpointercapture', endRotHold);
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
  let seatedBench = null; // 착석 중인 벤치 (일어설 때 벤치 앞으로)
  function standIfSeated() {
    if (!avatar.isSeated) return false;
    const b = seatedBench;
    avatar.forceStand(0);
    if (b) { avatar.root.position.x = b.x; avatar.root.position.z = Math.max(b.z - 1.15, center.bounds.minZ + 0.4); }
    seatedBench = null;
    return true;
  }
  // 가운데 파티션 벽(z=-3.1)을 사이에 두고 앞뒤 존을 오갈 때는 가운데 통로(x=0)를 거친다 (사람 같은 통선)
  function routeVia(from, to) {
    const cross = (from.z > -2.55 && to.z < -3.55) || (from.z < -3.55 && to.z > -2.55);
    if (!cross) return null;
    return [{ x: 0, z: -2.3 }, { x: 0, z: -3.9 }];
  }
  function stopMoving() {
    move.pad.active = false; move.pad.x = 0; move.pad.y = 0;
    move.walk = null; move.target = null;
    if (avatar.moveActive) avatar.cancelMove();
    stopAvatarWalk();
  }
  function walkTarget(x, z, onDone = null, via = null) {
    if (avatar.isSeated) standIfSeated();
    move.walk = null;
    if (avatar.moveActive) avatar.cancelMove();
    const pts = [];
    if (via && via.length) via.forEach((p) => pts.push({ x: p.x, z: p.z }));
    pts.push({ x, z });
    move.target = { x, z, onDone, stuck: 0, pts, idx: 0 };
  }
  function startDirWalk(ix, iz, dist = 2.8, onDone = null) {
    standIfSeated();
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
      if (queue.busy) cancelCommands();
      standIfSeated();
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
      const wp = tg.pts[tg.idx] || tg.pts[tg.pts.length - 1];
      const dx = wp.x - cur.x, dz = wp.z - cur.z; const d = Math.hypot(dx, dz);
      const last = tg.idx >= tg.pts.length - 1;
      if (d <= (last ? Math.max(0.14, step) : Math.max(0.24, step))) {
        if (!last) { tg.idx++; tg.stuck = 0; moved = true; }
        else {
          const c = center.collide(tg.x, tg.z, cur.x, cur.z);
          avatar.root.position.x = c.x; avatar.root.position.z = c.z;
          const cb = tg.onDone; move.target = null; stopAvatarWalk(); if (cb) cb();
        }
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
      if (dir === 'stop') { stopMoving(); if (queue.busy) cancelCommands(); btn.classList.add('active'); return; }
      const v = PAD_DIRS[dir]; if (!v) return;
      if (queue.busy) cancelCommands();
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
  const dom = engine.renderer.domElement;
  // 20261221-ctrl1: 드래그(7px 이상)는 attachOrbit 이 시선 회전으로 처리하고, 짧은 탭만 이 함수(onTap)로 들어온다
  function handleCanvasTap(e) {
    if (isModalOpen()) return;
    const hit = center.pick(e.clientX, e.clientY, engine.camera);
    if (!hit) return;
    if (hit.kind === 'zone') { visitZone(hit.id); }
    else if (hit.kind === 'exit') { visitExit(); }
    else if (hit.kind === 'floor') {
      if (queue.busy) cancelCommands();
      move.walk = null; move.keys.clear();
      walkTarget(hit.x, hit.z);
    }
  }

  // ============================================================
  // 음성 이동 · 동작 명령 — 연속 행동 체인 (공통 action-queue.js)
  // ============================================================
  let cmdRecog = null, cmdListening = false;
  let pendingWalk = null, pendingWalkDir = null;
  function settlePending(v) {
    if (pendingWalk) { const f = pendingWalk; pendingWalk = null; f(v); }
    if (pendingWalkDir) { const f = pendingWalkDir; pendingWalkDir = null; f(v); }
  }
  function cancelMotion() {
    move.walk = null; move.target = null;
    if (avatar.moveActive) avatar.cancelMove();
    stopAvatarWalk();
    settlePending(false);
  }
  const queue = createActionQueue({ onCancel: cancelMotion });
  function cancelCommands() { queue.cancel(); }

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

  function walkTargetAsync(x, z, { via = null } = {}) {
    return new Promise((resolve) => {
      settlePending(false);
      pendingWalk = resolve;
      walkTarget(x, z, () => { const f = pendingWalk; pendingWalk = null; if (f) f(true); }, via);
    });
  }
  function dirWalkAsync(ix, iz, dist = 2.8) {
    return new Promise((resolve) => {
      settlePending(false);
      pendingWalkDir = resolve;
      startDirWalk(ix, iz, dist, () => { const f = pendingWalkDir; pendingWalkDir = null; if (f) f(true); });
    });
  }
  function nearestBench() {
    const list = center.benches || []; let best = null, bd = 1e9;
    const p = avatar.root.position;
    list.forEach((b) => { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; best = b; } });
    return best;
  }
  // 농구공 슛 이펙트 (체육관이면 골대(10.3, 2.62, -2.55)로 포물선)
  let ballFx = null;
  function throwBall() {
    if (ballFx) { try { ballFx.stop(); } catch (_) {} ballFx = null; }
    const from = avatar.root.position.clone(); from.y = 1.55;
    const geo = new THREE.SphereGeometry(0.13, 16, 12);
    const mat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.75 });
    const ball = new THREE.Mesh(geo, mat); ball.castShadow = true;
    engine.scene.add(ball);
    ball.position.copy(from);
    const to = new THREE.Vector3(10.3, 2.62, -2.55);
    const inGym = from.x > 5.5;
    const dur = 0.95; let bt = 0;
    const stopFn = engine.onUpdate((dt) => {
      bt += dt; const k = Math.min(1, bt / dur);
      if (inGym) {
        ball.position.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k + Math.sin(k * Math.PI) * 1.45, from.z + (to.z - from.z) * k);
      } else {
        ball.position.set(from.x, from.y + Math.sin(k * Math.PI) * 1.5, from.z);
      }
      ball.rotation.x += dt * 9;
      if (k >= 1) { try { engine.scene.remove(ball); geo.dispose(); mat.dispose(); stopFn(); } catch (_) {} ballFx = null; }
    });
    ballFx = { stop: () => { try { engine.scene.remove(ball); geo.dispose(); mat.dispose(); stopFn(); } catch (_) {} ballFx = null; } };
  }

  function runCommands(cmds) {
    if (!cmds || !cmds.length) return;
    if (cmds[0].kind === 'stop') {
      cancelCommands(); stopMoving(); setBubble(`⏹️ ${t('play.cmdStop')}`);
      if (cmds.length > 1) runCommands(cmds.slice(1));
      return;
    }
    const list = cmds.map((c, i) => ({ ...c, chainIndex: c.chainIndex ?? i, chainLast: c.chainLast ?? (i === cmds.length - 1) }));
    queue.run(list.map((cmd) => ({ label: cmd.label || cmd.clause || '', run: (ctx) => runChainCommand(cmd, ctx) })));
  }

  async function runAction(cmd, ctx) {
    if (cmd.actionId === 'sit') {
      if (avatar.isSeated) { await ctx.sleep(80); return; }
      const bench = nearestBench();
      if (!bench) { setBubble(t('voice.sat')); await ctx.sleep(160); return; }
      setBubble(`🪑 ${t('vmove.goingBench')}`);
      const front = { x: bench.x, z: bench.z - 1.15 };
      await walkTargetAsync(front.x, front.z, { via: routeVia(avatar.root.position, front) });
      if (ctx.cancelled()) return;
      // 좌판 윗면(y=0.53)에 정확히 착석 — lift 0.455 로 엉덩이가 좌판에 닿게 보정
      avatar.sitOn({ x: bench.x, y: bench.seatTop, z: bench.z + 0.02, rotY: 0, lift: 0.455 });
      seatedBench = bench;
      toast(t('voice.sat'));
      await ctx.sleep(520);
      return;
    }
    if (cmd.actionId === 'stand') {
      if (avatar.isSeated) { standIfSeated(); avatar.play('stand'); }
      else avatar.play('stand');
      toast(t('voice.stood'));
      await ctx.sleep(460);
      return;
    }
    stopMoving();
    avatar.play(cmd.anim);
    setBubble(`${cmd.emoji} ${t('cmd.' + cmd.actionId)}`);
    sfx.sfxTap();
    if (cmd.actionId === 'wave') toast(t('voice.waved'));
    else if (cmd.actionId === 'greet') toast(t('voice.bowed'));
    else if (cmd.actionId === 'cheer') toast(t('voice.cheered'));
    else if (cmd.actionId === 'shoot') { throwBall(); toast(t('vmove.shoot')); }
    await ctx.sleep(cmd.actionId === 'shoot' ? 900 : 480);
  }

  async function runChainCommand(cmd, ctx) {
    if (cmd.kind === 'stop') { stopMoving(); setBubble(`⏹️ ${t('play.cmdStop')}`); await ctx.sleep(120); return; }
    if (cmd.kind === 'walk') {
      setBubble(`👣 ${cmd.label}`);
      await dirWalkAsync(cmd.vec[0], cmd.vec[1], 2.8);
      await ctx.sleep(60);
      return;
    }
    if (cmd.kind === 'goto') {
      const d = DEST[cmd.dest]; if (!d) return;
      if (cmd.dest === 'exit' && state.stamps < STAMP_TOTAL) {
        toast(t('play.exitLockedToast', { n: state.stamps }));
        setBubble(t('play.descExitLocked', { n: STAMP_TOTAL - state.stamps, have: state.stamps }));
        await ctx.sleep(200); return;
      }
      setBubble(`${d.emoji} ${t('play.cmdGoing')} ${d.label}`);
      if (avatar.isSeated) { standIfSeated(); await ctx.sleep(180); }
      await walkTargetAsync(d.x, d.z, { via: routeVia(avatar.root.position, d) });
      if (ctx.cancelled()) return;
      if (cmd.dest === 'exit') {
        setBubble(t('play.exitArrive'));
        await ctx.sleep(80);
        await ctx.sleep(280);
        if (!ctx.cancelled() && !cleanedUp && !state.finished) escapeRun();
        return;
      }
      if (ZONE_IDS.includes(cmd.dest)) {
        const kd = center.zoneDir[cmd.dest];
        if (kd) avatar.faceTo(kd.kiosk.position.x, kd.kiosk.position.z, true);
        if (cmd.look || !cmd.chainLast) {
          setBubble(t('play.zoneArrive', { name: zName(zoneById(cmd.dest)) }));
          await ctx.sleep(260);
        } else if (state.zonesDone.has(cmd.dest)) { setBubble(t('play.alreadyDone')); await ctx.sleep(120); }
        else { setBubble(t('play.zoneArrive', { name: zName(zoneById(cmd.dest)) })); await ctx.sleep(60); openZone(cmd.dest); }
      } else { await ctx.sleep(80); }
      return;
    }
    if (cmd.kind === 'quiz') {
      const z = recommendedZone();
      if (!z) { setBubble(t('play.descExit')); await ctx.sleep(120); return; }
      openZone(z.id); await ctx.sleep(400); return;
    }
    if (cmd.kind === 'action') { await runAction(cmd, ctx); return; }
    await ctx.sleep(0);
  }

  function handleCommandText(text) {
    const cmds = parseChainCommands(text);
    if (!cmds.length) {
      setBubble(`${t('play.cmdUnknown')}${text ? ` (${text})` : ''}`);
      toast(t('voice.unknown'), 2600);
      return [];
    }
    runCommands(cmds);
    return cmds;
  }
  function handleCommandHeard(alts) {
    const list = (Array.isArray(alts) ? alts : [alts]).filter(Boolean).map(String);
    const text = list[0] || '';
    if (voiceHeardEl) voiceHeardEl.textContent = text ? t('play.voiceHeard', { text }) : '';
    if (!list.length) return;
    for (const alt of list) {
      const cmds = parseChainCommands(alt);
      if (cmds.length) { if (vcmdInput) vcmdInput.value = alt; runCommands(cmds); return; }
    }
    setBubble(`${t('play.cmdUnknown')}${text ? ` (${text})` : ''}`);
    toast(t('voice.unknown'), 2600);
  }

  function setCmdListenUI() {
    const label = cmdListening ? t('voice.listening') : t('play.voiceMic');
    [voiceMicBtn, vcmdMic].forEach((b) => { if (!b) return; b.classList.toggle('listening', cmdListening); });
    if (voiceMicBtn) voiceMicBtn.textContent = label;
    if (vcmdMic) vcmdMic.textContent = cmdListening ? '🎙️' : '🎤';
  }
  function stopCmdListenUI() { cmdListening = false; setCmdListenUI(); if (avatar.animName === 'listen') avatar.stop(); }
  function toggleCmdListen() {
    if (cmdListening) { try { cmdRecog && cmdRecog.stop(); } catch (_) {} stopCmdListenUI(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast(t('voice.unsupported'), 2800); return; }
    try { cmdRecog = new SR(); } catch (_) { toast(t('voice.unsupported'), 2800); return; }
    cmdRecog.lang = 'ko-KR'; cmdRecog.interimResults = false; cmdRecog.maxAlternatives = 3; cmdRecog.continuous = false;
    cmdRecog.onstart = () => { cmdListening = true; setCmdListenUI(); avatar.play('listen'); };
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
  }
  voiceMicBtn.addEventListener('click', toggleCmdListen);

  // ============================================================
  // 공통 2모드 조작 — [🎤 말로 움직이기 | ⌨️ 자판으로 움직이기] + 큰 명령 입력창
  // ============================================================
  function renderVcmdChips() {
    const html = [];
    CHAIN_CHIPS.forEach(([k, cmd]) => html.push(`<button type="button" class="vcmd-chip chain" data-text="${esc(cmd)}">${esc(t(k))}</button>`));
    quickMoveCommands().forEach((c) => { const em = ((c.chip || '').trim().split(' ')[0] || ''); html.push(`<button type="button" class="vcmd-chip ${c.kind === 'stop' ? 'stop' : ''}" data-qid="${esc(c.id)}">${esc(em + ' ' + t('cmd.' + c.id))}</button>`); });
    quickActionCommands().forEach((c) => html.push(`<button type="button" class="vcmd-chip action" data-qid="${esc(c.id)}">${esc((c.emoji ? c.emoji + ' ' : '') + t('cmd.' + c.id))}</button>`));
    html.push(`<button type="button" class="vcmd-chip action" data-text="슛 해">🏀 ${esc(t('vmode.chipShoot'))}</button>`);
    vcmdChips.innerHTML = html.join('');
    vcmdChips.querySelectorAll('.vcmd-chip').forEach((b) => b.addEventListener('click', () => {
      sfx.sfxTap();
      if (b.dataset.qid) {
        const cmd = findQuickCommand(b.dataset.qid); if (!cmd) return;
        if (voiceHeardEl) voiceHeardEl.textContent = `👉 ${cmd.label}`;
        cancelCommands(); stopMoving();
        if (cmd.kind === 'stop') { setBubble(`⏹️ ${t('play.cmdStop')}`); return; }
        runCommands([cmd]);
      } else if (b.dataset.text) {
        if (vcmdInput) vcmdInput.value = b.dataset.text;
        submitVcmd(b.dataset.text);
      }
    }));
  }
  function submitVcmd(text) {
    const txt = String(text || '').trim();
    if (!txt) { try { vcmdInput.focus(); } catch (_) {} return; }
    if (voiceHeardEl) voiceHeardEl.textContent = t('play.voiceHeard', { text: txt });
    sfx.sfxTap();
    try { vcmdInput && vcmdInput.blur(); } catch (_) {} // 입력 후 바로 자판 이동이 되도록 포커스 해제
    handleCommandText(txt);
  }
  renderVcmdChips();
  if (vcmdInput) vcmdInput.placeholder = t('vmode.inputPh');
  if (vcmdSend) vcmdSend.setAttribute('aria-label', t('vmode.run'));
  if (vcmdMic) { vcmdMic.setAttribute('aria-label', t('vmode.mic')); vcmdMic.title = t('vmode.mic'); }
  vcmdSend?.addEventListener('click', () => submitVcmd(vcmdInput.value));
  vcmdInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitVcmd(vcmdInput.value); } });
  vcmdMic?.addEventListener('click', toggleCmdListen);
  const vmode = mountModeToggle(vmodeHost, {
    voiceLabel: `🎤 ${esc(t('vmode.voice'))}`, keyLabel: `⌨️ ${esc(t('vmode.key'))}`,
    onChange: (m) => { if (m === 'key') { try { vcmdInput && vcmdInput.blur(); } catch (_) {} setVoicePanel(false); } },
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
        return Array.from({ length: z.stamps }, (_, i) => `<span class="stamp-slot ${i < have ? 'on' : ''} ${done ? 'done' : ''}" style="--zc:${z.color}" data-zone="${z.id}" title="${esc(zShort(z))} ${i + 1}/${z.stamps}">${i < have ? z.emoji : '☆'}</span>`).join('');
      }).join('');
    }
    if (state.stamps >= STAMP_TOTAL) { exitHint.textContent = t('play.exitOpenBadge'); exitHint.classList.add('open'); }
    else { exitHint.textContent = t('play.exitLockedBadge'); exitHint.classList.remove('open'); }
    exitHint.style.setProperty('--stamp-pct', `${Math.round((state.stamps / STAMP_TOTAL) * 100)}%`);
    renderQuick();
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
        sub: `${t(rec.descKey)} ${t('play.descZone', { name: zName(rec), have, goal: rec.stamps })}`,
        label: t('play.actZoneQuiz', { name: zName(rec), n: left }),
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
      nearEl.textContent = t('play.nearZone', { name: zName(z) });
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
  // ---------- 성우 음성 낭독 (neural TTS · 실패 시 브라우저 음성 자동 폴백) ----------
  function quizSpeechText(q) {
    return `${q.q}. ${q.options.map((o, i) => `${i + 1}번, ${o}`).join('. ')}`;
  }
  function speakQuizQuestion(q) {
    speakNeural(quizSpeechText(q), { lang: 'auto' });
  }
  function speakQuizFeedback(q, ok) {
    if (sfx.isMuted()) return;
    const head = ok ? t('play.correct') : t('play.wrong');
    speakNeural(`${head}. ${q.explain}`, { lang: 'auto' });
  }

  function visitZone(id) {
    const z = zoneById(id); if (!z) return;
    if (state.zonesDone.has(id)) { toast(t('play.alreadyDone')); return; }
    const s = STATIONS[id]; const p = avatar.root.position;
    if (Math.hypot(p.x - s.x, p.z - s.z) < 1.35) { openZone(id); return; }
    if (queue.busy) cancelCommands();
    standIfSeated();
    setBubble(`👣 ${t('play.cmdGoing')} ${zName(z)}`);
    const via = routeVia(avatar.root.position, s);
    walkTarget(s.x, s.z, () => { setBubble(t('play.zoneArrive', { name: zName(z) })); openZone(id); }, via);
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
    openModal(`<button type="button" class="x" data-close aria-label="${esc(t('common.close'))}">${ICON_X}</button><div class="quiz-inner" id="quiz-inner"></div>`, {
      cls: 'quiz-modal', onMount: () => paintQ(),
    });
    document.querySelector('#modal-root .x')?.addEventListener('click', () => { activeZone = null; stopNeuralSpeak(); });

    function paintQ() {
      stopNeuralSpeak();
      const inner = document.querySelector('#quiz-inner'); if (!inner) return;
      const now = state.zoneStamps[id];
      if (now >= goal) { paintZoneFinish(); return; }
      const q = plans[id][now % plans[id].length];
      recorded = false; solved = false;
      inner.innerHTML = `
        <div class="quiz-head">
          <h3>${z.emoji} ${esc(t('play.quizTitle', { name: zName(z) }))}</h3>
          ${dotsHtml()}
        </div>
        <div style="margin-top:8px">
          <span class="quiz-subject" style="background:${z.color}">${esc(t(z.key))}</span>
          <span class="quiz-grade">${esc(t('home.stamps', { n: goal }))} · ${now + 1} / ${goal}</span>
        </div>
        <div class="quiz-q" id="quiz-q">${esc(q.q)}</div>
        <div class="tts-row"><button type="button" class="tts-btn" id="quiz-listen">${esc(t('play.listenQ'))}</button></div>
        <div class="quiz-opts" id="quiz-opts">
          ${q.options.map((o, i) => `<button type="button" class="quiz-opt" data-i="${i}"><span class="num">${i + 1}</span><span>${esc(o)}</span></button>`).join('')}
        </div>
        <div class="quiz-feedback" id="quiz-fb"></div>
        <div class="quiz-explain hidden" id="quiz-ex"></div>
        <div id="quiz-next-slot"></div>`;
      inner.querySelectorAll('.quiz-opt').forEach((b) => b.addEventListener('click', () => answer(q, Number(b.dataset.i))));
      inner.querySelector('#quiz-listen')?.addEventListener('click', () => speakQuizQuestion(q));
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
        speakQuizFeedback(q, true);
        state.zoneStamps[id] += 1; state.stamps += 1; state.score += 10;
        const zDone = state.zoneStamps[id] >= goal;
        if (zDone) state.zonesDone.add(id);
        saveProgress(); syncCenter(); updateHud(); renderPanel();
        if (zDone) sfx.sfxDoor(); else sfx.sfxStamp();
        const msg = zDone ? t('play.zoneDoneToast', { name: zName(z) }) : t('play.stampToast', { n: state.stamps });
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
        speakQuizFeedback(q, false);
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
          <p>${esc(t('play.zoneFinishSub', { name: zName(z), goal }))}</p>
          <div class="complete-stats">
            <div class="cstat"><b>${state.zoneStamps[id]} / ${goal}</b><span>${esc(t('home.stamps', { n: goal }))}</span></div>
            <div class="cstat"><b>${state.stamps} / ${STAMP_TOTAL}</b><span>${esc(t('play.stampBadge', { n: state.stamps }).split(' ')[0])}</span></div>
            <div class="cstat"><b>${state.score}</b><span>${esc(t('play.score'))}</span></div>
          </div>
          <button type="button" class="btn ${allDone ? 'btn-green' : 'btn-blue'} btn-big" id="quiz-next-btn" style="width:100%">${esc(allDone ? t('play.actExit') : t('play.zoneFinishBtn'))}</button>
        </div>`;
      inner.querySelector('#quiz-next-btn').addEventListener('click', () => {
        closeModal(); activeZone = null; stopNeuralSpeak();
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
    if (queue.busy) cancelCommands();
    standIfSeated();
    setBubble(`${t('play.cmdGoing')} 🚪 EXIT`);
    const via = routeVia(avatar.root.position, s);
    walkTarget(s.x, s.z, () => {
      setBubble(t('play.exitArrive'));
      setTimeout(() => { if (!cleanedUp && !state.finished) escapeRun(); }, 260);
    }, via);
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
    const barRow = (s) => `<div class="cbar-row"><span class="lb">${s.zone.emoji} ${esc(zShort(s.zone))}</span><span class="bar"><i style="width:${s.pct}%;background:${s.pct >= 70 ? 'linear-gradient(90deg,#52dfa1,#16a566)' : 'linear-gradient(90deg,#ffb07a,#e2564a)'}"></i></span><span>${s.pct}%</span></div>`;
    openModal(`
      <div class="quiz-result">
        <button class="x" data-close aria-label="${esc(t('common.close'))}">${ICON_X}</button>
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
          ${weak.length ? `<div style="font-weight:900;color:#b02a1f;margin-top:8px">${esc(t('admin.weakTitle'))}: ${weak.map((s) => `${esc(zShort(s.zone))} ${s.pct}%`).join(', ')}</div>` : `<div style="font-size:13px;color:#0c7a4c;font-weight:900;margin-top:8px">${esc(t('play.completeNone'))}</div>`}
          ${strong.length ? `<div style="font-weight:900;color:#0c7a4c;margin-top:6px">${esc(t('play.strongTitle'))}: ${strong.map((s) => `${esc(zShort(s.zone))} ${s.pct}%`).join(', ')}</div>` : ''}
        </div>
        <div class="row" style="justify-content:center;margin-top:14px">
          <button type="button" class="btn btn-amber" id="pg-again">${esc(t('play.again'))}</button>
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

  // 타이머는 이름을 정한 뒤 startGame()에서 시작합니다 (이름 모달이 떠 있는 동안에는 00:00 그대로).
  let timerId = 0;
  function startTimer() {
    if (timerId) return;
    const el = root.querySelector('#pg-time'); if (el) el.textContent = '00:00';
    timerId = setInterval(() => {
      if (cleanedUp) return;
      const e = root.querySelector('#pg-time'); if (e) e.textContent = fmtTime(Date.now() - state.startedAt);
    }, 500);
  }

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
    if (rotHold) { const nowRot = performance.now(); const rdt = Math.min(0.12, Math.max(0, (nowRot - (rotHold.last || nowRot)) / 1000)); rotHold.last = nowRot; const d = rotHold.dir * ROT_SPEED * rdt; orbit.state.theta += d; rotHold.applied += Math.abs(d); }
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
    startTimer();
    syncCenter(); updateHud(); renderPanel();
    avatar.root.position.set(0, 0, 4.5);
    avatar.root.rotation.y = Math.PI;
    orbit.state.theta = 0; orbit.state.phi = isSmall ? 1.16 : 1.14; orbit.state.dist = isSmall ? 9.8 : 8.0;
    orbit.state.target.set(0, 1.05, 4.5 - CAM_AHEAD);
    orbit.apply();
    const rec = ZONES.find((z) => !state.zonesDone.has(z.id));
    if (state.resumed) { toast(t('play.resumeToast', { n: state.stamps }), 2600); setBubble(t('play.resumeToast', { n: state.stamps })); }
    else if (state.stamps >= STAMP_TOTAL) setBubble(t('play.descExit'));
    else if (rec) setBubble(t('play.descZone', { name: zName(rec), have: state.zoneStamps[rec.id], goal: rec.stamps }));
    if (pendingZone) {
      const zid = pendingZone; pendingZone = null;
      setTimeout(() => { if (!cleanedUp && !state.zonesDone.has(zid)) visitZone(zid); }, 700);
    }
  }

  window.__uyfPlay = {
    state, center, avatar, engine, orbit, queue, vmode, benches: center.benches,
    get started() { return started; },
    get plans() { return plans; },
    get currentQ() { return currentQ; },
    get activeZone() { return activeZone; },
    get near() { return nearEl && !nearEl.hidden ? { kind: nearEl.dataset.kind, id: nearEl.dataset.id, text: nearEl.textContent } : null; },
    actions: {
      enterName(v) { const nm = String(v || '').trim(); if (nm) store.saveName(nm); beginGame(nm); },
      skipName() { beginGame(t('play.guest')); },
      openZone, visitZone, visitExit, escapeRun, visitExitNow: () => visitExit(), leave,
      walkTarget, startDirWalk, stopMoving,
      runCommand(text) { const cmds = parseCommands(text); runCommands(cmds); return cmds; },
      runChain(text) { const cmds = parseChainCommands(text); runCommands(cmds); return cmds; },
      parse(text) { return parseCommands(text).map((c) => ({ kind: c.kind, id: c.id, dest: c.dest, actionId: c.actionId, label: c.label })); },
      parseChain(text) { return parseChainCommands(text).map((c) => ({ kind: c.kind, id: c.id, dest: c.dest, actionId: c.actionId, label: c.label, chainLast: c.chainLast })); },
      cancelCommands, stopMoving, standIfSeated,
      quick(id) { const c = findQuickCommand(id); if (c) { cancelCommands(); stopMoving(); runCommands([c]); } return c; },
      answerText(choice) { const b = document.querySelector(`#quiz-opts .quiz-opt[data-i="${choice}"]`); if (b) b.click(); },
      nextBtn() { const b = document.querySelector('#quiz-next-btn'); if (b) b.click(); },
    },
  };

  // 저장된 이름이 있으면 바로 시작, 없으면 이름 모달에서 이름을 정하거나 '이름 없이 바로 체험'을 고른 뒤에만 타이머·진행도를 시작합니다.
  if (savedName) { state.learner = savedName; started = true; startGame(); }
  else { showNameModal(); }

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    clearInterval(timerId);
    if (modalClickHandler) { try { document.getElementById('modal-root')?.removeEventListener('click', modalClickHandler, true); } catch (_) {} modalClickHandler = null; }
    try { stopNeuralSpeak(); } catch (_) {}
    try { queue.cancel(); } catch (_) {}
    try { if (ballFx) ballFx.stop(); } catch (_) {}
    try { cmdRecog && cmdRecog.stop(); } catch (_) {}
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    window.removeEventListener('blur', onWindowBlur);
    try { panelObserver.disconnect(); } catch (_) {}
    window.removeEventListener('resize', onPanelResize);
    orbit.dispose();
    engine.dispose();
  }
  return { cleanup };
}
