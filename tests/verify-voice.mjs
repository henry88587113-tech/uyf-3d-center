// 한국어 음성 이동·동작 명령 파서 테스트 (24+ 케이스 + 빠른 명령 칩 + 목적지 좌표)
import { parseCommands, quickMoveCommands, quickActionCommands, findQuickCommand, DEST } from '../js/data/move-commands.js';
import { STATIONS, ZONE_IDS } from '../js/data/center.js';

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('  ✗ FAIL:', msg); } }

const cases = [
  ['바리스타 존으로 가', [{ kind: 'goto', dest: 'barista' }]],
  ['체육관으로 가', [{ kind: 'goto', dest: 'gym' }]],
  ['농구장으로 가', [{ kind: 'goto', dest: 'gym' }]],
  ['풋살 하러 가', [{ kind: 'goto', dest: 'gym' }]],
  ['한국사 존으로 가', [{ kind: 'goto', dest: 'history' }]],
  ['역사 존으로 가', [{ kind: 'goto', dest: 'history' }]],
  ['큐로봇 존으로 가', [{ kind: 'goto', dest: 'science' }]],
  ['실험실로 가', [{ kind: 'goto', dest: 'science' }]],
  ['과학 존으로 가', [{ kind: 'goto', dest: 'science' }]],
  ['출구로 가', [{ kind: 'goto', dest: 'exit' }]],
  ['수련관 로비로 가', [{ kind: 'goto', dest: 'lobby' }]],
  ['앞으로 걸어가', [{ kind: 'walk', id: 'forward' }]],
  ['뒤로 가', [{ kind: 'walk', id: 'back' }]],
  ['왼쪽으로 가', [{ kind: 'walk', id: 'left' }]],
  ['오른쪽으로 가', [{ kind: 'walk', id: 'right' }]],
  ['손 흔들어', [{ kind: 'action', actionId: 'wave' }]],
  ['앉아', [{ kind: 'action', actionId: 'sit' }]],
  ['일어나', [{ kind: 'action', actionId: 'stand' }]],
  ['인사해', [{ kind: 'action', actionId: 'greet' }]],
  ['신나게 춤춰', [{ kind: 'action', actionId: 'cheer' }]],
  ['멈춰', [{ kind: 'stop' }]],
  ['문제 풀어', [{ kind: 'quiz' }]],
  ['바리스타 존으로 가 손 흔들어', [{ kind: 'goto', dest: 'barista' }, { kind: 'action', actionId: 'wave' }]],
  ['앞으로 걸어가 오른쪽으로 가', [{ kind: 'walk', id: 'forward' }, { kind: 'walk', id: 'right' }]],
  ['한국사 존으로 가서 문제 풀어', [{ kind: 'goto', dest: 'history' }]],
  ['큐로봇 존으로 가 앉아', [{ kind: 'goto', dest: 'science' }, { kind: 'action', actionId: 'sit' }]],
  ['', []],
  ['아무 말', []],
];

for (const [text, expected] of cases) {
  const got = parseCommands(text);
  const simple = got.map((c) => ({ kind: c.kind, id: c.id, dest: c.dest, actionId: c.actionId }));
  const exp = expected.map((e) => ({ kind: e.kind, ...(e.id ? { id: e.id } : {}), ...(e.dest ? { dest: e.dest } : {}), ...(e.actionId ? { actionId: e.actionId } : {}) }));
  // kind/세부 필드만 비교
  const norm = (arr) => arr.map((c) => `${c.kind}:${c.kind === 'goto' ? c.dest : c.kind === 'walk' ? c.id : c.kind === 'action' ? c.actionId : ''}`).join('>');
  const gotStr = norm(simple), expStr = norm(exp);
  ok(gotStr === expStr, `"${text}" → 기대 ${expStr || '(없음)'} / 실제 ${gotStr || '(없음)'}`);
}

// 빠른 명령 칩
const qm = quickMoveCommands();
ok(qm.length === 10, `이동 빠른 명령 10개 (${qm.length})`);
ok(qm.some((c) => c.kind === 'stop'), '멈춰 칩 포함');
ZONE_IDS.forEach((z) => ok(qm.some((c) => c.kind === 'goto' && c.dest === z), `${z} 이동 칩 포함`));
ok(qm.some((c) => c.kind === 'goto' && c.dest === 'exit'), '출구 이동 칩 포함');
['forward', 'back', 'left', 'right'].forEach((id) => ok(qm.some((c) => c.id === id), `${id} 방향 칩 포함`));
const qa = quickActionCommands();
ok(qa.length === 4, `동작 빠른 명령 4개 (${qa.length})`);
['wave', 'sit', 'stand', 'greet'].forEach((aid) => ok(qa.some((c) => c.actionId === aid), `${aid} 동작 칩 포함`));
ok(findQuickCommand('goto-barista')?.dest === 'barista', 'findQuickCommand(goto-barista)');
ok(findQuickCommand('act-wave')?.anim === 'greet', 'findQuickCommand(act-wave).anim = greet');
ok(findQuickCommand('nope') === null, '없는 id는 null');

// 목적지 좌표가 STATIONS와 일치하는지
Object.keys(STATIONS).forEach((k) => {
  ok(DEST[k] && DEST[k].x === STATIONS[k].x && DEST[k].z === STATIONS[k].z, `DEST.${k} 좌표 = STATIONS.${k}`);
});
ok(Object.keys(DEST).length === 6, 'DEST 6곳 (lobby + 4 zones + exit)');

console.log(`\n${fail === 0 ? '✅ PASS' : '❌ FAIL'} — 음성 명령 파서 ${pass} 통과 / ${fail} 실패`);
process.exit(fail === 0 ? 0 : 1);
