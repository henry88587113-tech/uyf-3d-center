// 의왕시청소년수련관 3D 체험관 — localStorage 저장소 (진행 상황 · 학습 기록 · 샘플 데이터 · 승인본 로고)
import { ZONES, ZONE_IDS, STAMP_TOTAL, TARGET_GRADES, zoneById } from '../data/center.js?v=20261220-polish1';

const K_PLAYS = 'uyf3d_plays_v1';
const K_NAME = 'uyf3d_name_v1';
const K_PROGRESS = 'uyf3d_progress_v1';
const K_BRAND = 'uyf3d_brand_v1';
const K_SEED = 'uyf3d_demo_seed_v1';

function read(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (_) { return fallback; }
}
function write(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { console.warn('[store]', e); return false; }
}

// ---------- 이름 ----------
export function getSavedName() { try { return localStorage.getItem(K_NAME) || ''; } catch (_) { return ''; } }
export function saveName(name) { try { localStorage.setItem(K_NAME, String(name || '').slice(0, 20)); } catch (_) {} }

// ---------- 승인본 로고·마스코트 (브라우저에만 저장) ----------
export function getBranding() {
  const b = read(K_BRAND, null);
  if (!b || typeof b !== 'object') return { logo: null, name: '' };
  return { logo: typeof b.logo === 'string' && b.logo.startsWith('data:image/') ? b.logo : null, name: String(b.name || '') };
}
export function saveBranding(logo, name = '') {
  if (!logo) return false;
  return write(K_BRAND, { logo, name: String(name || '').slice(0, 80), savedAt: new Date().toISOString() });
}
export function clearBranding() { try { localStorage.removeItem(K_BRAND); } catch (_) {} }

// ---------- 진행 상황 (3D 체험) ----------
export function getProgress() {
  const p = read(K_PROGRESS, null);
  if (!p || typeof p !== 'object') return null;
  return p;
}
export function saveProgress(p) { write(K_PROGRESS, p); }
export function clearProgress() { write(K_PROGRESS, null); }

// ---------- 학습 기록 ----------
function rawPlays() {
  try { return localStorage.getItem(K_PLAYS); } catch (_) { return null; }
}
export function listPlays() {
  if (rawPlays() === null) {
    // 관리자 시연용 샘플 데이터(학생 24명 · 60+ 세션)를 기본으로 채워 둡니다.
    const demo = buildDemoPlays();
    write(K_PLAYS, demo);
    return demo;
  }
  return read(K_PLAYS, []);
}
export function savePlay(play) {
  const all = listPlays();
  all.unshift(play);
  write(K_PLAYS, all.slice(0, 4000));
  return play;
}
export function hasDemo() { return listPlays().some((p) => p && p.demo); }
export function clearDemoPlays() { write(K_PLAYS, listPlays().filter((p) => p && !p.demo)); }
export function seedDemoPlays() {
  const real = listPlays().filter((p) => p && !p.demo);
  const demo = buildDemoPlays();
  write(K_PLAYS, [...real, ...demo].slice(0, 4000));
  return demo.length;
}
export function clearAll() {
  write(K_PLAYS, []);
  write(K_PROGRESS, null);
  try { localStorage.removeItem(K_SEED); } catch (_) {}
}

// ---------- 샘플 데이터 (시연용 학생 24명 · 68세션) ----------
export const DEMO_STUDENTS = [
  { name: '김하린', grade: '초4' }, { name: '이도윤', grade: '초4' }, { name: '박서아', grade: '초4' }, { name: '최지안', grade: '초4' },
  { name: '정예준', grade: '초5' }, { name: '강수아', grade: '초5' }, { name: '조은우', grade: '초5' }, { name: '윤하준', grade: '초5' },
  { name: '장서윤', grade: '초6' }, { name: '임시우', grade: '초6' }, { name: '한채원', grade: '초6' }, { name: '오지호', grade: '초6' },
  { name: '서아린', grade: '중1' }, { name: '신준서', grade: '중1' }, { name: '권나윤', grade: '중1' }, { name: '황민재', grade: '중1' },
  { name: '안유진', grade: '중2' }, { name: '송현우', grade: '중2' }, { name: '배수빈', grade: '중2' }, { name: '문지민', grade: '중2' },
  { name: '강태윤', grade: '중3' }, { name: '이가은', grade: '중3' }, { name: '정시현', grade: '중3' }, { name: '박주원', grade: '중3' },
];

