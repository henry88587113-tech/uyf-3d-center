// 문제은행 전수 감사 — 60문항 · 단일 정답 · 오타 · 중복 출제 0건
import { QUESTIONS, bankCount, auditBank, validateQuestion, buildRoundPlan, buildQuizOnlySet } from '../js/data/questions.js';
import { ZONES, ZONE_IDS, STAMP_TOTAL, zoneById } from '../js/data/center.js';

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('  ✗ FAIL:', msg); } }
function section(name, fn) { console.log('▶ ' + name); fn(); }

section('문항 수 · 존별 구성', () => {
  ok(bankCount() === 60, `총 60문항 (실제 ${bankCount()})`);
  ZONE_IDS.forEach((z) => {
    const list = QUESTIONS.filter((q) => q.zone === z);
    ok(list.length === 15, `${z} 15문항 (실제 ${list.length})`);
    ok(list.filter((q) => q.level === 'e').length === 9, `${z} 초등 9문항`);
    ok(list.filter((q) => q.level === 'm').length === 6, `${z} 중등 6문항`);
  });
  ok(STAMP_TOTAL === 10, '스탬프 목표 합계 10');
  ok(ZONES.map((z) => z.stamps).join(',') === '3,2,2,3', '존 스탬프 목표 3·2·2·3');
});

section('단일 정답 · 형식 자동 감사', () => {
  const audit = auditBank();
  ok(audit.ok, 'auditBank 통과' + (audit.problems.length ? ' -> ' + audit.problems.slice(0, 5).join(' | ') : ''));
  ok(audit.total === 60, 'audit total 60');
});

section('정답 위치 편중 점검 (원본)', () => {
  const dist = [0, 0, 0, 0];
  QUESTIONS.forEach((q) => dist[q.answer]++);
  for (let i = 0; i < 4; i++) ok(dist[i] >= 10 && dist[i] <= 20, `정답 ${i + 1}번 ${dist[i]}문항 (10~20 사이)`);
  console.log('    정답 분포:', dist.join(' / '));
});

section('오타 · 표기 점검', () => {
  QUESTIONS.forEach((q) => {
    const problems = validateQuestion(q);
    ok(problems.length === 0, `${q.id}: ${problems.join(', ')}`);
    const texts = [q.q, ...q.options, q.explain];
    texts.forEach((s) => {
      ok(!/[A-Za-z]{20,}/.test(s), `${q.id}: 영문 20자 이상 이상값`);
      ok(!/(.{2,})\1{2,}/.test(s), `${q.id}: 같은 글자 3회 반복`);
      ok(!/\bundefined\b|\bnull\b|\bNaN\b/.test(s), `${q.id}: undefined/null 문자열`);
    });
    ok(q.options.every((o) => o.length <= 60), `${q.id}: 보기 길이 60자 이하`);
  });
  // 문제 문장 중복 0건
  const seen = new Set();
  QUESTIONS.forEach((q) => {
    const k = q.q.replace(/\s+/g, '').toLowerCase();
    ok(!seen.has(k), `문제 문장 중복: ${q.id}`);
    seen.add(k);
  });
});

section('한 판 문제 세트 (중복 0건 · 보기 섞임)', () => {
  const plan = buildRoundPlan(ZONES, { seed: 20261220 });
  const used = new Set();
  let dup = 0, mismatch = 0, totalItems = 0;
  const answerDist = [0, 0, 0, 0];
  ZONE_IDS.forEach((z) => {
    ok(plan[z].length === 6, `${z} 세트 6문항 (스탬프 목표 ${zoneById(z).stamps}개보다 여유)`);
    ok(plan[z].length >= zoneById(z).stamps, `${z} 세트가 스탬프 목표 이상`);
    plan[z].forEach((q) => {
      totalItems++;
      if (used.has(q.id)) dup++;
      used.add(q.id);
      const origin = QUESTIONS.find((x) => x.id === q.id);
      if (!origin || q.options[q.answer] !== origin.options[origin.answer]) mismatch++;
      answerDist[q.answer]++;
    });
  });
  ok(dup === 0, `한 판 전체 중복 문항 0건 (중복 ${dup})`);
  ok(mismatch === 0, `보기 섞기 후에도 정답 텍스트 일치 (불일치 ${mismatch})`);
  ok(totalItems === 24, `4개 존 × 6 = 24문항 (${totalItems})`);
  console.log('    세트 정답 위치 분포:', answerDist.join(' / '));

  // 여러 시드에서도 중복 0건 + 정답 위치가 한쪽에 몰리지 않는지
  let allOk = true;
  for (let seed = 1; seed <= 40; seed++) {
    const p = buildRoundPlan(ZONES, { seed });
    const ids = new Set();
    ZONE_IDS.forEach((z) => p[z].forEach((q) => {
      if (ids.has(q.id)) allOk = false;
      ids.add(q.id);
      const o = QUESTIONS.find((x) => x.id === q.id);
      if (!o || q.options[q.answer] !== o.options[o.answer]) allOk = false;
      if (new Set(q.options).size !== 4) allOk = false;
    }));
  }
  ok(allOk, '시드 1~40 반복: 중복 0건 · 정답 일치 · 보기 4개 유지');
  // 한 시드에서 정답이 1번에 고정되지 않는지 (최소 2종류 이상 위치)
  const p2 = buildRoundPlan(ZONES, { seed: 7 });
  const posSet = new Set();
  ZONE_IDS.forEach((z) => p2[z].forEach((q) => posSet.add(q.answer)));
  ok(posSet.size >= 3, `세트 정답 위치가 다양함 (${[...posSet].join(',')})`);
});

section('📝 문제 풀이만 세트', () => {
  const all = buildQuizOnlySet('all', { seed: 11 });
  ok(all.length === 15, `전체 세트 15문항 (${all.length})`);
  ok(new Set(all.map((q) => q.id)).size === 15, '전체 세트 중복 0');
  ok(ZONE_IDS.every((z) => all.some((q) => q.zone === z)), '전체 세트에 4개 존 모두 포함');
  ZONE_IDS.forEach((z) => {
    const set = buildQuizOnlySet(z, { seed: 11 });
    ok(set.length === 10, `${z} 세트 10문항 (${set.length})`);
    ok(new Set(set.map((q) => q.id)).size === 10, `${z} 세트 중복 0`);
    ok(set.every((q) => q.zone === z), `${z} 세트는 해당 존 문제만`);
    ok(set.every((q) => { const o = QUESTIONS.find((x) => x.id === q.id); return o && q.options[q.answer] === o.options[o.answer]; }), `${z} 세트 정답 텍스트 일치`);
  });
});

console.log(`\n${fail === 0 ? '✅ PASS' : '❌ FAIL'} — 문제은행 감사 ${pass} 통과 / ${fail} 실패`);
process.exit(fail === 0 ? 0 : 1);
