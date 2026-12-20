// 의왕시청소년수련관 3D 체험관 — 전용 관리자
// (불빛 순서 가이드 · 샘플 데이터 24명·60+세션 · 프로그램별 분석 · 주간 그래프 · 엑셀 5시트)
import { t, esc } from '../core/i18n.js?v=20261220-polish1';
import { header, bindHeader, sourceButton, bindSource, footer, HUB_URL } from './common.js?v=20261220-polish1';
import * as store from '../core/store.js?v=20261220-polish1';
import { openModal, toast, fmtDate, fmtDur, fmtTime, ICON_X } from '../core/ui.js?v=20261220-polish1';
import { exportExcel } from '../core/excel.js?v=20261220-polish1';
import { QUESTIONS, auditBank, bankCount, questionsByZone } from '../data/questions.js?v=20261220-polish1';
import { ZONES, ZONE_IDS, zoneById, STAMP_TOTAL } from '../data/center.js?v=20261220-polish1';
import { RESEARCH } from '../data/sources.js?v=20261220-polish1';

const TABS = ['dash', 'students', 'programs', 'log', 'hub'];
const TAB_KEY = { dash: 'admin.tabDash', students: 'admin.tabStudents', programs: 'admin.tabPrograms', log: 'admin.tabLog', hub: 'admin.tabHub' };
const zoneKo = (id) => { const z = zoneById(id); return z ? z.ko : id; };
const zoneShort = (id) => { const z = zoneById(id); return z ? `${z.emoji} ${z.short}` : id; };