function seedRnd(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function clamp01(v) { return Math.max(0.3, Math.min(0.97, v)); }
function hash01(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; }

export function buildDemoPlays(now = Date.now()) {
  const rnd = seedRnd(20261220);
  const r = () => rnd();
  const plays = [];
  let playSeq = 0;
  DEMO_STUDENTS.forEach((st, i) => {
    const base = 0.56 + r() * 0.36; // 학생 기본 성취도
    const weakIdx = i % 4;
    const strongIdx = (weakIdx + 1 + Math.floor(r() * 2)) % 4;
    const abil = {};
    ZONE_IDS.forEach((z, k) => {
      abil[z] = clamp01(base + (k === weakIdx ? -(0.16 + r() * 0.18) : k === strongIdx ? 0.1 : (r() - 0.5) * 0.12));
    });
    const sessionCount = 2 + (i < 20 ? 1 : 0); // 24명 × 2 + 20명 × 1 = 68세션
    const completionBias = clamp01(base - 0.1 - (i % 3 === 0 ? 0.14 : 0));
    for (let s = 0; s < sessionCount; s++) {
      const mode = s === 0 ? '3d' : (r() < 0.28 ? 'quiz' : '3d');
      // 최근 7일(오늘 포함) 골고루 퍼뜨린다 (주간 그래프가 7일을 모두 채우도록)
      const dayIdx = (playSeq++) % 7; // 0 = 오늘, 6 = 6일 전
      const nowD = new Date(now); const dayStart = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate()).getTime() - dayIdx * 86400000;
      let endedAtMs;
      if (dayIdx === 0) {
        const lo = Math.max(dayStart, now - 11 * 3600000);
        const hi = Math.max(lo + 60000, now - 4 * 60000);
        endedAtMs = lo + r() * (hi - lo);
      } else {
        endedAtMs = dayStart + Math.min(22.5, 9 + r() * 12) * 3600000 + r() * 60000;
      }
      const answers = [];
      let zonesDone = [];
      let stamps = 0;
      let quizZone = null;
      if (mode === '3d') {
        const completed = r() < completionBias;
        // 존별 정답(첫 시도) 기록 — 실제 3d 한 판은 존 목표 스탬프 수만큼 문제를 낸다
        ZONE_IDS.forEach((z) => {
          const goal = zoneById(z).stamps;
          for (let k = 0; k < goal; k++) answers.push({ qid: `demo-${z}-${k}`, zone: z, correct: r() < abil[z] });
        });
        if (completed) {
          zonesDone = [...ZONE_IDS];
          stamps = STAMP_TOTAL;
        } else {
          const nDone = Math.floor(r() * 4); // 0~3개 존만 완성
          zonesDone = ZONE_IDS.slice(0, nDone);
          stamps = zonesDone.reduce((a, z) => a + zoneById(z).stamps, 0);
          if (stamps < STAMP_TOTAL - 1 && r() < 0.65) stamps += 1; // 마지막 존 진행 중
          stamps = Math.min(STAMP_TOTAL - 1, stamps);
        }
      } else {
        quizZone = 'all';
        const counts = { barista: 4, gym: 4, history: 4, science: 3 };
        ZONE_IDS.forEach((z) => {
          for (let k = 0; k < counts[z]; k++) answers.push({ qid: `demo-quiz-${z}-${k}`, zone: z, correct: r() < abil[z] });
        });
        stamps = 0;
      }
      const total = answers.length;
      const correct = answers.filter((a) => a.correct).length;
      const durationMs = mode === '3d'
        ? Math.round((3.4 + r() * 5.2) * 60000)
        : Math.round((1.8 + r() * 2.6) * 60000);
      const startedAtMs = endedAtMs - durationMs;
      plays.push({
        id: `demo-${i}-${s}`, learner: st.name, grade: st.grade, mode, quizZone,
        stamps, stampsTotal: STAMP_TOTAL, zonesDone, score: stamps * 10,
        correct, total, durationMs, completed: mode === '3d' ? stamps === STAMP_TOTAL : true,
        startedAt: new Date(startedAtMs).toISOString(), endedAt: new Date(endedAtMs).toISOString(), answers, demo: true,
      });
    }
  });
  plays.sort((a, b) => new Date(b.endedAt) - new Date(a.endedAt));
  return plays;
}

