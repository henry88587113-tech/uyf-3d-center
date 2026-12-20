// 의왕시청소년수련관 3D 체험관 — 한국어 음성 이동 · 동작 명령 (파서 + 원클릭 빠른 명령 칩)
// 예: "바리스타 존으로 가" · "체육관으로 가" · "한국사 존으로 가" · "큐로봇 존으로 가"
//     · "앞으로 걸어가" · "손 흔들어" · "앉아" · "일어나" · "문제 풀어" · "멈춰"
import { STATIONS } from './center.js?v=20261220-polish1';
import { splitChain } from '../core/action-queue.js?v=20261220-polish1';

// 카페·존 목적지 좌표 (x, z) — center.js STATIONS 기준
export const DEST = {
  lobby: { ...STATIONS.lobby, label: '수련관 로비', emoji: '🏛️' },
  barista: { ...STATIONS.barista, label: '바리스타·진로 존', emoji: '☕' },
  gym: { ...STATIONS.gym, label: '농구·풋살 체육관 존', emoji: '🏀' },
  history: { ...STATIONS.history, label: '한국사·교양 존', emoji: '📜' },
  science: { ...STATIONS.science, label: '실험과학·큐로봇 존', emoji: '🔬' },
  exit: { ...STATIONS.exit, label: '출구(EXIT)', emoji: '🚪' },
};

// 카메라 기준 상대 방향: vec = [오른쪽(+), 앞쪽(+)]
export const DIR_DEFS = [
  { id: 'forward', keys: ['앞으로', '앞쪽', '전진', '직진', '앞', 'go forward', 'go straight', 'forward', 'straight'], vec: [0, 1], label: '앞으로 걸어가', chip: '⬆️ 앞으로 걸어가' },
  { id: 'back', keys: ['뒤로', '뒤쪽', '뒷쪽', '후진', '뒤', '돌아가', 'go back', 'go backward', 'backward', 'back'], vec: [0, -1], label: '뒤로 가', chip: '⬇️ 뒤로 가' },
  { id: 'left', keys: ['왼쪽', '좌측', '좌회전', '왼편', '왼쪽봐', 'go left', 'turn left', 'walk left', 'left'], vec: [-1, 0], label: '왼쪽으로 가', chip: '⬅️ 왼쪽으로 가' },
  { id: 'right', keys: ['오른쪽', '우측', '우회전', '오른편', '오른쪽봐', 'go right', 'turn right', 'walk right', 'right'], vec: [1, 0], label: '오른쪽으로 가', chip: '➡️ 오른쪽으로 가' },
];

export const GOTO_DEFS = [
  { id: 'goto-barista', dest: 'barista', keys: ['바리스타', '카페', '커피'], label: '바리스타 존으로 가', chip: '☕ 바리스타 존으로 가' },
  { id: 'goto-gym', dest: 'gym', keys: ['체육관', '농구', '풋살', '농구장'], label: '체육관으로 가', chip: '🏀 체육관으로 가' },
  { id: 'goto-history', dest: 'history', keys: ['한국사', '역사', '교양'], label: '한국사 존으로 가', chip: '📜 한국사 존으로 가' },
  { id: 'goto-science', dest: 'science', keys: ['큐로봇', '실험과학', '실험', '과학', '로봇'], label: '큐로봇 존으로 가', chip: '🔬 큐로봇 존으로 가' },
  { id: 'goto-exit', dest: 'exit', keys: ['출구', '엑시트', '비상구', 'exit'], label: '출구로 가', chip: '🚪 출구로 가' },
  { id: 'goto-lobby', dest: 'lobby', keys: ['로비', '안내데스크', '중앙', '입구'], label: '수련관 로비로 가', chip: '🏛️ 로비로 가' },
];

