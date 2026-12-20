// 의왕시청소년수련관 3D 체험관 — 엑셀(.xlsx) 내보내기 (5시트: 요약 · 학생별 · 프로그램별 · 주간추이 · 전체이력)
import { computeStats, listPlays } from './store.js?v=20261220-polish1';
import { ZONES, ZONE_IDS, zoneById, CENTER_INFO } from '../data/center.js?v=20261220-polish1';

const zoneKo = (id) => { const z = zoneById(id); return z ? z.ko : id; };
function fmt(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function stampNow() {
  const now = new Date(); const p = (n) => String(n).padStart(2, '0');
  return { stamp: `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}_${p(now.getHours())}${p(now.getMinutes())}`, pretty: `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())} ${p(now.getHours())}:${p(now.getMinutes())}` };
}

export function exportExcel() {
  if (typeof window.XLSX === 'undefined') return { ok: false, reason: 'xlsx-missing' };
  const XLSX = window.XLSX;
  const plays = listPlays();
  const stats = computeStats(plays);
  const { stamp, pretty } = stampNow();

  // 1) 요약
  const summary = [
    ['의왕시청소년수련관 3D 체험관 — 체험 분석 리포트', ''],
    ['내려받은 시각', pretty],
    ['', ''],
    ['대상', CENTER_INFO.target + ' (방과후아카데미 정원 60명)'],
    ['참여 학생 수', stats.learners],
    ['총 세션 수', stats.playsCount],
    ['  · 샘플 데이터 세션', stats.demoCount],
    ['  · 실제 체험 세션', stats.realCount],
    ['총 활동 시간(분)', Math.round(stats.ms / 60000)],
    ['평균 점수', stats.avgScore],
    ['평균 정답률(%)', stats.acc],
    ['평균 스탬프(개)', stats.avgStamps],
    ['완주율(%) — EXIT 탈출', stats.completionRate],
    ['전체 정답 수', stats.totalCorrect],
    ['전체 문제 수', stats.totalQuestions],
    ['', ''],
    ['프로그램(체험 존)별 요약', ''],
    ...stats.programs.map((p) => [zoneKo(p.zone), `참여 ${p.players}명 · 세션 ${p.sessions} · 정답률 ${p.pct}% · 평균 ${Math.round(p.avgTimeMs / 60000)}분 · 완주율 ${p.completionRate}%`]),
    ['', ''],
    ['최근 7일 요약', ''],
    ...stats.weekly.map((w) => [`${w.label} (${w.dow})`, `세션 ${w.sessions} · 참여 학생 ${w.learners}명 · 정답률 ${w.acc}% · 완주 ${w.completed}`]),
  ];
  const ws1 = XLSX.utils.aoa_to_sheet(summary);
  ws1['!cols'] = [{ wch: 28 }, { wch: 76 }];

  // 2) 학생별
  const zCol = (st, zid) => { const x = st.zones.find((z) => z.zone === zid); return x && x.total ? x.pct : '—'; };
  const s2 = [['학생', '학년', '세션 수', '총 시간(분)', '평균 점수', '정답률(%)', '최고 스탬프', '완주 수',
    '☕ 바리스타(%)', '🏀 체육관(%)', '📜 한국사(%)', '🔬 큐로봇(%)', '취약 프로그램', '강한 프로그램', '최근 활동', '구분']];
  stats.students.forEach((st) => {
    s2.push([
      st.name, st.grade || '—', st.plays, Math.round(st.ms / 60000), st.avgScore, st.acc, st.bestStamps, st.completed,
      zCol(st, 'barista'), zCol(st, 'gym'), zCol(st, 'history'), zCol(st, 'science'),
      st.weak.map((c) => `${zoneKo(c.zone)} ${c.pct}%`).join(' / ') || '—',
      st.strong.map((c) => `${zoneKo(c.zone)} ${c.pct}%`).join(' / ') || '—',
      fmt(st.last), st.demo ? '샘플 데이터' : '실제',
    ]);
  });
  const ws2 = XLSX.utils.aoa_to_sheet(s2);
  ws2['!cols'] = [{ wch: 12 }, { wch: 7 }, { wch: 8 }, { wch: 11 }, { wch: 9 }, { wch: 9 }, { wch: 10 }, { wch: 8 }, { wch: 13 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 26 }, { wch: 24 }, { wch: 18 }, { wch: 11 }];

  // 3) 프로그램별
  const s3 = [['프로그램(체험 존)', '참여 인원', '세션 수', '3D 세션 수', '정답 수', '전체 문항 수', '정답률(%)', '평균 시간(분)', '완주 수', '완주율(%)']];
  stats.programs.forEach((p) => {
    s3.push([zoneKo(p.zone), p.players, p.sessions, p.sessions3d, p.correct, p.total, p.pct, Math.round(p.avgTimeMs / 60000), p.completed, p.completionRate]);
  });
  const ws3 = XLSX.utils.aoa_to_sheet(s3);
  ws3['!cols'] = [{ wch: 22 }, { wch: 9 }, { wch: 8 }, { wch: 10 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 8 }, { wch: 10 }];

  // 4) 주간추이
  const s4 = [['날짜', '요일', '세션 수', '참여 학생 수', '정답 수', '전체 문항 수', '정답률(%)', '완주 수']];
  stats.weekly.forEach((w) => s4.push([w.key, w.dow, w.sessions, w.learners, w.correct, w.total, w.acc, w.completed]));
  const ws4 = XLSX.utils.aoa_to_sheet(s4);
  ws4['!cols'] = [{ wch: 12 }, { wch: 6 }, { wch: 8 }, { wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 8 }];

  // 5) 전체이력
  const s5 = [['일시', '학생', '학년', '구분', '모드', '스탬프', '점수', '정답', '문항 수', '정답률(%)', '시간(초)', '완주(EXIT)', '완료 존', '메모']];
  plays.forEach((p) => {
    const done = p.zonesDone || [];
    s5.push([
      fmt(p.endedAt || p.startedAt), p.learner || '—', p.grade || '—', p.demo ? '샘플 데이터' : '실제',
      p.mode === 'quiz' ? '문제 풀이만' : '3D 체험',
      p.mode === 'quiz' ? '-' : `${Number(p.stamps) || 0}/${p.stampsTotal || 10}`,
      p.score || 0, p.correct || 0, p.total || 0, p.total ? Math.round((p.correct / p.total) * 100) : 0,
      Math.round((p.durationMs || 0) / 1000), p.completed ? 'O' : 'X',
      done.map((z) => (zoneById(z) || {}).short || z).join(' '), p.note || '',
    ]);
  });
  const ws5 = XLSX.utils.aoa_to_sheet(s5);
  ws5['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 6 }, { wch: 11 }, { wch: 12 }, { wch: 8 }, { wch: 6 }, { wch: 6 }, { wch: 8 }, { wch: 9 }, { wch: 8 }, { wch: 10 }, { wch: 24 }, { wch: 16 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws1, '요약');
  XLSX.utils.book_append_sheet(wb, ws2, '학생별');
  XLSX.utils.book_append_sheet(wb, ws3, '프로그램별');
  XLSX.utils.book_append_sheet(wb, ws4, '주간추이');
  XLSX.utils.book_append_sheet(wb, ws5, '전체이력');
  const name = `의왕시청소년수련관3D체험관_분석리포트_${stamp}.xlsx`;
  XLSX.writeFile(wb, name, { compression: true });
  return { ok: true, name, sheets: 5, stats };
}