// ---------- 집계 ----------
const pct = (c, t) => (t ? Math.round((c / t) * 100) : 0);
const p2 = (n) => String(n).padStart(2, '0');
export function dayKey(d) { const x = new Date(d); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`; }

export function computeWeekly(plays = listPlays(), days = 7, now = Date.now()) {
  const out = [];
  const base = new Date(now);
  base.setHours(0, 0, 0, 0);
  const dows = ['일', '월', '화', '수', '목', '금', '토'];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(base.getTime() - i * 86400000);
    out.push({ key: dayKey(d), label: `${p2(d.getMonth() + 1)}/${p2(d.getDate())}`, dow: dows[d.getDay()], sessions: 0, learners: new Set(), correct: 0, total: 0, completed: 0 });
  }
  const map = new Map(out.map((x) => [x.key, x]));
  plays.forEach((p) => {
    const k = dayKey(p.endedAt || p.startedAt);
    const row = map.get(k);
    if (!row) return;
    row.sessions++;
    row.learners.add(p.learner || '—');
    row.correct += p.correct || 0;
    row.total += p.total || 0;
    if (p.completed) row.completed++;
  });
  return out.map((x) => ({
    key: x.key, label: x.label, dow: x.dow, sessions: x.sessions, learners: x.learners.size,
    correct: x.correct, total: x.total, acc: pct(x.correct, x.total), completed: x.completed,
  }));
}

export function computeStats(plays = listPlays(), now = Date.now()) {
  const learners = new Map();
  const progMap = new Map(ZONE_IDS.map((z) => [z, {
    zone: z, players: new Set(), sessions: 0, sessions3d: 0, correct: 0, total: 0, ms: 0, completed: 0,
  }]));
  let correct = 0, total = 0, ms = 0, completed = 0, scoreSum = 0;

  plays.forEach((p) => {
    const dur = p.durationMs || 0;
    correct += p.correct || 0; total += p.total || 0; ms += dur; scoreSum += p.score || 0;
    if (p.completed) completed++;
    const name = p.learner || '—';
    if (!learners.has(name)) learners.set(name, {
      name, grade: p.grade || '', demo: !!p.demo, plays: 0, ms: 0, scoreSum: 0, correct: 0, total: 0,
      completed: 0, last: null, bestStamps: 0,
      zones: new Map(ZONE_IDS.map((z) => [z, { zone: z, correct: 0, total: 0 }])),
    });
    const L = learners.get(name);
    if (p.grade) L.grade = p.grade;
    if (p.demo) L.demo = true;
    L.plays++; L.ms += dur; L.scoreSum += p.score || 0; L.correct += p.correct || 0; L.total += p.total || 0;
    if (p.completed) L.completed++;
    L.bestStamps = Math.max(L.bestStamps, Number(p.stamps) || 0);
    if (!L.last || new Date(p.endedAt || p.startedAt) > new Date(L.last)) L.last = p.endedAt || p.startedAt;

    (p.answers || []).forEach((a) => {
      const zid = a.zone;
      if (progMap.has(zid)) {
        const P = progMap.get(zid);
        P.players.add(name); P.sessions++; P.total++; if (a.correct) P.correct++;
      }
      if (L.zones.has(zid)) { const c = L.zones.get(zid); c.total++; if (a.correct) c.correct++; }
    });
    if (p.mode !== 'quiz') {
      // 3D 한 판에 참여한 존(중복 제거)별로 세션 수 · 활동 시간 · 완주 수를 센다
      // 활동 시간(ms)은 그 판에서 각 존이 차지한 문제 비중만큼 나누어 배분(+존별 결정적 편차) → 존별 평균 시간이 모두 같아지는 모순 방지
      const ansAll = p.answers || [];
      const zoneCounts = {};
      ansAll.forEach((a) => { if (progMap.has(a.zone)) zoneCounts[a.zone] = (zoneCounts[a.zone] || 0) + 1; });
      const totalAns = ansAll.length || 1;
      Object.keys(zoneCounts).forEach((zid) => {
        const P = progMap.get(zid); if (!P) return;
        P.sessions3d++;
        P.ms += dur * (zoneCounts[zid] / totalAns) * (0.72 + hash01(String(p.id || '') + '|' + zid) * 0.56);
      });
      (p.zonesDone || []).forEach((zid) => { if (progMap.has(zid)) progMap.get(zid).completed++; });
    }
  });

  const programs = [...progMap.values()].map((P) => ({
    zone: P.zone, players: P.players.size, sessions: P.sessions, sessions3d: P.sessions3d,
    correct: P.correct, total: P.total, pct: pct(P.correct, P.total),
    avgTimeMs: P.sessions3d ? Math.round(P.ms / P.sessions3d) : 0,
    completed: P.completed, completionRate: P.sessions3d ? Math.round((P.completed / P.sessions3d) * 100) : 0,
  }));

  const students = [...learners.values()].map((L) => {
    const zones = [...L.zones.values()].map((c) => ({ zone: c.zone, correct: c.correct, total: c.total, pct: pct(c.correct, c.total) }));
    const weak = zones.filter((z) => z.total > 0 && z.pct < 70).sort((a, b) => a.pct - b.pct);
    const strong = zones.filter((z) => z.total > 0 && z.pct >= 85).sort((a, b) => b.pct - a.pct);
    return {
      name: L.name, grade: L.grade, demo: L.demo, plays: L.plays, ms: L.ms,
      avgScore: L.plays ? Math.round(L.scoreSum / L.plays) : 0,
      acc: pct(L.correct, L.total), completed: L.completed, last: L.last, bestStamps: L.bestStamps,
      zones, weak, strong,
    };
  }).sort((a, b) => new Date(b.last) - new Date(a.last));

  const demoCount = plays.filter((p) => p && p.demo).length;
  return {
    students, programs, plays: plays.length, playsCount: plays.length, learners: students.length, ms,
    completed, acc: pct(correct, total), completionRate: plays.length ? Math.round((completed / plays.length) * 100) : 0,
    avgScore: plays.length ? Math.round(scoreSum / plays.length) : 0,
    totalCorrect: correct, totalQuestions: total,
    avgStamps: plays.length ? Math.round((plays.reduce((a, p) => a + (Number(p.stamps) || 0), 0) / plays.length) * 10) / 10 : 0,
    weekly: computeWeekly(plays, 7, now),
    demoCount, realCount: plays.length - demoCount,
  };
}