export const QUIZ_DEF = { id: 'quiz', keys: ['문제', '퀴즈', '풀어', '풀자', 'quiz', 'solve'], label: '문제 풀어', chip: '📝 문제 풀어' };
export const STOP_DEF = { id: 'stop', keys: ['멈춰', '멈춰줘', '멈춰요', '정지', '그만', '스톱', 'stop', 'freeze', 'halt'], label: '멈춰', chip: '⏹️ 멈춰' };

// 아바타 동작 명령 (3D 아바타가 실제로 따라 함)
export const ACTIONS = [
  { id: 'wave', keys: ['손 흔들어', '손흔들', '흔들어', '손을 흔들', 'wave', '안녕'], anim: 'greet', ko: '손 흔들어', chip: '👋 손 흔들어', emoji: '👋' },
  { id: 'sit', keys: ['앉아', '앉아줘', '앉기', 'sit'], anim: 'sit', ko: '앉아', chip: '🪑 앉아', emoji: '🪑' },
  { id: 'stand', keys: ['일어나', '일어서', '일어나줘', 'stand'], anim: 'stand', ko: '일어나', chip: '🧍 일어나', emoji: '🧍' },
  { id: 'greet', keys: ['인사해', '인사', '절해', '경례', '고개 숙여', 'bow'], anim: 'bow', ko: '인사해', chip: '🙇 인사해', emoji: '🙇' },
  { id: 'cheer', keys: ['신나', '춤춰', '기뻐', '만세', 'celebrate', 'dance'], anim: 'celebrate', ko: '신나게 춤춰', chip: '🎉 신나게', emoji: '🎉' },
  { id: 'shoot', keys: ['슛', '슈팅', '농구공', '골인', 'shoot'], anim: 'shoot', ko: '슛!', chip: '🏀 슛!', emoji: '🏀' },
];

// 폴백 원클릭 빠른 명령 (음성 인식이 안 되는 브라우저·마이크 거부 시에도 한 번에 실행)
export const QUICK_MOVE_IDS = ['forward', 'back', 'left', 'right', 'goto-barista', 'goto-gym', 'goto-history', 'goto-science', 'goto-exit', 'stop'];
export const QUICK_ACTION_IDS = ['wave', 'sit', 'stand', 'greet'];

export function quickMoveCommands() {
  return QUICK_MOVE_IDS.map((id) => {
    if (id === STOP_DEF.id) return { ...STOP_DEF, kind: 'stop' };
    const d = DIR_DEFS.find((x) => x.id === id);
    if (d) return { ...d, kind: 'walk' };
    const g = GOTO_DEFS.find((x) => x.id === id);
    return { ...g, kind: 'goto' };
  });
}

export function quickActionCommands() {
  return QUICK_ACTION_IDS.map((aid) => {
    const a = ACTIONS.find((x) => x.id === aid);
    if (!a) return null;
    return { id: 'act-' + a.id, kind: 'action', actionId: a.id, anim: a.anim, label: a.ko, chip: a.chip, emoji: a.emoji, ko: a.ko };
  }).filter(Boolean);
}

export function findQuickCommand(id) {
  return [...quickMoveCommands(), ...quickActionCommands()].find((c) => c.id === id) || null;
}