export function mountAdmin(root, { rerender, query = {} } = {}) {
  let tab = query.tab && TABS.includes(query.tab) ? query.tab : (localStorage.getItem('uyf3d_admin_tab_v1') || 'dash');
  if (!TABS.includes(tab)) tab = 'dash';
  let checkState = null;

  root.innerHTML = `
  ${header('admin')}
  <div class="wrap admin-wrap">
    <div class="pagehead admin-hero">
      <div class="ah-text">
        <span class="ah-kicker">의왕시청소년수련관 3D 체험관 · 관리자 화면</span>
        <h1>🛠️ ${esc(t('admin.title'))}</h1>
        <p>${esc(t('admin.sub'))}</p>
      </div>
      <div class="demo-panel" id="demo-panel"></div>
    </div>
    <div class="guide-bar" id="admin-guide">
      <span class="gb-title">💡 ${esc(t('admin.guide'))}</span>
      ${TABS.map((id, i) => `<button type="button" class="gstep" data-t="${id}"><span class="dot">${i + 1}</span>${esc(t(TAB_KEY[id]))}</button>`).join('')}
    </div>
    <div id="admin-body"></div>
  </div>
  ${sourceButton()}
  ${footer()}`;

  bindHeader(root, { rerender });
  bindSource(root);
  root.querySelectorAll('#admin-guide .gstep').forEach((b) => b.addEventListener('click', () => { setTab(b.dataset.t); }));

  function paintDemoPanel() {
    const el = root.querySelector('#demo-panel'); if (!el) return;
    const has = store.hasDemo();
    el.innerHTML = `
      ${has ? `<span class="demo-badge"><i></i>${esc(t('admin.demoBadge'))}</span>` : `<span class="demo-badge off">${esc(t('admin.demoRealOnly'))}</span>`}
      <span class="demo-note">${esc(has ? t('admin.demoNoteOn') : t('admin.demoNoteOff'))}</span>
      <div class="row">
        <button type="button" class="btn btn-sm btn-white" id="demo-reseed">${esc(t('admin.demoReseed'))}</button>
        <button type="button" class="btn btn-sm btn-ghost" id="demo-clear">${esc(t('admin.demoClear'))}</button>
      </div>`;
    el.querySelector('#demo-reseed')?.addEventListener('click', () => { const n = store.seedDemoPlays(); toast(t('admin.demoReseedToast')); paintDemoPanel(); paint(); });
    el.querySelector('#demo-clear')?.addEventListener('click', () => { store.clearDemoPlays(); toast(t('admin.demoClearToast')); paintDemoPanel(); paint(); });
  }
  function setTab(next) {
    tab = next;
    try { localStorage.setItem('uyf3d_admin_tab_v1', tab); } catch (_) {}
    paint();
  }
  function paint() {
    paintDemoPanel();
    root.querySelectorAll('#admin-guide .gstep').forEach((el) => {
      const a = TABS.indexOf(tab), b = TABS.indexOf(el.dataset.t);
      el.classList.toggle('on', el.dataset.t === tab);
      el.classList.toggle('done', b < a);
    });
    const body = root.querySelector('#admin-body');
    if (tab === 'dash') body.innerHTML = dashHtml();
    else if (tab === 'students') body.innerHTML = studentsHtml();
    else if (tab === 'programs') body.innerHTML = programsHtml();
    else if (tab === 'log') body.innerHTML = logHtml();
    else body.innerHTML = hubHtml();
    bindBody(body);
  }

  // ======================= 1 현황 =======================
  function kpiHtml(s) {
    return `<div class="kpis">
      <div class="kpi"><div class="kl">${esc(t('admin.kpiStudents'))}</div><div class="kv">${s.learners}</div><div class="ks">${esc(t('common.people'))}</div></div>
      <div class="kpi"><div class="kl">${esc(t('admin.kpiPlays'))}</div><div class="kv">${s.playsCount}</div><div class="ks">${esc(t('admin.demoBadge'))} ${s.demoCount} · ${esc(t('admin.tabLog'))} ${s.realCount}</div></div>
      <div class="kpi"><div class="kl">${esc(t('admin.kpiTime'))}</div><div class="kv">${Math.round(s.ms / 60000)}<span style="font-size:13px">${esc(t('common.min'))}</span></div><div class="ks">${esc(fmtTime(s.ms))}</div></div>
      <div class="kpi"><div class="kl">${esc(t('admin.kpiScore'))}</div><div class="kv">${s.avgScore}</div><div class="ks">${esc(t('admin.kpiScoreSub'))}</div></div>
      <div class="kpi"><div class="kl">${esc(t('admin.kpiAcc'))}</div><div class="kv">${s.acc}%</div><div class="ks">${s.totalCorrect}/${s.totalQuestions}</div></div>
      <div class="kpi"><div class="kl">${esc(t('admin.kpiRate'))}</div><div class="kv">${s.completionRate}%</div><div class="ks">${s.completed}/${s.playsCount}</div></div>
    </div>`;
  }

  function weeklySvg(weekly) {
    const W = 680, H = 240, padL = 40, padR = 20, padT = 26, padB = 46;
    const maxV = Math.max(1, ...weekly.map((w) => Math.max(w.sessions, w.learners)));
    const top = Math.ceil(maxV / 4) * 4 || 4;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const colW = plotW / weekly.length;
    const yOf = (v) => padT + plotH - (v / top) * plotH;
    const grid = [];
    for (let g = 0; g <= 4; g++) {
      const v = Math.round((top / 4) * g);
      const y = yOf(v);
      grid.push(`<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#dbe6f5" stroke-width="1"/>`);
      grid.push(`<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${v}</text>`);
    }
    const bars = weekly.map((w, i) => {
      const cx = padL + colW * i + colW / 2;
      const bw = Math.min(22, colW * 0.28);
      const x1 = cx - bw - 3, x2 = cx + 3;
      const h1 = plotH * (w.sessions / top), h2 = plotH * (w.learners / top);
      return `
        <rect x="${x1}" y="${padT + plotH - h1}" width="${bw}" height="${h1}" rx="6" fill="#3b82f6"><title>${w.label} ${esc(t('admin.weekSessions'))}: ${w.sessions}</title></rect>
        <rect x="${x2}" y="${padT + plotH - h2}" width="${bw}" height="${h2}" rx="6" fill="#0f9a86"><title>${w.label} ${esc(t('admin.weekLearners'))}: ${w.learners}</title></rect>
        <text x="${x1 + bw / 2}" y="${padT + plotH - h1 - 5}" text-anchor="middle" font-size="11" font-weight="800" fill="#1d4ed8">${w.sessions}</text>
        <text x="${x2 + bw / 2}" y="${padT + plotH - h2 - 5}" text-anchor="middle" font-size="11" font-weight="800" fill="#0f766e">${w.learners}</text>
        <text x="${cx}" y="${H - padB + 18}" text-anchor="middle" font-size="12" font-weight="800" fill="#33415c">${w.label}</text>
        <text x="${cx}" y="${H - padB + 34}" text-anchor="middle" font-size="11" fill="#64748b">${w.dow}</text>`;
    }).join('');
    return `<div class="week-chart-wrap">
      <svg class="week-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="weekly chart">${grid.join('')}${bars}</svg>
      <div class="legend"><span><i style="background:#3b82f6"></i>${esc(t('admin.weekSessions'))}</span><span><i style="background:#0f9a86"></i>${esc(t('admin.weekLearners'))}</span></div>
    </div>`;
  }

  function programTable(s) {
    return `<div class="tbl-scroll"><table class="data prog-table">
      <thead><tr>
        <th>${esc(t('admin.colProgram'))}</th><th>${esc(t('admin.colPlayers'))}</th><th>${esc(t('admin.colAttempts'))}</th>
        <th>${esc(t('admin.progAccuracy'))}</th><th>${esc(t('admin.colAvgTime'))}</th><th>${esc(t('admin.progCompletion'))}</th>
      </tr></thead>
      <tbody>
        ${s.programs.map((p) => {
          const z = zoneById(p.zone);
          const col = p.pct >= 85 ? 'green' : p.pct >= 70 ? 'amber' : 'red';
          return `<tr>
            <td><b style="color:${z.color}">${esc(t(z.key))}</b></td>
            <td>${p.players}${esc(t('common.people'))}</td>
            <td>${p.sessions}</td>
            <td><span class="bar-mini ${col}" style="display:inline-block;vertical-align:middle;width:70px"><i style="width:${p.pct}%"></i></span> ${p.pct}%</td>
            <td>${esc(fmtDur(p.avgTimeMs))}</td>
            <td><span class="bar-mini ${col}" style="display:inline-block;vertical-align:middle;width:70px"><i style="width:${p.completionRate}%"></i></span> ${p.completionRate}%</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table></div>`;
  }

  function dashHtml() {
    const s = store.computeStats();
    if (!s.playsCount) {
      return `${kpiHtml(s)}<div class="card" style="margin-top:14px;text-align:center;padding:34px 16px">
        <div style="font-size:44px">🏛️</div>
        <h3 style="justify-content:center;margin-top:8px">${esc(t('admin.noData'))}</h3>
        <div class="row" style="justify-content:center">
          <a class="btn btn-blue" href="#/play">${esc(t('home.ctaStart'))}</a>
          <a class="btn btn-amber" href="#/play?mode=quiz">${esc(t('home.ctaQuiz'))}</a>
        </div></div>`;
    }
    const weak = s.programs.filter((p) => p.total > 0 && p.pct < 70);
    const strong = s.programs.filter((p) => p.total > 0 && p.pct >= 85);
    return `
      ${kpiHtml(s)}
      <div class="card">
        <h3>${esc(t('admin.weekTitle'))} <span class="sub">${esc(t('admin.weekSub'))}</span>
          <span style="margin-left:auto"><button type="button" class="btn btn-sm btn-green" id="dl-excel">${esc(t('admin.excel'))}</button></span>
        </h3>
        ${weeklySvg(s.weekly)}
      </div>
      <div class="card">
        <h3>${esc(t('admin.programTitle'))}</h3>
        ${programTable(s)}
        <div class="legend" style="margin-top:8px"><span><i style="background:#16a566"></i>85%+</span><span><i style="background:#f5a524"></i>70~84%</span><span><i style="background:#e2564a"></i>&lt;70% ${esc(t('admin.weakTitle'))}</span></div>
        <div style="margin-top:10px">
          ${weak.length ? weak.map((p) => `<span class="weak-chip">${esc(zoneShort(p.zone))} ${p.pct}% (${p.correct}/${p.total})</span>`).join('') : `<span style="color:#0c7a4c;font-weight:800">${esc(t('play.completeNone'))}</span>`}
        </div>
        ${strong.length ? `<div style="margin-top:8px">${strong.map((p) => `<span class="strong-chip">${esc(zoneShort(p.zone))} ${p.pct}%</span>`).join('')}</div>` : ''}
        <div style="font-size:11.5px;color:var(--ink2);margin-top:8px">${esc(t('admin.excelHint'))}</div>
      </div>
      <div class="card">
        <h3>👩‍🎓 ${esc(t('admin.studentsTitle'))} <span class="sub">${s.learners}${esc(t('common.people'))}</span></h3>
        <div class="tbl-scroll"><table class="data">
          <thead><tr>
            <th>${esc(t('admin.colName'))}</th><th>${esc(t('admin.colGrade'))}</th><th>${esc(t('admin.colPlays'))}</th><th>${esc(t('admin.colTime'))}</th>
            <th>${esc(t('admin.colScore'))}</th><th>${esc(t('admin.colAcc'))}</th><th>${esc(t('admin.colProgress'))}</th>
            <th>${esc(t('admin.weakOfStudent'))}</th><th>${esc(t('admin.colLast'))}</th>
          </tr></thead>
          <tbody>
            ${s.students.slice(0, 12).map((st) => `<tr>
              <td><b>${esc(st.name)}</b>${st.demo ? ' <span class="badge-demo">' + esc(t('admin.demoBadge')) + '</span>' : ''}</td>
              <td>${esc(st.grade || '—')}</td>
              <td>${st.plays}</td>
              <td>${esc(fmtDur(st.ms))}</td>
              <td>${st.avgScore}</td>
              <td><span class="bar-mini ${st.acc >= 70 ? 'green' : 'red'}" style="display:inline-block;vertical-align:middle;width:54px"><i style="width:${st.acc}%"></i></span> ${st.acc}%</td>
              <td>${st.bestStamps}/${STAMP_TOTAL}</td>
              <td>${st.weak.length ? st.weak.map((c) => `<span class="weak-chip">${esc(zoneShort(c.zone))} ${c.pct}%</span>`).join('') : '<span style="color:#0c7a4c;font-weight:800">—</span>'}</td>
              <td>${esc(fmtDate(st.last))}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
        <div class="row" style="justify-content:flex-end;margin-top:8px"><button type="button" class="btn btn-sm btn-white" id="go-students">${esc(t('admin.tabStudents'))} →</button></div>
      </div>`;
  }

  // ======================= 2 학생 =======================
  function studentsHtml() {
    const s = store.computeStats();
    if (!s.students.length) return `<div class="card" style="text-align:center;padding:30px 16px">${esc(t('admin.noData'))}</div>`;
    return `<div class="card">
      <h3>👩‍🎓 ${esc(t('admin.studentsTitle'))} <span class="sub">${s.students.length}${esc(t('common.people'))}</span>
        <span style="margin-left:auto"><button type="button" class="btn btn-sm btn-green" id="dl-excel">${esc(t('admin.excel'))}</button></span></h3>
      <div class="stu-cards">
        ${s.students.map((st) => `
          <div class="stu-card">
            <div class="sh">
              <div>
                <div class="nm">${esc(st.name)} <span class="class-pill">${esc(st.grade || '—')}</span>${st.demo ? '<span class="badge-demo">' + esc(t('admin.demoBadge')) + '</span>' : ''}</div>
                <div class="meta">${esc(t('admin.colLast'))}: ${esc(fmtDate(st.last))} · ${esc(t('admin.colPlays'))} ${st.plays}</div>
              </div>
              <span class="chip">${st.acc}%</span>
            </div>
            <div class="stu-mini">
              <div><b>${esc(fmtDur(st.ms))}</b><span>${esc(t('admin.colTime'))}</span></div>
              <div><b>${st.avgScore}</b><span>${esc(t('admin.colScore'))}</span></div>
              <div><b>${st.completed}</b><span>${esc(t('admin.colResult'))}</span></div>
              <div><b>${st.bestStamps}/${STAMP_TOTAL}</b><span>${esc(t('admin.colProgress'))}</span></div>
            </div>
            <div style="margin-top:8px;font-size:12px;font-weight:900;color:var(--ink2)">${esc(t('admin.weakOfStudent'))}</div>
            <div>${st.weak.length ? st.weak.map((c) => `<span class="weak-chip">${esc(zoneShort(c.zone))} ${c.pct}%</span>`).join('') : `<span style="font-size:12px;color:#0c7a4c;font-weight:800">${esc(t('play.completeNone'))}</span>`}</div>
            <div style="margin-top:8px">${st.zones.map((c) => `<div class="cat-row" style="margin-top:3px"><span class="nm" style="width:76px;font-size:11.5px">${esc(zoneShort(c.zone))}</span><span class="bar" style="height:10px"><i style="width:${c.total ? c.pct : 0}%;background:${c.pct >= 70 ? 'linear-gradient(90deg,#52dfa1,#16a566)' : 'linear-gradient(90deg,#ffb07a,#e2564a)'}"></i></span><span class="pc" style="width:42px;font-size:11.5px">${c.total ? c.pct + '%' : '—'}</span></div>`).join('')}</div>
          </div>`).join('')}
      </div>
    </div>`;
  }

  // ======================= 3 프로그램 =======================
  function programsHtml() {
    const s = store.computeStats();
    const totalQ = bankCount();
    return `
      <div class="card">
        <h3>${esc(t('admin.programTitle'))} <span class="sub">${s.learners}${esc(t('common.people'))} · ${s.playsCount}${esc(t('admin.colSessions'))}</span></h3>
        <div class="prog-cards">
          ${ZONES.map((z) => {
            const p = s.programs.find((x) => x.zone === z.id) || { players: 0, sessions: 0, pct: 0, avgTimeMs: 0, completionRate: 0, correct: 0, total: 0 };
            return `<div class="prog-card" style="--zc:${z.color};--zl:${z.light}">
              <div class="pc-head"><span class="pc-emoji">${z.emoji}</span><div><b>${esc(t(z.key))}</b><small>${esc(t('home.stamps', { n: z.stamps }))}</small></div></div>
              <p class="pc-desc">${esc(t(z.descKey))}</p>
              <div class="pc-grid">
                <div><b>${p.players}</b><span>${esc(t('admin.progParticipants'))}</span></div>
                <div><b>${p.sessions}</b><span>${esc(t('admin.progAttempts'))}</span></div>
                <div><b>${p.pct}%</b><span>${esc(t('admin.progAccuracy'))}</span></div>
                <div><b>${esc(fmtDur(p.avgTimeMs))}</b><span>${esc(t('admin.progAvgTime'))}</span></div>
                <div><b>${p.completionRate}%</b><span>${esc(t('admin.progCompletion'))}</span></div>
                <div><b>${p.correct}/${p.total}</b><span>${esc(t('admin.progAccuracy'))}</span></div>
              </div>
              <div class="cat-row"><span class="nm">${esc(t('admin.progAccuracy'))}</span><span class="bar"><i style="width:${p.pct}%;background:${z.color}"></i></span><span class="pc">${p.pct}%</span></div>
              <div class="cat-row"><span class="nm">${esc(t('admin.progCompletion'))}</span><span class="bar"><i style="width:${p.completionRate}%;background:${p.completionRate >= 70 ? '#16a566' : '#f5a524'}"></i></span><span class="pc">${p.completionRate}%</span></div>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div class="card">
        <h3>${esc(t('admin.bankTitle'))} <span class="sub">${totalQ}</span></h3>
        <div class="bank-cats">
          ${ZONES.map((z) => `<div class="bank-cat" style="--zc:${z.color}"><span>${z.emoji} ${esc(t(z.key))}</span><b>${questionsByZone(z.id).length}</b></div>`).join('')}
        </div>
        <div class="row" style="margin-top:10px">
          <button type="button" class="btn btn-sm btn-blue" id="bank-check">${esc(t('admin.bankCheck'))}</button>
          <button type="button" class="btn btn-sm btn-white" id="bank-view">${esc(t('admin.bankAll'))}</button>
        </div>
        ${checkState ? `<div class="check-result ${checkState.ok ? 'ok' : 'bad'}">${checkState.ok ? '✅ ' + esc(t('admin.bankCheckOk')) : '⚠️ ' + esc(t('admin.bankCheckFail')) + ' ' + esc(checkState.problems.slice(0, 4).join(' / '))}<div style="font-weight:700;font-size:12.5px;margin-top:4px">${checkState.total} ✓</div></div>` : ''}
      </div>`;
  }

  function showAllQuestions() {
    openModal(`
      <button class="x" data-close aria-label="${esc(t('common.close'))}">${ICON_X}</button>
      <h3>${esc(t('admin.bankAll'))} <span class="sub" style="font-size:13px;color:var(--ink2)">${QUESTIONS.length}</span></h3>
      <div style="max-height:60vh;overflow:auto;margin-top:10px">
        ${QUESTIONS.map((q) => `<div class="q-item"><span>${esc(q.q)} <small>[${esc(zoneShort(q.zone))} · ${q.level === 'm' ? '중등' : '초등'}]</small></span><small style="white-space:normal;text-align:right">→ ${esc(q.options[q.answer])}</small></div>`).join('')}
      </div>`, { wide: true });
  }

  // ======================= 4 기록 =======================
  function logHtml() {
    const plays = store.listPlays();
    if (!plays.length) return `<div class="card" style="text-align:center;padding:30px 16px">${esc(t('admin.noData'))}</div>`;
    return `<div class="card">
      <h3>${esc(t('admin.logTitle'))} <span class="sub">${plays.length}</span>
        <span style="margin-left:auto"><button type="button" class="btn btn-sm btn-green" id="dl-excel2">${esc(t('admin.excel'))}</button></span></h3>
      <div class="tbl-scroll"><table class="data">
        <thead><tr>
          <th>${esc(t('admin.colWhen'))}</th><th>${esc(t('admin.colWho'))}</th><th>${esc(t('admin.colGrade'))}</th><th>${esc(t('admin.colMode'))}</th>
          <th>${esc(t('admin.colProgress'))}</th><th>${esc(t('admin.colScore'))}</th><th>${esc(t('admin.colAcc'))}</th>
          <th>${esc(t('admin.colDur'))}</th><th>${esc(t('admin.colResult'))}</th><th>${esc(t('admin.colDetail'))}</th>
        </tr></thead>
        <tbody>
          ${plays.map((p) => `<tr>
            <td>${esc(fmtDate(p.endedAt || p.startedAt))}</td>
            <td><b>${esc(p.learner || '—')}</b>${p.demo ? ' <span class="badge-demo">' + esc(t('admin.demoBadge')) + '</span>' : ''}</td>
            <td>${esc(p.grade || '—')}</td>
            <td>${p.mode === 'quiz' ? `📝 ${esc(t('mode.quiz').split(' ')[0])}` : '🏛️ 3D'}</td>
            <td>${p.mode === 'quiz' ? '—' : `${Number(p.stamps) || 0}/${p.stampsTotal || STAMP_TOTAL}`}</td>
            <td>⭐ ${p.score || 0}</td>
            <td>${p.total ? Math.round((p.correct / p.total) * 100) : 0}%</td>
            <td>${esc(fmtTime(p.durationMs))}</td>
            <td>${p.completed ? '✅' : '—'}</td>
            <td><button type="button" class="btn btn-sm btn-white" data-detail="${esc(p.id)}">${esc(t('admin.colDetail'))}</button></td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </div>`;
  }

  function showDetail(playId) {
    const p = store.listPlays().find((x) => x.id === playId); if (!p) return;
    const byZone = ZONES.map((z) => {
      const arr = (p.answers || []).filter((a) => a.zone === z.id);
      const c = arr.filter((a) => a.correct).length;
      return arr.length ? `<div class="q-item"><span>${esc(t(z.key))}</span><small>${c}/${arr.length} (${Math.round((c / arr.length) * 100)}%)</small></div>` : '';
    }).join('');
    const rows = (p.answers || []).map((a, i) => `<div class="q-item"><span>${i + 1}. ${esc(a.qid)} <small>[${esc(zoneShort(a.zone))}]</small></span><small style="color:${a.correct ? '#0c7a4c' : '#b02a1f'};font-weight:900">${a.correct ? 'O' : 'X'}</small></div>`).join('');
    openModal(`
      <button class="x" data-close aria-label="${esc(t('common.close'))}">${ICON_X}</button>
      <h3>${esc(t('admin.detailTitle'))}</h3>
      <p>${esc(p.learner || '—')}${p.grade ? ' · ' + esc(p.grade) : ''} · ${p.mode === 'quiz' ? esc(t('mode.quiz')) : '3D'} · ⭐ ${p.score || 0} · ${p.mode === 'quiz' ? '' : `🏆 ${Number(p.stamps) || 0}/${p.stampsTotal || STAMP_TOTAL} · `}${esc(fmtTime(p.durationMs))} · ${p.completed ? '✅' : '—'}</p>
      <div style="margin-top:10px">${byZone}</div>
      <div style="margin-top:10px;max-height:44vh;overflow:auto">${rows || '—'}</div>`, { wide: true });
  }

  // ======================= 5 엑셀·허브 =======================
  function researchSvg() {
    const sailer = RESEARCH.find((r) => r.id === 'sailer');
    const bars = sailer.bars;
    const W = 640, H = 250, padL = 230, padR = 70, top = 22, rowH = 52;
    const maxG = 0.6, barW = W - padL - padR;
    const rows = bars.map((b, i) => {
      const y = top + i * rowH; const w = Math.round((b.g / maxG) * barW);
      return `
        <text x="${padL - 12}" y="${y + 22}" text-anchor="end" font-size="13.5" font-weight="800" fill="#33415c">${esc(t(b.key))}</text>
        <rect x="${padL}" y="${y + 6}" width="${barW}" height="22" rx="11" fill="#e3ecf9"/>
        <rect x="${padL}" y="${y + 6}" width="${w}" height="22" rx="11" fill="${b.color}"/>
        <text x="${padL + w + 8}" y="${y + 22}" font-size="14" font-weight="900" fill="#1e3a8a">g = ${b.g.toFixed(2)}</text>`;
    }).join('');
    const axis = [0, 0.2, 0.4, 0.6].map((v) => {
      const x = padL + (v / maxG) * barW;
      return `<line x1="${x}" y1="${top + 2}" x2="${x}" y2="${top + bars.length * rowH + 4}" stroke="#c7d7ee" stroke-width="1"/><text x="${x}" y="${top + bars.length * rowH + 20}" text-anchor="middle" font-size="11" fill="#556482">${v.toFixed(1)}</text>`;
    }).join('');
    return `<svg class="research-graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sailer &amp; Homner 2020 effect sizes">${axis}${rows}<text x="${W / 2}" y="${H - 6}" text-anchor="middle" font-size="11.5" fill="#556482">Hedges’ g</text></svg>`;
  }

  function hubHtml() {
    const s = store.computeStats();
    return `
      <div class="card">
        <h3>📊 ${esc(t('admin.excel').replace('⬇️ ', ''))} <span class="sub">5 sheets</span>
          <span style="margin-left:auto"><button type="button" class="btn btn-green" id="dl-excel3">${esc(t('admin.excel'))}</button></span></h3>
        <p style="font-size:13px;color:var(--ink2)">${esc(t('admin.excelHint'))}</p>
        <div class="bank-cats" style="margin-top:8px">
          ${['요약 Summary', '학생별 Students', '프로그램별 Programs', '주간추이 Weekly', '전체이력 Log'].map((n, i) => `<div class="bank-cat"><span>${i + 1}. ${esc(n)}</span><b>${i === 0 ? s.playsCount + ' sessions' : (i === 1 ? s.learners + ' students' : '')}</b></div>`).join('')}
        </div>
      </div>
      <div class="card">
        <h3>${esc(t('admin.reportTitle'))}</h3>
        <p style="font-size:13px;color:var(--ink2);line-height:1.55">${esc(t('admin.reportDesc'))}</p>
        <div class="kpis" style="margin-top:10px">
          <div class="kpi"><div class="kl">${esc(t('admin.kpiStudents'))}</div><div class="kv">${s.learners}</div><div class="ks">${esc(t('common.people'))}</div></div>
          <div class="kpi"><div class="kl">${esc(t('admin.kpiTime'))}</div><div class="kv">${Math.round(s.ms / 60000)}<span style="font-size:13px">${esc(t('common.min'))}</span></div><div class="ks">${esc(t('admin.kpiPlays'))} ${s.playsCount}</div></div>
          <div class="kpi"><div class="kl">${esc(t('admin.kpiRate'))}</div><div class="kv">${s.completionRate}%</div><div class="ks">${s.completed}/${s.playsCount}</div></div>
        </div>
        <div class="row" style="margin-top:10px">
          <button type="button" class="btn btn-green" id="dl-excel4">${esc(t('admin.excel'))}</button>
          <button type="button" class="btn btn-sm btn-danger" id="reset-all">${esc(t('admin.reset'))}</button>
        </div>
      </div>
      <div class="card">
        <h3>${esc(t('admin.hubTitle'))}</h3>
        <p style="font-size:13.5px;color:var(--ink2);line-height:1.55">${esc(t('admin.hubDesc'))}</p>
        <div class="row" style="margin-top:10px">
          <a class="btn btn-blue" href="${HUB_URL}" target="_blank" rel="noopener" id="hub-open-btn">${esc(t('admin.hubBtn'))}</a>
          <a class="btn btn-white" href="${HUB_URL}" target="_blank" rel="noopener">PLAY ON 3D ↗</a>
        </div>
      </div>
      <div class="card">
        <h3>${esc(t('admin.researchTitle'))}</h3>
        <p style="font-size:12.5px;color:var(--ink2)">${esc(t('admin.researchSub'))}</p>
        ${researchSvg()}
        ${RESEARCH.map((r) => `<div class="cite"><b>${esc(r.cite.split('.')[0])}</b> — ${esc(r.cite.split('.').slice(1).join('.').trim())} <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a></div>`).join('')}
        <div class="card" style="background:#f4f8ff;margin-top:10px;box-shadow:none">
          <div style="font-size:13px;font-weight:800;color:var(--navy)">📌 Wang & Tahir (2020)</div>
          <p style="font-size:12.5px;color:var(--ink2);margin-top:4px;line-height:1.5">${esc(t('admin.researchWang'))}</p>
        </div>
        <div class="legal-box">${esc(t('admin.researchLegal'))}</div>
      </div>`;
  }

  function doExcel() {
    const res = exportExcel();
    if (!res.ok) { toast('XLSX 라이브러리를 불러오지 못했어요. 새로고침 후 다시 시도해 주세요.', 3000); return; }
    toast(t('admin.excelDone'));
  }

  function bindBody(body) {
    body.querySelector('#dl-excel')?.addEventListener('click', doExcel);
    body.querySelector('#dl-excel2')?.addEventListener('click', doExcel);
    body.querySelector('#dl-excel3')?.addEventListener('click', doExcel);
    body.querySelector('#dl-excel4')?.addEventListener('click', doExcel);
    body.querySelector('#go-students')?.addEventListener('click', () => setTab('students'));
    body.querySelectorAll('[data-detail]').forEach((b) => b.addEventListener('click', () => showDetail(b.dataset.detail)));
    body.querySelector('#bank-check')?.addEventListener('click', () => { checkState = auditBank(); paint(); });
    body.querySelector('#bank-view')?.addEventListener('click', showAllQuestions);
    body.querySelector('#reset-all')?.addEventListener('click', () => {
      if (!confirm(t('admin.resetConfirm'))) return;
      store.clearAll(); toast(t('admin.resetDone')); paint();
    });
  }

  paint();
}
