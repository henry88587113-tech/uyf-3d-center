// 의왕시청소년수련관 3D 체험관 — 홈(랜딩) 화면
import { t, esc } from '../core/i18n.js?v=20261220-polish1';
import { header, bindHeader, sourceButton, bindSource, footer, HUB_URL } from './common.js?v=20261220-polish1';
import { ZONES, STAMP_TOTAL, CENTER_INFO } from '../data/center.js?v=20261220-polish1';
import { QUESTIONS } from '../data/questions.js?v=20261220-polish1';
import * as store from '../core/store.js?v=20261220-polish1';
import { toast } from '../core/ui.js?v=20261220-polish1';

export function mountHome(root, { rerender }) {
  const prog = store.getProgress();
  const zs = (prog && prog.zoneStamps) || {};
  const doneSet = new Set((prog && prog.zonesDone) || []);
  const plays = store.listPlays().filter((p) => !p.demo);
  const brand = store.getBranding();

  const zoneCards = ZONES.map((z) => {
    const done = doneSet.has(z.id);
    const have = Number(zs[z.id]) || 0;
    return `
      <div class="zone-card ${done ? 'done' : ''}" style="--zc:${z.color};--zl:${z.light}" data-zone-card="${z.id}">
        <div class="zc-img"><img src="${z.photo}" alt="${esc(t(z.key))}" decoding="async">
          <span class="zc-emoji">${z.emoji}</span>
          <span class="zc-goal">${esc(t('home.stamps', { n: z.stamps }))}</span>
          ${done ? `<span class="zc-done">${esc(t('home.zoneDone'))}</span>` : (have ? `<span class="zc-prog">${have}/${z.stamps}</span>` : '')}
        </div>
        <div class="zc-body">
          <h3>${esc(t(z.key))}</h3>
          <p>${esc(t(z.descKey))}</p>
          <div class="zc-stamps">${Array.from({ length: z.stamps }, (_, i) => `<i class="${i < have || done ? 'on' : ''}" style="--zc:${z.color}"></i>`).join('')}</div>
          <a class="btn btn-blue btn-sm" href="#/play?zone=${z.id}" data-zone-go="${z.id}">${esc(t('home.zoneGo'))}</a>
        </div>
      </div>`;
  }).join('');

  const howCards = [1, 2, 3].map((i) => `
    <div class="stepcard">
      <div class="num">${i}</div>
      <b>${esc(t(`home.step${i}t`).replace(/^[①②③]\s*/, ''))}</b>
      <span>${esc(t(`home.step${i}d`))}</span>
    </div>`).join('');

  root.innerHTML = `
  ${header('home')}
  <div class="wrap">
    <section class="hero">
      <div class="hero-bg" style="background-image:url('./assets/hero-lobby.jpg')"></div>
      <div class="hero-shade"></div>
      <div class="hero-inner">
        <span class="hero-badge">${esc(t('home.badge'))}</span>
        <h1>${esc(t('home.title'))}</h1>
        <p class="lead">${esc(t('home.lead'))}</p>
        <div class="hero-cta">
          <a class="btn btn-blue btn-big" href="#/play" id="cta-start">${esc(t('home.ctaStart'))}</a>
          <a class="btn btn-amber btn-big" href="#/play?mode=quiz" id="cta-quiz">${esc(t('home.ctaQuiz'))}</a>
          <a class="btn btn-white btn-big" href="#/admin" id="cta-admin">${esc(t('home.ctaAdmin'))}</a>
        </div>
        <div class="hero-stats">
          <span>🎪 ${esc(t('home.stat1'))}</span>
          <span>📚 ${esc(t('home.stat2'))}</span>
          <span>🌏 ${esc(t('home.stat3'))}</span>
          <span>${esc(t('home.stat4'))}</span>
        </div>
      </div>
      <div class="hero-scene-tags">
        <span>${esc(t('home.tag1'))}</span><span>${esc(t('home.tag2'))}</span><span>${esc(t('home.tag3'))}</span><span>${esc(t('home.tag4'))}</span><span>${esc(t('home.tag5'))}</span>
      </div>
    </section>

    ${plays.length ? `<div class="resume-bar">
      <span>▶ ${esc(prog ? t('play.stampBadge', { n: Number(prog.stamps) || 0 }) : t('play.stampBadge', { n: 0 }))} · ${esc(t('admin.kpiPlays'))} ${plays.length}</span>
      <a class="btn btn-blue btn-sm" href="#/play">${esc(t('nav.play'))} →</a>
    </div>` : ''}

    <section class="section">
      <div class="sec-head">
        <div><h2>🎪 ${esc(t('home.zoneTitle'))}</h2><p>${esc(t('home.zoneSub'))}</p></div>
      </div>
      <div class="zone-grid">${zoneCards}</div>
    </section>

    <section class="section">
      <div class="sec-head"><div><h2>🧭 ${esc(t('home.howTitle'))}</h2></div></div>
      <div class="steps3">${howCards}</div>
    </section>

    <section class="section brand-section" id="brand-section">
      <div class="brand-card">
        <div class="brand-preview" id="brand-preview">
          ${brand.logo ? `<img src="${brand.logo}" alt="${esc(t('home.brandAlt'))}" id="brand-logo-img">` : `<div class="brand-placeholder"><span>🏛️</span><b>${esc(t('home.brandPlaceholder'))}</b></div>`}
        </div>
        <div class="brand-info">
          <h3>${esc(t('home.brandTitle'))}</h3>
          <p>${esc(t('home.brandDesc'))}</p>
          <div class="row" style="margin-top:8px">
            <label class="btn btn-blue btn-sm" style="cursor:pointer">${esc(t('home.brandUpload'))}<input type="file" id="brand-file" accept="image/png,image/jpeg,image/svg+xml,image/webp" style="display:none"></label>
            ${brand.logo ? `<button type="button" class="btn btn-ghost btn-sm" id="brand-remove">${esc(t('home.brandRemove'))}</button>` : ''}
          </div>
          <div class="brand-note">${esc(t('home.brandNote'))}</div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="feat-grid">
        <div class="feat admin-feat">
          <div class="fi">🛠️</div>
          <h3>${esc(t('home.adminFeatTitle'))}</h3>
          <p>${esc(t('home.adminFeatDesc'))}</p>
          <div class="row" style="margin-top:10px"><a class="btn btn-navy btn-sm" href="#/admin">${esc(t('nav.admin'))} →</a></div>
        </div>
        <div class="feat">
          <div class="fi">🎤</div>
          <h3>${esc(t('play.voiceTitle'))}</h3>
          <p>${esc(t('how.s1d'))}</p>
          <div class="chip-row" style="margin-top:8px">
            ${['home.ex1', 'home.ex2', 'home.ex3', 'home.ex4', 'home.ex5', 'home.ex6'].map((k) => `<span class="chip">${esc(t(k))}</span>`).join('')}
          </div>
        </div>
        <div class="feat">
          <div class="fi">🎮</div>
          <h3>${esc(t('admin.hubTitle').replace('🎮 ', ''))}</h3>
          <p>${esc(t('admin.hubDesc'))}</p>
          <div class="row" style="margin-top:10px"><a class="btn btn-white btn-sm" href="${HUB_URL}" target="_blank" rel="noopener">${esc(t('admin.hubBtn'))}</a></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="center-card">
        <img src="./assets/hero-center.jpg" alt="청소년수련관 외관 예시 사진" decoding="async">
        <div>
          <h3>${esc(t('home.centerTitle'))}</h3>
          <p>${esc(t('home.centerDesc'))}</p>
          <div class="center-note">${esc(t('home.centerNote'))}</div>
        </div>
      </div>
    </section>
  </div>
  ${sourceButton()}
  ${footer()}`;

  bindHeader(root, { rerender });
  bindSource(root);

  const fileInp = root.querySelector('#brand-file');
  fileInp?.addEventListener('change', () => {
    const f = fileInp.files && fileInp.files[0];
    if (!f) return;
    if (!/^image\/(png|jpeg|svg\+xml|webp)$/.test(f.type)) { toast(t('home.brandBadFile')); fileInp.value = ''; return; }
    if (f.size > 2 * 1024 * 1024) { toast(t('home.brandSize')); fileInp.value = ''; return; }
    const fr = new FileReader();
    fr.onload = () => {
      store.saveBranding(String(fr.result || ''), f.name);
      toast(t('home.brandSaved'));
      if (rerender) rerender();
    };
    fr.onerror = () => toast(t('home.brandBadFile'));
    fr.readAsDataURL(f);
  });
  root.querySelector('#brand-remove')?.addEventListener('click', () => {
    store.clearBranding();
    toast(t('home.brandRemoved'));
    if (rerender) rerender();
  });

  window.scrollTo({ top: 0, behavior: 'auto' });
}