function normText(text) {
  return String(text || '').toLowerCase().replace(/[\s.,!?~·'"’“”()[\]-]/g, '');
}

function earliestIndex(norm, keys) {
  let best = -1, bestKey = '';
  keys.forEach((k) => {
    const kk = normText(k);
    if (!kk) return;
    const i = norm.indexOf(kk);
    if (i >= 0 && (best < 0 || i < best || (i === best && kk.length > bestKey.length))) { best = i; bestKey = kk; }
  });
  return { idx: best, key: bestKey };
}

/**
 * 한국어 문장에서 이동/동작 명령을 순서대로 뽑아낸다.
 * 예: "바리스타 존으로 가 앞으로 걸어가 손 흔들어" → [goto-barista, forward, wave]
 * @returns {Array<object>} 명령 배열 (없으면 [])
 */
export function parseCommands(text) {
  const norm = normText(text);
  if (!norm) return [];
  const out = [];

  // 1) 방향 명령 (여러 개 허용: "앞으로 가 오른쪽으로 가")
  DIR_DEFS.forEach((d) => {
    const hit = earliestIndex(norm, d.keys);
    if (hit.idx >= 0) out.push({ idx: hit.idx, kind: 'walk', id: d.id, vec: d.vec, label: d.label, chip: d.chip });
  });

  // 2) 목적지 이동 (가장 먼저 나온 하나)
  let gotoBest = null;
  GOTO_DEFS.forEach((g) => {
    const hit = earliestIndex(norm, g.keys);
    if (hit.idx >= 0 && (!gotoBest || hit.idx < gotoBest.idx || (hit.idx === gotoBest.idx && hit.key.length > gotoBest.key.length))) {
      gotoBest = { idx: hit.idx, kind: 'goto', id: g.id, dest: g.dest, label: g.label, chip: g.chip };
    }
  });
  if (gotoBest) { gotoBest.look = /봐|보기|보고|구경|둘러|정면/.test(text); out.push(gotoBest); }
  // 3) 문제 풀어 (목적지 명령이 없을 때만)
  if (!gotoBest) {
    const qHit = earliestIndex(norm, QUIZ_DEF.keys);
    if (qHit.idx >= 0) out.push({ idx: qHit.idx, kind: 'quiz', id: QUIZ_DEF.id, label: QUIZ_DEF.label, chip: QUIZ_DEF.chip });
  }

  // 4) 멈춰
  const stopHit = earliestIndex(norm, STOP_DEF.keys);
  if (stopHit.idx >= 0) out.push({ idx: stopHit.idx, kind: 'stop', id: STOP_DEF.id, label: STOP_DEF.label, chip: STOP_DEF.chip });

  // 5) 동작 명령 — 가장 먼저·가장 길게 일치하는 행동 하나
  let actBest = null;
  ACTIONS.forEach((a) => {
    a.keys.forEach((k) => {
      const kk = normText(k);
      if (!kk) return;
      const i = norm.indexOf(kk);
      if (i >= 0 && (!actBest || i < actBest.idx || (i === actBest.idx && kk.length > actBest.key.length))) {
        actBest = { idx: i, key: kk, action: a };
      }
    });
  });
  if (actBest) {
    const a = actBest.action;
    out.push({ idx: actBest.idx, kind: 'action', id: 'act-' + a.id, actionId: a.id, anim: a.anim, label: a.ko, chip: a.chip, emoji: a.emoji, ko: a.ko });
  }

  // 순서대로 정렬 + 같은 종류(동작·목적지)는 먼저 나온 것만
  out.sort((a, b) => a.idx - b.idx);
  const seen = new Set();
  const dedup = [];
  out.forEach((c) => {
    const k = c.kind === 'action' ? 'action' : c.kind === 'goto' ? 'goto' : c.id;
    if (seen.has(k)) return;
    seen.add(k);
    dedup.push(c);
  });
  return dedup;
}

/**
 * 연속 명령 문장 파서 — "바리스타 존 가서 인사해" → [goto barista, greet]
 * · 문장을 연결 어미(…서 · …가서 · …하고 · 그리고 · 쉼표)로 나눠, 조각별로 parseCommands 를 돌려 순서대로 이어 붙입니다.
 * @returns {Array<object>} chainIndex · chainLast 가 붙은 명령 배열
 */
export function parseChainCommands(text) {
  const clauses = splitChain(text);
  const out = [];
  clauses.forEach((cl) => {
    const cmds = parseCommands(cl);
    cmds.forEach((c) => out.push({ ...c, clause: cl }));
  });
  out.forEach((c, i) => { c.chainIndex = i; c.chainLast = i === out.length - 1; });
  return out;
}

