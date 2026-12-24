/* =========================================================
   VCIS — 인터랙션
   히어로 스크롤 시퀀스 · 필터 · 모달/드로어 · 진단 추천 · 검색 · 비교 · 관심 목록 · 상담 폼 · 토스트
   외부 라이브러리 없음
   ========================================================= */
(() => {
  'use strict';
  const D = JSON.parse(document.getElementById('vicsData').textContent);
  const T = D.t;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const prog = (v, a, b) => clamp((v - a) / (b - a));
  const ease = k => 1 - Math.pow(1 - k, 3);
  const fmt = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] ?? m));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RTL = document.documentElement.dir === 'rtl';
  const PROGS = D.programs;
  const PBYID = Object.fromEntries(PROGS.map(p => [p.id, p]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }
  };
  const icon = (id, cls = 'i') => `<svg class="${cls}"><use href="#${id}"/></svg>`;
  const ptxt = id => T.programs.items[id];
  const fieldName = f => f === 'general' ? T.general : (T.fields.items[f] || {}).name || f;
  const countryNames = p => p.countries.map(c => T.countries[c]).join(' · ');
  const img = path => D.base + 'assets/img/' + path;
  const imgM = path => img(path.replace(/\.webp$/, '-m.webp'));   // 800px 판 (tools/make_mobile_images.py)
  const imgSet = path => `src="${img(path)}" srcset="${imgM(path)} 800w, ${img(path)} 1400w" sizes="(max-width: 820px) 100vw, 880px"`;

  const NARROW = () => innerWidth < 821;
  // 데스크톱 크로미움이면 리퀴드 글래스 굴절 필터 사용 (모바일은 GPU 부담이 커서 제외)
  const ua = navigator.userAgent;
  if (/Chrome\//.test(ua) && !/Firefox|CriOS|FxiOS|Android/.test(ua) && matchMedia('(hover: hover) and (pointer: fine)').matches && !REDUCE) document.documentElement.classList.add('lg-svg');

  /* ---------- 토스트 ---------- */
  const toastBox = $('#toasts');
  function toast(msg, opt = {}) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = icon(opt.icon || 'i-check') + `<span>${opt.html ? msg : esc(msg)}</span>`;
    toastBox.appendChild(el);
    while (toastBox.children.length > 3) toastBox.firstChild.remove();
    // 열린 다이얼로그보다 위에 보이도록 top layer로 다시 올림
    if (toastBox.showPopover) { try { if (toastBox.matches(':popover-open')) toastBox.hidePopover(); toastBox.showPopover(); } catch { } }
    setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); if (!toastBox.children.length && toastBox.hidePopover) { try { toastBox.hidePopover(); } catch { } } }, 380); }, opt.ms || 3200);
    return el;
  }

  /* ---------- 다이얼로그 (모달·드로어·팔레트) ---------- */
  const lastFocus = new WeakMap();
  let dlgZ = 0;   // 창이 열린 차례
  function openDlg(d) {
    if (!d) return;
    clearTimeout(d.vsT); d.classList.remove('is-closing');   // 닫히는 중에 다시 부르면 닫기를 거둔다
    if (d.open) {
      if (!$$('dialog[open]').some(x => x.dlgN > d.dlgN)) return;
      d.close();   // 다른 창에 가려 있으면 맨 앞으로 다시 올린다
    } else lastFocus.set(d, document.activeElement);
    d.dlgN = ++dlgZ;
    d.showModal();
    const s = $('.sheet-in', d); if (s) s.scrollTop = 0;   // 닫혀 있을 때는 되돌릴 수 없어서, 연 다음 맨 위로 올린다
    document.documentElement.style.overflow = 'hidden';
  }
  function closeDlg(d) {
    if (!d || !d.open || d.classList.contains('is-closing')) return;
    d.classList.add('is-closing');
    d.vsT = setTimeout(() => {
      d.classList.remove('is-closing'); d.close();
      if (!$$('dialog[open]').length) document.documentElement.style.overflow = '';
      const f = lastFocus.get(d); if (f && f.focus) f.focus({ preventScroll: true });
    }, REDUCE ? 0 : 360);
  }
  $$('dialog.sheet').forEach(d => {
    d.addEventListener('cancel', e => { e.preventDefault(); closeDlg(d); });
    d.addEventListener('click', e => { if (e.target === d) closeDlg(d); });
  });
  document.addEventListener('click', e => {
    const c = e.target.closest('.js-close');
    if (c) closeDlg(c.closest('dialog'));
  });

  /* ---------- 헤더: 메가 메뉴·언어 ---------- */
  const mega = $('.has-mega');
  const megaBtn = mega && $('.gnb-link', mega);
  function setMega(on) { if (!mega) return; mega.classList.toggle('is-open', on); megaBtn.setAttribute('aria-expanded', on); }
  if (mega) {
    let tm;
    mega.addEventListener('mouseenter', () => { clearTimeout(tm); setMega(true); });
    mega.addEventListener('mouseleave', () => { tm = setTimeout(() => setMega(false), 160); });
    megaBtn.addEventListener('click', () => setMega(!mega.classList.contains('is-open')));
  }
  const langBtn = $('.lang-btn'), langPop = $('#langPop');
  langBtn.addEventListener('click', e => { e.stopPropagation(); const on = langPop.hidden; langPop.hidden = !on; langBtn.setAttribute('aria-expanded', on); });
  document.addEventListener('click', e => {
    if (!e.target.closest('.lang')) { langPop.hidden = true; langBtn.setAttribute('aria-expanded', 'false'); }
    if (mega && !e.target.closest('.has-mega')) setMega(false);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { langPop.hidden = true; setMega(false); } });
  $$('[data-lang-link], .ftr-langs a, .m-langs a').forEach(a => a.addEventListener('click', () => store.set('vics.lang', a.getAttribute('hreflang'))));

  // 헤더 메뉴 폭 맞추기 (언어마다 길이가 달라 CSS 중단점만으로는 부족)
  const hin = $('.hdr-in'), prioLinks = $$('.gnb [data-prio]').sort((a, b) => b.dataset.prio - a.dataset.prio);
  function fitNav() {
    const root = document.documentElement;
    root.classList.remove('nav-compact', 'nav-trim'); prioLinks.forEach(l => l.hidden = false);
    if (innerWidth <= 1024 || !hin) return;
    const fits = () => hin.scrollWidth <= hin.clientWidth + 1;
    if (fits()) return;
    root.classList.add('nav-trim');   // 햄버거 버튼 폭까지 포함해서 잰다
    let n = 0; while (!fits() && n < prioLinks.length - 1) prioLinks[n++].hidden = true;
    if (!fits()) { prioLinks.forEach(l => l.hidden = false); root.classList.replace('nav-trim', 'nav-compact'); }
  }
  fitNav();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);
  let fnT; addEventListener('resize', () => { clearTimeout(fnT); fnT = setTimeout(fitNav, 120); });

  // 메뉴 드로어
  $$('.js-menu-open').forEach(b => b.addEventListener('click', () => openDlg($('#dlgMenu'))));
  $$('.js-close-nav').forEach(a => a.addEventListener('click', () => closeDlg($('#dlgMenu'))));

  // 첫 화면이 다 뜬 뒤 한가할 때 부른다. 파일 하나가 응답하지 않아도 8초 뒤에는 부른다
  const whenLoaded = fn => {
    let done = false;
    const go = () => { if (done) return; done = true; window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200); };
    if (document.readyState === 'complete') go(); else { addEventListener('load', go, { once: true }); setTimeout(go, 8000); }
  };

  // 아래쪽 섹션 배치 미루기(.cv)를 끈다: 이 페이지 글자에 필요한 글꼴을 먼저 받아 두고 한 번에. 누르거나 키를 치면 바로 끈다(이동할 자리가 정확해야 하므로)
  const cvOff = () => { document.documentElement.classList.remove('cv'); removeEventListener('pointerdown', cvOff, true); removeEventListener('keydown', cvOff, true); };
  if (document.documentElement.classList.contains('cv')) {
    addEventListener('pointerdown', cvOff, true); addEventListener('keydown', cvOff, true);
    whenLoaded(() => {
      const fam = getComputedStyle(document.body).fontFamily, text = [...new Set(document.body.textContent)].join('');
      Promise.race([Promise.all([400, 500, 700, 900].map(w => document.fonts.load(`${w} 16px ${fam}`, text))), new Promise(r => setTimeout(r, 6000))]).catch(() => { }).then(cvOff);
    });
  }
  // 보던 자리를 적어 둔다: 새로고침하거나 되돌아왔을 때 중간부터 보게 되면 template.html 이 .cv 를 켜지 않는다(켜면 다른 섹션에 서게 된다)
  const keepY = () => { try { sessionStorage.setItem('vics.y:' + location.pathname, Math.round(scrollY)); } catch { } };
  addEventListener('pagehide', keepY); document.addEventListener('visibilitychange', keepY);

  /* ---------- 히어로: 영상 선택 + 스크롤 시퀀스 ---------- */
  const hero = $('.hero'), video = $('#heroVideo'), media = $('#heroMedia');
  const vidToggle = $('#vidToggle');
  let userPaused = REDUCE;
  let vMode = '';
  function pickVideo() {
    const portrait = innerWidth < 821 && innerHeight > innerWidth;
    const conn = navigator.connection || {};
    const slow = conn.saveData || /(^|-)2g|3g/.test(conn.effectiveType || '');
    // 4K(18MB)는 정말 큰 화면이면서 회선 · 기기가 넉넉할 때만
    const big = innerWidth * (devicePixelRatio || 1) >= 3200 && !slow && (conn.downlink ?? 10) >= 10 && (navigator.deviceMemory ?? 8) >= 8;
    const mode = portrait ? 'portrait' : big ? '4k' : 'hd';
    if (mode === vMode) return;
    const t = video.currentTime || 0;
    const src = video.dataset['src' + (mode === '4k' ? '4k' : mode === 'hd' ? 'Hd' : 'Portrait')];
    if (portrait) video.poster = video.dataset.posterPortrait;
    vMode = mode;
    video.innerHTML = `<source src="${src}" type="video/mp4">`;
    video.load();
    if (t) video.currentTime = t;
    if (!userPaused) video.play().catch(() => { });
  }
  function setVidBtn() {
    const paused = video.paused;
    vidToggle.innerHTML = icon(paused ? 'i-play' : 'i-pause');
    vidToggle.setAttribute('aria-label', paused ? vidToggle.dataset.labelPlay : vidToggle.dataset.labelPause);
  }
  if (video) {
    // 데이터 절약 모드: 자동 재생하지 않음 (포스터만, 재생 버튼으로 시작)
    if ((navigator.connection || {}).saveData) userPaused = true;
    if (REDUCE || userPaused) { video.removeAttribute('autoplay'); video.pause(); }
    if (innerWidth < 821 && innerHeight > innerWidth) video.poster = video.dataset.posterPortrait;
    // 영상(5~7MB)은 첫 화면과 글꼴이 다 뜬 뒤에 받는다. 그때까지는 첫 장면 그림이 보인다
    let vidOn = false, vis = false, ready = false;
    const vidStart = () => { if (vidOn) return; vidOn = true; pickVideo(); };
    whenLoaded(() => { ready = true; if (vis) vidStart(); });
    let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (vidOn && vis) pickVideo(); }, 300); });
    video.addEventListener('play', setVidBtn); video.addEventListener('pause', setVidBtn);
    vidToggle.addEventListener('click', () => { vidStart(); if (video.paused) { userPaused = false; video.play().catch(() => { }); } else { userPaused = true; video.pause(); } });
    new IntersectionObserver(([en]) => { vis = en.isIntersecting; if (!vis) { video.pause(); return; } if (vidOn) pickVideo(); else if (ready) vidStart(); if (!userPaused) video.play().catch(() => { }); }, { threshold: 0.05 }).observe(media);
    setVidBtn();
  }
  const hEls = {
    eyebrow: $('.hero-eyebrow'), lines: $$('.hero-h1 .ln > span'), lead: $('.hero-lead'), cta: $('.hero-cta'),
    stats: $$('.hero-stats .stat'), scrim: $('.hero-scrim'), cue: $('.hero-cue'), bar: $('#heroProg')
  };
  let statsCounted = false;
  function heroFrame() {
    if (!hero || REDUCE) return;
    const r = hero.getBoundingClientRect(), vh = innerHeight;
    const p = clamp(-r.top / Math.max(1, r.height - vh));
    const k = ease(prog(p, 0.05, 0.34));
    const narrow = innerWidth < 821;
    media.style.clipPath = `inset(${(k * (narrow ? 1.4 : 2.4)).toFixed(3)}vh ${(k * (narrow ? 3 : 2.4)).toFixed(3)}vw round ${(k * (narrow ? 18 : 28)).toFixed(2)}px)`;
    hEls.scrim.style.opacity = (k * 0.96).toFixed(3);
    video.style.filter = k > 0.001 ? `blur(${(k * 10).toFixed(2)}px) brightness(${(1 - k * 0.3).toFixed(3)})` : '';
    video.style.transform = `scale(${(1 + k * 0.06).toFixed(4)})`;
    const set = (el, a, b, dist = 18) => { const q = ease(prog(p, a, b)); el.style.opacity = q.toFixed(3); el.style.transform = `translateY(${((1 - q) * dist).toFixed(2)}px)`; };
    if (hEls.eyebrow) set(hEls.eyebrow, 0.08, 0.2);
    hEls.lines.forEach((ln, i) => { const q = ease(prog(p, 0.11 + i * 0.07, 0.3 + i * 0.07)); ln.style.transform = `translateY(${((1 - q) * 110).toFixed(2)}%)`; });
    set(hEls.lead, 0.28, 0.44); set(hEls.cta, 0.34, 0.5);
    hEls.stats.forEach((s, i) => set(s, 0.46 + i * 0.05, 0.6 + i * 0.05, 40));
    if (!statsCounted && p > 0.5) { statsCounted = true; hEls.stats.forEach(s => countUp($('b', s))); }
    hEls.cue.style.opacity = (1 - prog(p, 0, 0.05)).toFixed(3);
    hEls.bar.style.transform = `scaleX(${p.toFixed(4)})`;
  }

  /* ---------- 스크롤 공통 ---------- */
  const hdr = $('#hdr'), toTop = $('#toTop'), finderBg = $('.finder-bg'), dock = $('#mDock');
  let ticking = false, lastY = scrollY, dockBlock = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scrollY, dy = y - lastY; lastY = y;
      document.body.classList.toggle('is-top', y < 10);
      toTop.classList.toggle('is-on', y > innerHeight * 2.2);
      // 모바일: 내릴 때 헤더 숨김 · 올릴 때 다시 표시 / 히어로 이후 하단 바
      const pastHero = hero ? y > hero.offsetHeight - innerHeight * 0.6 : y > innerHeight;
      if (NARROW()) {
        if (dy > 6 && y > innerHeight) hdr.classList.add('is-hidden');
        else if (dy < -6 || y < innerHeight) hdr.classList.remove('is-hidden');
      } else hdr.classList.remove('is-hidden');
      const dockOn = NARROW() && pastHero && !dockBlock;
      if (dock) { dock.classList.toggle('is-on', dockOn); document.body.classList.toggle('dock-on', dockOn); }
      heroFrame(); seqFrame();
      if (finderBg) { const r = finderBg.parentElement.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) finderBg.style.setProperty('--py', ((r.top - innerHeight / 2) * -0.12).toFixed(1) + 'px'); }
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  // 상담·제휴 섹션과 푸터가 보이면 하단 바를 내림 (같은 버튼이 화면에 있으므로)
  const dockHide = new Set();
  const dockIO = new IntersectionObserver(ens => { ens.forEach(en => en.isIntersecting ? dockHide.add(en.target) : dockHide.delete(en.target)); dockBlock = dockHide.size > 0; onScroll(); }, { threshold: 0.15 });
  ['#contact', '#partner', '.ftr'].forEach(s => { const el = $(s); if (el) dockIO.observe(el); });
  // 배경 이미지 지연 로드
  // (CSS 변수 안의 상대 경로는 CSS 파일 기준으로 풀려서 깨지므로, 여기서 절대 URL로 바꿔 넣는다)
  const bgIO = new IntersectionObserver(ens => ens.forEach(en => {
    if (!en.isIntersecting) return;
    const el = en.target, src = (NARROW() && el.dataset.bgM) || el.dataset.bg;
    if (src) el.style.backgroundImage = `url("${new URL(src, location.href).href}")`;
    bgIO.unobserve(el);
  }), { rootMargin: '120% 0px' });
  $$('.lazy-bg').forEach(el => bgIO.observe(el));
  // 아래쪽 그림은 첫 화면이 뜬 뒤 네 장씩 미리 받아 둔다(데이터 절약 모드 제외). 빨리 내려도 빈 칸이 보이지 않게
  if (!(navigator.connection || {}).saveData) whenLoaded(() => {
    const list = $$('main img[loading="lazy"], section img[loading="lazy"]').filter(im => !im.complete && !im.closest('.lw-tile'));
    const next = () => { const im = list.shift(); if (!im) return; im.addEventListener('load', next, { once: true }); im.addEventListener('error', next, { once: true }); im.loading = 'eager'; };
    for (let i = 0; i < 4; i++) next();
  });
  toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' }));

  /* ---------- 기관 슬라이더: 나라 이름 현지화 · 유형 필터 · 멈춤 ---------- */
  const LW = D.logoWall || [];
  let regionName = null;
  try { regionName = new Intl.DisplayNames([D.lang === 'zh' ? 'zh-Hans' : D.lang], { type: 'region' }); } catch { }
  const ccOne = cc => { const c = cc === 'uk' ? 'GB' : cc.toUpperCase(); try { return (regionName && regionName.of(c)) || c; } catch { return c; } };
  const ccName = cc => String(cc).split(',').map(ccOne).join(' · ');   // 여러 나라 기관: "ae,uk" → 아랍에미리트 · 영국
  $$('.lw-meta i[data-cc]').forEach(i => i.textContent = ccName(i.dataset.cc));
  const lwTile = (x, dup) => `<li class="lw-tile${x.logo ? ' has-logo' : ''}" data-type="${x.type}"${dup ? ' aria-hidden="true"' : ''}>${x.logo ? `<img src="${img(x.logo)}" alt="${esc(x.name)}" loading="lazy" decoding="async">` : `<span class="lw-name">${esc(x.name)}</span>`}<span class="lw-meta"><i>${esc(ccName(x.cc))}</i>${x.city ? `<span>${esc(x.city)}</span>` : ''}</span></li>`;
  const lwRows = $('#lwRows');
  function lwFilter(type) {
    const items = LW.filter(x => !type || x.type === type);
    const nRows = Math.min(3, Math.max(1, Math.ceil(items.length / 6)));
    lwRows.innerHTML = Array.from({ length: nRows }, (_, r) => {
      let row = items.filter((_, i) => i % nRows === r);
      const base = row.slice(); while (row.length < 10) row = row.concat(base);   // 화면을 채울 만큼 반복
      const half = row.map((x, i) => lwTile(x, i >= base.length)).join('');
      return `<div class="lw-row${r === 1 ? ' rev' : ''}" style="--dur:${Math.max(40, row.length * 3.4)}s"><ul class="lw-track">${half}${row.map(x => lwTile(x, true)).join('')}</ul></div>`;
    }).join('');
  }
  $$('.lw-chip').forEach(b => b.addEventListener('click', () => {
    $$('.lw-chip').forEach(c => c.setAttribute('aria-pressed', c === b));
    lwFilter(b.dataset.lwType);
  }));
  $$('.js-lw-pause').forEach(b => b.addEventListener('click', () => {
    const on = !document.documentElement.classList.contains('lw-paused');
    document.documentElement.classList.toggle('lw-paused', on);
    $$('.js-lw-pause').forEach(x => { x.setAttribute('aria-pressed', on); x.setAttribute('aria-label', on ? x.dataset.labelPlay : x.dataset.labelPause); x.innerHTML = icon(on ? 'i-play' : 'i-pause'); });
  }));

  /* ---------- 등장 · 숫자 ---------- */
  function countUp(el) {
    if (!el || el.dataset.done) return; el.dataset.done = 1;
    const to = +el.dataset.count || +el.textContent; if (REDUCE) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 1300;
    const step = now => { const k = ease(clamp((now - t0) / dur)); el.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const io = new IntersectionObserver(ens => ens.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add('is-in'); io.unobserve(en.target);
    $$('[data-count]', en.target).forEach(countUp);
  }), { rootMargin: '0px 0px -4% 0px' });
  $$('.reveal').forEach((el, i) => { el.style.setProperty('--d', ((i % 4) * 0.06) + 's'); io.observe(el); });
  $$('.net-stats [data-count]').forEach(el => el.textContent = '0');

  /* ---------- 아코디언 애니메이션 (details) ---------- */
  $$('[data-acc] details, .net-groups details').forEach(d => {
    const sum = $('summary', d);
    sum.addEventListener('click', e => {
      if (REDUCE) return;
      e.preventDefault();
      if (d.dataset.anim) return;
      d.dataset.anim = 1; d.style.overflow = 'hidden';
      const end = () => { d.style.height = ''; d.style.overflow = ''; delete d.dataset.anim; };
      if (d.open) {
        const a = d.offsetHeight, b = sum.offsetHeight;
        d.animate({ height: [a + 'px', b + 'px'] }, { duration: 320, easing: 'cubic-bezier(.22,.61,.36,1)' }).onfinish = () => { d.open = false; end(); };
      } else {
        const b = sum.offsetHeight; d.open = true; const a = d.offsetHeight;
        d.animate({ height: [b + 'px', a + 'px'] }, { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = end;
      }
    });
  });

  /* ---------- 과정 탭 ---------- */
  $$('[data-tabs]').forEach(box => {
    const tabs = $$('[role=tab]', box), list = $('.tab-list', box), ink = $('.tab-ink', box);
    function moveInk(tab) {
      if (!tab || !ink) return;
      const horizontal = getComputedStyle(list).flexDirection === 'row';
      if (horizontal) { ink.style.top = 'auto'; ink.style.height = '2px'; ink.style.width = tab.offsetWidth + 'px'; ink.style.left = tab.offsetLeft + 'px'; ink.style.right = 'auto'; ink.style.transform = 'none'; }
      else { ink.style.left = ''; ink.style.right = ''; ink.style.width = ''; ink.style.top = '0'; ink.style.height = tab.offsetHeight + 'px'; ink.style.transform = `translateY(${tab.offsetTop}px)`; }
    }
    function select(tab, focus) {
      tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = !on; });
      moveInk(tab); if (focus) tab.focus();
      if (getComputedStyle(list).flexDirection === 'row') tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: REDUCE ? 'auto' : 'smooth' });
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => {
        const k = e.key; let j = null;
        if (['ArrowDown', 'ArrowRight'].includes(k)) j = (i + (RTL && k === 'ArrowRight' ? -1 : 1) + tabs.length) % tabs.length;
        if (['ArrowUp', 'ArrowLeft'].includes(k)) j = (i - (RTL && k === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
        if (k === 'Home') j = 0; if (k === 'End') j = tabs.length - 1;
        if (j != null) { e.preventDefault(); select(tabs[j], true); }
      });
    });
    requestAnimationFrame(() => moveInk(tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0]));
    addEventListener('resize', () => moveInk(tabs.find(t => t.getAttribute('aria-selected') === 'true')));
  });

  /* ---------- 프로그램 필터 ---------- */
  const grid = $('#pgrid'), cards = $$('.pcard', grid), pempty = $('#pempty'), pcount = $('.pf-count');
  // 모바일: 카드 6개씩 보여주고 '더 보기'로 이어서 (32개 한 줄이면 화면 20장 분량)
  const pmore = $('#pmore'), pmoreN = $('.pmore-n'), PAGE = 6;
  let shown = PAGE, visList = [];
  function paginate() {
    const lim = NARROW() ? shown : Infinity;
    visList.forEach((c, i) => c.hidden = i >= lim);
    const rest = visList.length - Math.min(lim, visList.length);
    pmore.hidden = rest <= 0;
    pmoreN.textContent = rest > 0 ? ` (${rest})` : '';
  }
  $('.js-pmore').addEventListener('click', () => {
    const first = visList[shown];
    shown += PAGE * 2; paginate();
    if (first) { const b = $('a, button', first); b && b.focus({ preventScroll: true }); }
  });
  let pmW = innerWidth; addEventListener('resize', () => { if ((pmW < 821) !== (innerWidth < 821)) { pmW = innerWidth; paginate(); } });
  visList = cards.slice(); paginate();
  const F = { route: new Set(), field: new Set(), country: new Set(), teach: new Set(), dur: new Set(), online: false, q: '' };
  const qIndex = Object.fromEntries(PROGS.map(p => {
    const t = ptxt(p.id);
    return [p.id, [t.title, t.summary, t.who, (t.points || []).join(' '), p.inst.join(' '), countryNames(p), p.fields.map(fieldName).join(' '), T.routes.items[p.route].name].join(' ').toLowerCase()];
  }));
  function matches(p, f = F) {
    const any = (set, arr) => !set.size || arr.some(v => set.has(v));
    if (!any(f.route, [p.route])) return false;
    if (!any(f.field, p.fields)) return false;
    if (!any(f.country, p.countries)) return false;
    if (!any(f.teach, p.teach)) return false;
    if (!any(f.dur, [p.dur])) return false;
    if (f.online && !p.online) return false;
    if (f.q) { const words = f.q.toLowerCase().split(/\s+/).filter(Boolean); if (!words.every(w => qIndex[p.id].includes(w))) return false; }
    return true;
  }
  function syncChips() {
    $$('.pf-row').forEach(row => { const g = row.dataset.group; $$('.fchip', row).forEach(b => b.setAttribute('aria-pressed', F[g].has(b.dataset.v))); });
    $('#pOnline').checked = F.online; $('#pq').value = F.q;
  }
  function applyFilters() {
    syncChips();
    const sort = $('#psort').value;
    const durOrder = { short: 0, mid: 1, year: 2, long: 3 };
    const vis = cards.filter(c => matches(PBYID[c.dataset.id]));
    const sorted = [...cards].sort((a, b) => {
      if (sort === 'budget') return (+a.dataset.budget - +b.dataset.budget) || (+a.dataset.order - +b.dataset.order);
      if (sort === 'dur') return (durOrder[a.dataset.dur] - durOrder[b.dataset.dur]) || (+a.dataset.order - +b.dataset.order);
      return +a.dataset.order - +b.dataset.order;
    });
    sorted.forEach(c => { grid.appendChild(c); c.hidden = !vis.includes(c); c.classList.add('is-in'); });
    visList = sorted.filter(c => vis.includes(c)); shown = PAGE; paginate();
    pempty.hidden = vis.length > 0;
    pcount.textContent = fmt(pcount.dataset.tpl, { n: vis.length });
  }
  $$('.pf-row .fchip').forEach(b => b.addEventListener('click', () => {
    const g = b.closest('.pf-row').dataset.group, v = b.dataset.v;
    F[g].has(v) ? F[g].delete(v) : F[g].add(v); applyFilters();
  }));
  $('#pOnline').addEventListener('change', e => { F.online = e.target.checked; applyFilters(); });
  let qT; $('#pq').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { F.q = e.target.value.trim(); applyFilters(); }, 260); });
  $('#psort').addEventListener('change', () => applyFilters());
  function resetFilters() { Object.keys(F).forEach(k => F[k] instanceof Set ? F[k].clear() : null); F.online = false; F.q = ''; }
  $('.js-reset').addEventListener('click', () => { resetFilters(); applyFilters(); });
  function filterAndGo(set) {
    resetFilters(); Object.entries(set).forEach(([g, v]) => v && F[g].add(v));
    if (set.country) { const m = $('.pf-more'); if (m) m.open = true; }
    applyFilters();
    setMega(false);
    $('#programs').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' });
  }
  $$('.js-filter').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    if (a.dataset.filterReset) { resetFilters(); applyFilters(); $('#programs').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' }); setMega(false); return; }
    filterAndGo({ route: a.dataset.filterRoute, field: a.dataset.filterField, country: a.dataset.filterCountry });
  }));

  /* ---------- 바로 찾기 ---------- */
  const finder = $('#finder');
  function finderState() { const fd = new FormData(finder); return { route: fd.get('route'), field: fd.get('field'), country: fd.get('country') }; }
  function finderCount() {
    const s = finderState();
    const f = { route: new Set(s.route ? [s.route] : []), field: new Set(s.field ? [s.field] : []), country: new Set(s.country ? [s.country] : []), teach: new Set(), dur: new Set(), online: false, q: '' };
    const n = PROGS.filter(p => matches(p, f)).length;
    const out = $('.finder-out'); out.textContent = fmt(out.dataset.tpl, { n });
  }
  finder.addEventListener('change', finderCount);
  finder.addEventListener('submit', e => { e.preventDefault(); filterAndGo(finderState()); });
  finderCount();

  /* ---------- 관심 목록 ---------- */
  let saved = store.get('vics.saved', []).filter(id => PBYID[id]);
  function syncSaved() {
    $$('.js-save').forEach(b => b.setAttribute('aria-pressed', saved.includes(b.dataset.id)));
    $$('[data-saved-count]').forEach(c => { c.textContent = saved.length; c.hidden = !saved.length; });
    store.set('vics.saved', saved);
  }
  function toggleSave(id, btn) {
    const on = !saved.includes(id);
    saved = on ? [...saved, id] : saved.filter(x => x !== id);
    syncSaved();
    if (btn) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
    toast(on ? T.saved.added : T.saved.removed, { icon: 'i-heart' });
    if ($('#dlgSaved').open) renderSaved();
  }
  document.addEventListener('click', e => { const b = e.target.closest('.js-save'); if (b) toggleSave(b.dataset.id, b); });
  function renderSaved() {
    const box = $('#savedList');
    box.innerHTML = saved.length ? saved.map(id => {
      const p = PBYID[id], t = ptxt(id);
      return `<div class="saved-item"><img src="${imgM(p.img)}" alt=""><div><b>${esc(t.title)}</b><span>${esc(countryNames(p))} · ${esc(t.duration)}</span></div><button class="icon-btn heart js-save" data-id="${id}" aria-pressed="true" aria-label="${esc(T.programs.save)}">${icon('i-heart')}</button></div>`;
    }).join('') : `<p class="saved-empty">${esc(T.saved.empty)}</p>`;
    $('.js-consult-saved').hidden = !saved.length;
  }
  $$('.js-saved-open').forEach(b => b.addEventListener('click', () => {
    const menu = $('#dlgMenu'), go = () => { renderSaved(); openDlg($('#dlgSaved')); };
    if (menu.open) { closeDlg(menu); setTimeout(go, REDUCE ? 0 : 380); } else go();
  }));
  $('.js-consult-saved').addEventListener('click', () => { closeDlg($('#dlgSaved')); openConsult({ saved: true }); });
  $('#savedList').addEventListener('click', e => { const it = e.target.closest('.saved-item'); if (it && !e.target.closest('.js-save')) { const id = $('.js-save', it).dataset.id; openProgram(id); } });
  syncSaved();

  /* ---------- 비교 ---------- */
  let cmp = [];
  const cmpBar = $('#cmpBar');
  function syncCmp() {
    $$('.js-compare').forEach(c => c.checked = cmp.includes(c.value));
    cmpBar.hidden = !cmp.length;
    $('#cmpText').textContent = fmt($('#cmpText').dataset.tpl, { n: cmp.length });
  }
  document.addEventListener('change', e => {
    const c = e.target.closest('.js-compare'); if (!c) return;
    if (c.checked) { if (cmp.length >= 3) { c.checked = false; toast(T.programs.compareMax, { icon: 'i-info' }); return; } cmp.push(c.value); }
    else cmp = cmp.filter(x => x !== c.value);
    syncCmp();
  });
  $('.js-cmp-clear').addEventListener('click', () => { cmp = []; syncCmp(); });
  $('.js-cmp-open').addEventListener('click', () => {
    const rows = [
      [T.programs.filterRoute, p => T.routes.items[p.route].name],
      [T.programs.filterField, p => p.fields.map(fieldName).join(', ')],
      [T.programs.countries, p => countryNames(p)],
      [T.programs.teach, p => p.teach.map(l => T.teachLangs[l]).join(', ')],
      [T.programs.duration, p => ptxt(p.id).duration],
      [T.programs.budget, p => T.budgets[p.budget]],
      [T.programs.english, p => p.eng === '-' ? T.programs.englishNone : p.eng + '+'],
      [T.programs.levels, p => p.levels.map(l => T.levels[l]).join(', ')],
      [T.programs.who, p => ptxt(p.id).who],
      [T.programs.online, p => p.online ? '✓' : '—'],
      [T.programs.institutions, p => p.inst.join(', ') || T.programs.institutionsNone]
    ];
    const ps = cmp.map(id => PBYID[id]);
    $('#compareSheet').innerHTML = `<header class="sheet-h"><h2 id="dlgCompareT">${esc(T.programs.compareOpen)}</h2><button class="icon-btn js-close" aria-label="${esc(T.ui.close)}">${icon('i-close')}</button></header>
      <div class="cmp-wrap"><table class="cmp-table"><thead><tr><th></th>${ps.map(p => `<th scope="col">${esc(ptxt(p.id).title)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(([k, f]) => `<tr><th scope="row">${esc(k)}</th>${ps.map(p => `<td>${esc(f(p))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    openDlg($('#dlgCompare'));
  });

  /* ---------- 프로그램 상세 모달 ---------- */
  // 상세 모달 하단: 이 과정과 연결된 대학 순위 · 졸업 후 진로로 이동
  function pmLinks(p) {
    const rkU = D.rank ? D.rank.overseas.filter(u => (u.programs || []).includes(p.id)) : [];
    const f = p.fields.find(x => $('#crtab-' + x)) || (p.fields.includes('general') ? 'general' : null);
    if (!rkU.length && !f) return '';
    return `<div class="pm-links">${rkU.length ? `<button type="button" class="btn-text" data-go-rank="${rkU[0].id}">${esc(T.rank.seeRank)} <span class="pm-links-n">${esc(rkU.map(u => u.en).slice(0, 3).join(' · '))}${rkU.length > 3 ? ' …' : ''}</span>${icon('i-arrow')}</button>` : ''}${f ? `<button type="button" class="btn-text" data-go-career="${f}">${esc(T.careers.seeCareer)}${icon('i-arrow')}</button>` : ''}</div>`;
  }
  /* ---------- 학교별 상세 (src/schools.json 에 학교가 있는 프로그램만) ---------- */
  const TS = T.schools, SCH = D.schools || {};
  const RKBY = D.rank ? Object.fromEntries([...D.rank.korea.map(u => [u.id, { ...u, kr: true }]), ...D.rank.overseas.map(u => [u.id, u])]) : {};
  const scRank = (u, sub) => sub === 'qs' ? u.qs : (u.sub || {})[sub];
  const scNum = r => { const m = /^=?(\d+)(?:-(\d+))?/.exec(r || ''); return m ? (m[2] ? (+m[1] + +m[2]) / 2 : +m[1]) : 1e9; };
  const scShow = r => r ? `<bdi dir="ltr">#${esc(String(r).replace(/^=/, ''))}</bdi>` : esc(TS.noRank);
  const scUni = s => D.lang === 'ko' ? s.ko : s.en;
  // 대학 엠블럼: data.json rankings.korea 의 logo. config.univLogos 에 없는 학교는 빌드 때 빠지고 약칭 이름표로 보인다
  const scMark = k => k.logo ? `<img src="${img('univ/' + k.logo)}" alt="" loading="lazy" decoding="async">` : `<span class="sc-abbr" lang="en" style="--c:${k.color}">${esc(k.abbr)}</span>`;
  // 정원 {m: 의학, d: 치의학}. 의학만 있으면 숫자만, 치의학이 끼면 과정 이름을 붙인다
  const scSeats = o => ['m', 'd'].filter(k => o[k] !== undefined).map(k => (o.d !== undefined ? TS[k === 'm' ? 'med' : 'dent'] + ' ' : '') + fmt(TS.seatsN, { n: o[k] })).join(' · ');
  function scPanel(pid, s) {
    const x = TS.items[s.id], S = SCH[pid], sub = s.basis;
    const label = sub === 'qs' ? D.rank.editions.qs : `${D.rank.editions.qsSubject} · ${T.rank.subjects[sub]}`;
    const cards = [...s.kr.map(k => RKBY[k]), { ...(RKBY[s.id] || s), me: true }].filter(Boolean).sort((a, b) => scNum(scRank(a, sub)) - scNum(scRank(b, sub)) || (a.me ? -1 : 1));
    const subs = [...new Set(PBYID[pid].fields.map(f => F2S[f]).filter(Boolean))], rk = u => rkNum((u.sub || {})[subs[0]]) ?? rkNum(u.qs) ?? 0, me = rk({ ...s, ...(RKBY[s.id] || {}) });
    const key = vsKey(s, s.kr.map(id => RKBY[id]).filter(Boolean).sort((a, b) => Math.abs(rk(a) - me) - Math.abs(rk(b) - me)), subs);   // 순위가 가까운 곳부터: 휴대폰 비교 창은 앞의 두 곳만 싣는다
    const list = (k, ic) => x[k] && x[k].length ? `<section class="sc-box"><h4>${icon(ic)}${esc(TS[k])}</h4><ul>${x[k].map(v => `<li>${esc(v)}</li>`).join('')}</ul></section>` : '';
    const fact = (k, v, sm) => v ? `<div><dt>${esc(k)}</dt><dd>${esc(v)}${sm ? `<small>${esc(sm)}</small>` : ''}</dd></div>` : '';
    return `<header class="sc-top"><h3>${esc(scUni(s))}<small lang="it">${esc(D.lang === 'ko' ? s.en + ' · ' + s.it : s.it)}</small></h3><p>${esc(x.place)}</p></header>
      <dl class="sc-facts">${fact(TS.seatsNon, scSeats(s.seats.non), fmt(TS.seatsEu, { n: scSeats(s.seats.eu), y: s.seats.year }))}${fact(TS.tuition, x.tuition)}${fact(TS.krList, s.krList ? TS.krListYes : TS.krListNo, TS.krListSrc)}</dl>
      <section class="sc-mat"><h4>${icon('i-doc')}${esc(TS.materials)}</h4><ul>${s.materials.map(m => `<li><a href="${esc(m.u)}" target="_blank" rel="noopener noreferrer"><span class="sc-k">${esc(TS.kinds[m.k])}</span><b lang="${m.l === 'IT' ? 'it' : 'en'}">${esc(m.t)}</b><em>${esc(m.f)} · ${esc(m.l)}</em>${icon('i-ext')}<span class="sr-only">${esc(TS.newTab)}</span></a></li>`).join('')}</ul></section>
      <div class="sc-grid">${list('strengths', 'i-star')}${list('transport', 'i-train')}${list('environment', 'i-tree')}${list('housing', 'i-home')}</div>
      <section class="sc-cmp"><h4>${esc(TS.compare)}</h4><p class="sc-sum">${esc(x.compare)}</p><p class="sc-basis">${esc(label)}</p>
        <ol>${cards.map((c, i) => `<li class="${c.me ? 'is-me' : ''}" style="--i:${i}"${c.me ? '' : ` data-vs="${key}" data-k="${c.id}"`}><span class="sc-logo">${c.me ? `<b>${esc(x.short)}</b>` : `${scMark(c)}`}</span><b>${esc(D.lang === 'ko' && c.ko ? c.ko : c.en)}</b><em>${scShow(scRank(c, sub))}</em>${c.qs && sub !== 'qs' ? `<small>${esc(T.rank.metrics.qs)} ${scShow(c.qs)}</small>` : ''}</li>`).join('')}</ol>
        ${vsOpenBtn(key)}
        <p class="sc-note">${esc(TS.compareNote)}</p></section>
      ${x.cautions && x.cautions.length ? `<section class="sc-warn"><h4>${icon('i-info')}${esc(TS.cautions)}</h4><ul>${x.cautions.map(v => `<li>${esc(v)}</li>`).join('')}</ul></section>` : ''}
      <details class="sc-src"><summary>${esc(fmt(TS.sources, { d: S.checked }))}${icon('i-chev')}</summary><ul>${s.src.map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a></li>`).join('')}</ul></details>`;
  }
  function scBlock(p) {
    const S = SCH[p.id]; if (!S || !TS) return '';
    return `<section class="sc" data-pid="${p.id}"><p class="pm-h">${esc(TS.title)}</p><p class="sc-lead">${esc(fmt(TS.lead, { n: S.items.length }))}</p>
      <div class="sc-tabs" role="tablist" aria-label="${esc(TS.title)}">${S.items.map((s, i) => `<button type="button" role="tab" id="sct-${s.id}" aria-controls="scPanel" aria-selected="${!i}" tabindex="${i ? -1 : 0}" data-sc="${s.id}">${esc(TS.items[s.id].short)}</button>`).join('')}</div>
      <div class="sc-panel" id="scPanel" role="tabpanel" aria-labelledby="sct-${S.items[0].id}">${scPanel(p.id, S.items[0])}</div>
      <details class="sc-com"><summary>${esc(TS.commonT)}${icon('i-chev')}</summary><dl>${TS.common.map(c => `<div><dt>${esc(c.t)}</dt><dd>${esc(c.d)}</dd></div>`).join('')}</dl></details></section>`;
  }
  function scSelect(btn, focus) {
    const box = btn.closest('.sc'), S = SCH[box.dataset.pid], s = S.items.find(v => v.id === btn.dataset.sc);
    $$('[role="tab"]', box).forEach(b => { const on = b === btn; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    const pn = $('#scPanel'); pn.setAttribute('aria-labelledby', btn.id); pn.innerHTML = scPanel(box.dataset.pid, s);
    pn.classList.remove('is-in'); void pn.offsetWidth; pn.classList.add('is-in');
    const tl = btn.parentElement; tl.scrollTo({ left: btn.offsetLeft - (tl.clientWidth - btn.offsetWidth) / 2, behavior: REDUCE ? 'auto' : 'smooth' });
    if (focus) btn.focus({ preventScroll: true });
  }
  document.addEventListener('click', e => { const b = e.target.closest('.sc-tabs [role="tab"]'); if (b) scSelect(b); });
  document.addEventListener('keydown', e => {
    const b = e.target.closest && e.target.closest('.sc-tabs [role="tab"]'); if (!b) return;
    const all = $$('[role="tab"]', b.parentElement), i = all.indexOf(b), nx = RTL ? -1 : 1;
    const j = { ArrowRight: i + nx, ArrowLeft: i - nx, Home: 0, End: all.length - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault(); scSelect(all[(j + all.length) % all.length], true);
  });
  function openProgram(id) {
    const p = PBYID[id], t = ptxt(id); if (!p) return;
    const st = T.programs.status[p.status];
    $('#programSheet').innerHTML = `
      <div class="pm-x"><button class="icon-btn pm-close js-close" aria-label="${esc(T.ui.close)}">${icon('i-close')}</button></div>
      <div class="pm-hero"><img ${imgSet(p.img)} alt="">
        <div class="pm-t"><p class="pcard-geo">${esc(T.routes.items[p.route].name)} · ${esc(countryNames(p))}</p><h2 id="dlgProgramT">${esc(t.title)}</h2></div></div>
      <div class="pm-body">
        <p class="pm-sum">${esc(t.summary)}</p>
        <ul class="pm-points">${t.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        ${scBlock(p) || lvBlock(p)}
        ${vsBlock(p)}
        <dl class="pm-grid">
          <div class="pm-cell"><dt>${esc(T.programs.who)}</dt><dd>${esc(t.who)}</dd></div>
          <div class="pm-cell"><dt>${esc(T.programs.duration)}</dt><dd>${esc(t.duration)}</dd></div>
          <div class="pm-cell"><dt>${esc(T.programs.budget)}</dt><dd>${esc(T.budgets[p.budget])}</dd></div>
          <div class="pm-cell"><dt>${esc(T.programs.teach)}</dt><dd>${esc(p.teach.map(l => T.teachLangs[l]).join(', '))}</dd></div>
          <div class="pm-cell"><dt>${esc(T.programs.english)}</dt><dd>${esc(p.eng === '-' ? T.programs.englishNone : p.eng + '+')}</dd></div>
          <div class="pm-cell"><dt>${esc(T.programs.levels)}</dt><dd>${esc(p.levels.map(l => T.levels[l]).join(', '))}</dd></div>
        </dl>
        <div><p class="pm-h">${esc(T.programs.institutions)}</p>${p.inst.length ? `<ul class="pm-inst">${p.inst.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : `<p class="pm-note">${esc(T.programs.institutionsNone)}</p>`}</div>
        <p class="pm-note">${icon('i-info')}<span>${esc(T.programs.budgetNote)}${st ? ' · ' + esc(st) : ''}</span></p>
        ${pmLinks(p)}
      </div>
      <div class="pm-act"><button class="btn btn-gold btn-lg js-consult-prog" data-id="${id}">${esc(T.programs.consult)}${icon('i-arrow')}</button><button class="icon-btn heart js-save" data-id="${id}" aria-pressed="${saved.includes(id)}" aria-label="${esc(T.programs.save)}">${icon('i-heart')}</button></div>`;
    $('#dlgProgram').classList.toggle('modal-wide', !!SCH[id]);
    $('#programSheet').scrollTop = 0;
    openDlg($('#dlgProgram'));
    if (history.replaceState) history.replaceState(null, '', '#p-' + id);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.js-detail'); if (b) { openProgram(b.dataset.id); return; }
    const pc = e.target.closest('.pcard'); if (pc && !e.target.closest('button, a, label, input')) { openProgram(pc.dataset.id); return; }
    const c = e.target.closest('.js-consult-prog'); if (c) { const st = $('.sc-tabs [aria-selected="true"]', $('#programSheet')); closeDlg($('#dlgProgram')); openConsult({ program: c.dataset.id, school: st ? st.dataset.sc : null }); }
  });
  $('#dlgProgram').addEventListener('close', () => { if (!$('#dlgProgram').open && location.hash.startsWith('#p-') && history.replaceState) history.replaceState(null, '', location.pathname + location.search); });

  /* ---------- 전공 드로어 ---------- */
  function openField(fid) {
    const f = T.fields.items[fid];
    const rel = PROGS.filter(p => p.fields.includes(fid));
    $('#fieldSheet').innerHTML = `
      <div class="fd-hero"><img ${imgSet('fields/' + fid + '.webp')} alt=""><button class="icon-btn pm-close js-close" aria-label="${esc(T.ui.close)}">${icon('i-close')}</button><div class="fd-t"><p>${esc(f.en)}</p><h2 id="dlgFieldT">${esc(f.name)}</h2></div></div>
      <div class="fd-body">
        <p class="pm-sum">${esc(f.desc)}</p>
        <div><p class="pm-h">${esc(T.fields.checklist)}</p><ul class="pm-points">${f.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div><p class="pm-h">${esc(T.fields.related)} · ${rel.length}</p><div class="fd-rel">${rel.map(p => `<button class="js-detail" data-id="${p.id}"><b>${esc(ptxt(p.id).title)}</b><span>${esc(T.routes.items[p.route].name)} · ${esc(countryNames(p))}</span>${icon('i-arrow')}</button>`).join('')}</div></div>
        <button class="btn btn-ink btn-block js-field-filter" data-field="${fid}">${esc(T.routes.view.replace(/^.*?$/, T.programs.title))} — ${esc(f.name)}</button>
      </div>`;
    openDlg($('#dlgField'));
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.js-field-open'); if (b) openField(b.dataset.field);
    const ff = e.target.closest('.js-field-filter'); if (ff) { closeDlg($('#dlgField')); filterAndGo({ field: ff.dataset.field }); }
  });

  /* ---------- 진행 방식: 캔버스 이미지 시퀀스 ---------- */
  const seq = $('#process'), canvas = $('#seqCanvas');
  const steps = $$('.seq-step'), seqBar = $('#seqBar');
  const frames = []; let framesLoading = false, lastDrawn = -1;
  const NF = canvas ? +canvas.dataset.frames : 0;
  function loadFrames() {
    if (framesLoading || !canvas) return; framesLoading = true;
    const order = []; for (let s = 16; s >= 1; s = s / 2 | 0) { for (let i = 0; i < NF; i += s) if (!order.includes(i)) order.push(i); if (s === 1) break; }
    order.forEach(i => { const im = new Image(); im.decoding = 'async'; im.src = canvas.dataset.src.replace('{n}', String(i + 1).padStart(3, '0')); im.onload = () => { frames[i] = im; if (lastDrawn === -1 || Math.abs(i - curFrame) < 3) drawFrame(curFrame, true); }; });
  }
  let curFrame = 0;
  function sizeCanvas() { if (!canvas) return; const dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = canvas.clientWidth * dpr; canvas.height = canvas.clientHeight * dpr; lastDrawn = -1; drawFrame(curFrame, true); }
  function drawFrame(i, force) {
    if (!canvas) return;
    let j = i; while (j >= 0 && !frames[j]) j--; if (j < 0) { j = i; while (j < NF && !frames[j]) j++; }
    const im = frames[j]; if (!im || (!force && j === lastDrawn)) return;
    const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    const s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); lastDrawn = j;
  }
  function seqFrame() {
    if (!seq) return;
    const r = seq.getBoundingClientRect();
    if (r.top < innerHeight * 2 && r.bottom > -innerHeight) loadFrames();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    curFrame = Math.round(p * (NF - 1)); drawFrame(curFrame);
    const si = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
    steps.forEach((s, i) => s.classList.toggle('is-on', i === si));
    seqBar.style.transform = `scaleX(${p.toFixed(4)})`;
  }
  if (canvas) { addEventListener('resize', sizeCanvas); sizeCanvas(); }

  /* ---------- 진단 (라벨 매칭 추천) ---------- */
  const DQ = T.diag.q, DSTEPS = ['level', 'fields', 'goals', 'dur', 'region', 'eng', 'budget', 'mbti'];
  const MULTI = { fields: 3, goals: 2, region: 5 };
  let ds, dStep = 0;
  function newState() { return { level: null, fields: [], goals: [], dur: null, region: [], eng: null, budget: null, mbti: { EI: null, SN: null, TF: null, JP: null }, unknown: false, city: null, style: null, team: null }; }
  const dlgDiag = $('#dlgDiag'), dSheet = $('#diagSheet');
  function openDiag(resume) {
    const last = store.get('vics.diag', null);
    if (resume && last) { ds = last.state; renderResult(); }
    else { ds = newState(); dStep = 0; renderStep(); }
    openDlg(dlgDiag);
  }
  $$('.js-diag-open').forEach(b => b.addEventListener('click', e => { e.preventDefault(); openDiag(false); }));
  const resumeBtn = $('.js-diag-resume');
  if (store.get('vics.diag', null)) resumeBtn.hidden = false;
  resumeBtn.addEventListener('click', () => openDiag(true));

  function stepValid(k) {
    if (k === 'fields' || k === 'goals' || k === 'region') return ds[k].length > 0;
    if (k === 'mbti') return true;
    return ds[k] != null;
  }
  function renderStep() {
    const k = DSTEPS[dStep], q = DQ[k], n = DSTEPS.length;
    let body = `<p class="dg-q" id="dlgDiagT">${esc(q.t)}</p>${q.h ? `<p class="dg-h">${esc(q.h)}</p>` : ''}`;
    if (k === 'mbti') {
      const ax = q.axes;
      body += `<div class="dg-axes">${Object.keys(ax).map(a => `<div class="seg" role="group" aria-label="${a}">${ax[a].map((lab, i) => { const v = a[i]; return `<button type="button" data-axis="${a}" data-v="${v}" aria-pressed="${ds.mbti[a] === v}">${esc(lab)}</button>`; }).join('')}</div>`).join('')}</div>
        <button type="button" class="dg-unknown" aria-pressed="${ds.unknown}">${esc(q.unknown)}</button>
        <p class="dg-sub">${esc(q.prefs)}</p>
        <div class="dg-axes">${['city', 'style', 'team'].map(p => `<div class="seg" role="group">${q[p].map((lab, i) => `<button type="button" data-pref="${p}" data-v="${i}" aria-pressed="${ds[p] === i}">${esc(lab)}</button>`).join('')}</div>`).join('')}</div>`;
    } else {
      const multi = MULTI[k];
      body += `<div class="dg-opts">${Object.entries(q.o).map(([v, lab]) => {
        const on = multi ? ds[k].includes(v) : ds[k] === v;
        return `<button type="button" class="dg-opt" data-v="${v}" aria-pressed="${on}">${esc(lab)}<span class="tick">${icon('i-check')}</span></button>`;
      }).join('')}</div>`;
    }
    dSheet.innerHTML = `<div class="dg">
      <div class="dg-top"><span class="dg-step">${fmt(T.diag.step, { i: dStep + 1, n })}</span><span class="dg-prog"><i style="width:${(dStep / n) * 100}%"></i></span><button class="icon-btn js-close" aria-label="${esc(T.ui.close)}">${icon('i-close')}</button></div>
      <div class="dg-body">${body}</div>
      <div class="dg-foot">${dStep ? `<button class="btn-text dg-prev">${esc(T.diag.prev)}</button>` : ''}<span class="spacer"></span>
        ${k === 'mbti' ? `<button class="btn btn-gold dg-next">${esc(T.diag.finish)}${icon('i-arrow')}</button>` : `<button class="btn btn-gold dg-next"${stepValid(k) ? '' : ' disabled'}>${esc(T.diag.next)}${icon('i-arrow')}</button>`}</div></div>`;
    requestAnimationFrame(() => { const w = $('.dg-prog i', dSheet); if (w) w.style.width = ((dStep + .5) / n) * 100 + '%'; });
    const first = $('.dg-opt, .seg button', dSheet); if (first) first.focus({ preventScroll: true });
  }
  dSheet.addEventListener('click', e => {
    const k = DSTEPS[dStep];
    const opt = e.target.closest('.dg-opt');
    if (opt) {
      const v = opt.dataset.v, multi = MULTI[k];
      if (multi) {
        let arr = ds[k];
        if (k === 'region' && v === 'any') arr = arr.includes('any') ? [] : ['any'];
        else if (k === 'fields' && v === 'general') arr = arr.includes('general') ? [] : ['general'];
        else { arr = arr.filter(x => x !== 'any' && x !== 'general'); arr = arr.includes(v) ? arr.filter(x => x !== v) : (arr.length < multi ? [...arr, v] : arr); if (arr.length === multi && !ds[k].includes(v) && ds[k].length === multi) toast(fmt(T.diag.pickMax, { n: multi }), { icon: 'i-info' }); }
        ds[k] = arr; renderStep();
      } else {
        ds[k] = v; renderStep();
        setTimeout(() => { if (DSTEPS[dStep] === k) { dStep++; renderStep(); } }, REDUCE ? 0 : 260);
      }
      return;
    }
    const ax = e.target.closest('[data-axis]');
    if (ax) { const a = ax.dataset.axis; ds.mbti[a] = ds.mbti[a] === ax.dataset.v ? null : ax.dataset.v; ds.unknown = false; renderStep(); return; }
    const pf = e.target.closest('[data-pref]');
    if (pf) { const p = pf.dataset.pref, v = +pf.dataset.v; ds[p] = ds[p] === v ? null : v; renderStep(); return; }
    if (e.target.closest('.dg-unknown')) { ds.unknown = !ds.unknown; if (ds.unknown) ds.mbti = { EI: null, SN: null, TF: null, JP: null }; renderStep(); return; }
    if (e.target.closest('.dg-prev')) { dStep = Math.max(0, dStep - 1); renderStep(); return; }
    if (e.target.closest('.dg-next')) { if (dStep < DSTEPS.length - 1) { dStep++; renderStep(); } else runDiag(); return; }
    if (e.target.closest('.dg-retry')) { ds = newState(); dStep = 0; renderStep(); return; }
    if (e.target.closest('.dg-save')) { saveDiag(); toast(T.ui.savedResult); return; }
    if (e.target.closest('.dg-copy')) { copyText(diagSummary()); return; }
    if (e.target.closest('.dg-consult')) { closeDlg(dlgDiag); openConsult({ diag: true }); return; }
    const pd = e.target.closest('.dg-detail'); if (pd) { openProgram(pd.dataset.id); }
  });

  const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1'];
  const DUR = ['short', 'mid', 'year', 'long'];
  function userTraits(s) {
    const t = new Set();
    Object.values(s.mbti || {}).forEach(v => v && t.add(v));
    if (s.city === 0) t.add('E'); if (s.city === 1) t.add('I');
    if (s.style === 0) t.add('S'); if (s.style === 1) t.add('N');
    if (s.team === 0) t.add('E'); if (s.team === 1) t.add('I');
    return t;
  }
  function scoreProgram(p, s) {
    const R = T.diag.reasons, G = T.diag.gaps; let sc = 0; const why = [], gaps = [];
    const uf = s.fields.filter(f => f !== 'general');
    if (!uf.length) sc += 15;
    else { const hit = p.fields.filter(f => uf.includes(f)); if (hit.length) { sc += 30; why.push(fmt(R.field, { v: hit.map(fieldName).join(', ') })); } else if (p.fields.includes('general')) sc += 6; }
    if (!s.goals.length) sc += 10;
    else { const gh = p.goals.filter(g => s.goals.includes(g)); if (gh.length) { sc += 20; why.push(fmt(R.goal, { v: gh.map(g => T.goals[g]).join(', ') })); } else sc += 4; }
    if (!s.dur) sc += 5; else { const dd = Math.abs(DUR.indexOf(p.dur) - DUR.indexOf(s.dur)); sc += dd === 0 ? 10 : dd === 1 ? 5 : 0; if (dd === 0) why.push(R.dur); }
    const regs = s.region.filter(r => r !== 'any');
    if (!regs.length) sc += 10;
    else { const cs = new Set(regs.flatMap(r => D.regions[r] || [])); const hitR = regs.filter(r => (D.regions[r] || []).some(c => p.countries.includes(c))); if (p.countries.some(c => cs.has(c))) { sc += 10; why.push(fmt(R.region, { v: hitR.map(r => DQ.region.o[r]).join(', ') })); } else sc += 2; }
    if (!s.budget || s.budget === '0') sc += 7;
    else { const diff = p.budget - +s.budget; if (diff <= 0) { sc += 10; why.push(R.budget); } else if (diff === 1) { sc += 4; gaps.push(G.budget); } else gaps.push(G.budget); }
    if (p.eng === '-') sc += 10;
    else if (!s.eng || s.eng === 'unknown') sc += 6;
    else { const diff = CEFR.indexOf(p.eng) - CEFR.indexOf(s.eng); if (diff <= 0) { sc += 10; why.push(R.eng); } else { sc += diff === 1 ? 5 : 1; gaps.push(fmt(G.eng, { from: s.eng, to: p.eng })); } }
    const ut = userTraits(s);
    if (!ut.size) sc += 6;
    else { const m = p.traits.filter(x => ut.has(x)); sc += Math.max(2, Math.round(10 * m.length / 3)); if (m.length >= 2) why.push(fmt(R.trait, { v: m.map(x => T.diag.traitNames[x]).join(' · ') })); }
    if (p.online && ['hs', 'hs3', 'ged', 'uni'].includes(s.level)) why.push(R.online);
    let total = sc;
    if (s.level && !p.levels.includes(s.level)) { total *= 0.35; gaps.unshift(G.level); } else if (s.level) why.splice(1, 0, R.level);
    if (p.status === 'planning') { total -= 4; gaps.push(G.planning); }
    return { id: p.id, score: Math.round(clamp(total, 0, 99)), why, gaps };
  }
  function rank(s) { return PROGS.map(p => scoreProgram(p, s)).sort((a, b) => b.score - a.score); }
  function profileTags(s) {
    const tags = [];
    if (s.level) tags.push(T.levels[s.level]);
    s.fields.forEach(f => tags.push(fieldName(f)));
    s.goals.forEach(g => tags.push(T.goals[g]));
    if (s.dur) tags.push(T.durs[s.dur]);
    s.region.forEach(r => tags.push(DQ.region.o[r].split(' (')[0]));
    if (s.eng && s.eng !== 'unknown') tags.push(s.eng);
    if (s.budget && s.budget !== '0') tags.push(T.budgets[s.budget]);
    const m = s.mbti || {}; const mb = ['EI', 'SN', 'TF', 'JP'].map(a => m[a] || '·').join('');
    const traits = mb.replace(/·/g, '').length ? [mb] : [];
    return { tags, traits: traits.concat([...userTraits(s)].filter(x => !mb.includes(x)).map(x => T.diag.traitNames[x])) };
  }
  function runDiag() {
    dSheet.innerHTML = `<div class="dg"><div class="dg-top"><span class="dg-step">${esc(T.diag.analyzing)}…</span><span class="dg-prog"><i style="width:100%"></i></span><button class="icon-btn js-close" aria-label="${esc(T.ui.close)}">${icon('i-close')}</button></div>
      <div class="dg-body"><div class="dg-load">${[0, 1, 2].map(() => '<div class="skel"><i class="s-l1" style="height:12px;width:30%"></i><i class="s-l2" style="height:18px;width:80%"></i><i class="s-l3" style="height:6px;width:100%"></i><i class="s-l4" style="height:10px;width:60%"></i></div>').join('')}</div></div></div>`;
    setTimeout(() => { saveDiag(); renderResult(); resumeBtn.hidden = false; }, REDUCE ? 0 : 950);
  }
  function saveDiag() { const top = rank(ds).slice(0, 3).map(r => ({ id: r.id, score: r.score })); store.set('vics.diag', { state: ds, top, at: new Date().toISOString() }); }
  function renderResult() {
    const ranked = rank(ds), top = ranked.slice(0, 3), RS = T.diag.result;
    const { tags, traits } = profileTags(ds);
    const engGap = top[0] && top[0].gaps.some(g => g.includes('→'));
    let path = '';
    if (engGap) {
      const lang = ranked.find(r => PBYID[r.id].route === 'language');
      if (lang) path = `<p class="dg-sec">${esc(RS.path)}</p><ul class="dg-why" style="margin-top:10px"><li>${esc(ptxt(lang.id).title)}</li><li>→</li><li>${esc(ptxt(top[0].id).title)}</li></ul>`;
    }
    dSheet.innerHTML = `<div class="dg">
      <div class="dg-top"><span class="dg-step">${esc(RS.title)}</span><span class="dg-prog"><i style="width:100%"></i></span><button class="icon-btn js-close" aria-label="${esc(T.ui.close)}">${icon('i-close')}</button></div>
      <div class="dg-body">
        <p class="dg-q" id="dlgDiagT">${esc(RS.profile)}</p>
        <ul class="dg-res-tags">${tags.map(x => `<li>#${esc(x)}</li>`).join('')}${traits.map(x => `<li class="t">#${esc(x)}</li>`).join('')}</ul>
        <p class="dg-sec">${esc(RS.top)}</p>
        ${top[0] && top[0].score < 55 ? `<p class="dg-h">${esc(RS.none)}</p>` : ''}
        ${top.map((r, i) => {
          const t = ptxt(r.id), p = PBYID[r.id];
          return `<article class="dg-card${i ? '' : ' first'}" style="--d:${i * 0.12}s">
            <div class="dg-card-h"><h4>${esc(t.title)}</h4><div class="dg-score"><b>${r.score}%</b><span>${esc(RS.match)}</span></div></div>
            <div class="dg-meter"><i data-w="${r.score}"></i></div>
            <p class="dg-h" style="margin:0">${esc(T.routes.items[p.route].name)} · ${esc(countryNames(p))} · ${esc(t.duration)}</p>
            <ul class="dg-why">${r.why.slice(0, 5).map(x => `<li>${esc(x)}</li>`).join('')}${r.gaps.slice(0, 2).map(x => `<li class="gap">${esc(x)}</li>`).join('')}</ul>
            <button class="btn-text dg-detail" data-id="${r.id}">${esc(T.programs.details)}${icon('i-arrow')}</button>
          </article>`;
        }).join('')}
        ${path}
        <p class="dg-disc">${esc(RS.disclaimer)}</p>
      </div>
      <div class="dg-foot"><button class="btn-text dg-retry">${esc(RS.retry)}</button><button class="btn-text dg-copy">${icon('i-copy')}${esc(RS.copy)}</button><span class="spacer"></span><button class="btn btn-gold dg-consult">${esc(RS.consult)}${icon('i-arrow')}</button></div>
    </div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => $$('.dg-meter i', dSheet).forEach(i => i.style.width = i.dataset.w + '%')));
  }
  function diagSummary() {
    const last = store.get('vics.diag', null); if (!last) return '';
    const { tags, traits } = profileTags(last.state);
    return `[VCIS ${T.diag.result.title}]\n${T.diag.result.profile}: ${tags.concat(traits).map(x => '#' + x).join(' ')}\n` +
      last.top.map((r, i) => `${i + 1}. ${ptxt(r.id).title} — ${r.score}%`).join('\n');
  }
  function copyText(s) {
    const done = () => toast(T.ui.copied, { icon: 'i-copy' });
    if (navigator.clipboard && isSecureContext) navigator.clipboard.writeText(s).then(done, () => fallback());
    else fallback();
    function fallback() { const ta = document.createElement('textarea'); ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch { } ta.remove(); }
  }

  /* ---------- 상담 드로어 ---------- */
  const cForm = $('#consultForm'), cCtx = $('#cfCtx'), dlgConsult = $('#dlgConsult');
  let cContext = {};
  function openConsult(ctx = {}) {
    cContext = ctx;
    const lines = [];
    if (ctx.program) lines.push('• ' + ptxt(ctx.program).title + (ctx.school ? ' — ' + TS.items[ctx.school].short : ''));
    if (ctx.saved && saved.length) saved.forEach(id => lines.push('• ' + ptxt(id).title));
    const ds0 = store.get('vics.diag', null);
    if (ds0) { lines.push(diagSummary().split('\n').slice(1).join('\n')); const s = ds0.state; if (s.level && !cForm.level.value) cForm.level.value = s.level; const f = (s.fields || [])[0]; if (f && !cForm.field.value) cForm.field.value = f; }
    cCtx.hidden = !lines.length; cCtx.textContent = lines.join('\n'); cCtx.style.whiteSpace = 'pre-line';
    $('#cfAttach').closest('.check').hidden = !lines.length;
    openDlg(dlgConsult);
    setTimeout(() => cForm.name.focus({ preventScroll: true }), 80);
  }
  $$('.js-consult-open').forEach(b => b.addEventListener('click', e => { e.preventDefault(); closeDlg($('#dlgMenu')); openConsult({}); }));
  function fieldErr(input, msg) {
    const row = input.closest('.f-row') || input.closest('.check');
    row.classList.toggle('is-err', !!msg);
    let er = $('.f-err', row);
    if (msg && !er) { er = document.createElement('p'); er.className = 'f-err'; row.appendChild(er); }
    if (er) { er.textContent = msg || ''; if (!msg) er.remove(); }
    input.setAttribute('aria-invalid', !!msg);
  }
  function validate() {
    const C = T.consult; let ok = true, first = null;
    const chk = (el, msg) => { fieldErr(el, msg); if (msg) { ok = false; first = first || el; } };
    chk(cForm.name, cForm.name.value.trim() ? '' : C.required);
    const ph = cForm.phone.value.trim();
    chk(cForm.phone, !ph ? C.required : (/^[+\d][\d\s()-]{6,}$/.test(ph) ? '' : C.invalidPhone));
    const em = cForm.email.value.trim();
    chk(cForm.email, !em || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) ? '' : C.invalidEmail);
    chk(cForm.consent, cForm.consent.checked ? '' : C.needConsent);
    if (first) first.focus();
    return ok;
  }
  ['name', 'phone', 'email'].forEach(n => cForm[n].addEventListener('blur', () => { if (cForm[n].getAttribute('aria-invalid') === 'true') validate(); }));
  cForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!validate()) return;
    const btn = $('button[type=submit]', cForm); const label = btn.textContent;
    btn.disabled = true; btn.textContent = T.consult.sending + '…';
    const fd = new FormData(cForm);
    const payload = {
      name: fd.get('name'), guardian: fd.get('guardian'), phone: fd.get('phone'), email: fd.get('email'), level: fd.get('level'), field: fd.get('field'), message: fd.get('message'),
      lang: D.lang, page: location.href, program: cContext.program || null, school: cContext.school || null, saved: cContext.saved ? saved : [],
      diag: fd.get('attach') ? (store.get('vics.diag', null) || null) : null, consent: true, at: new Date().toISOString()
    };
    const ep = (D.config || {}).inquiryEndpoint;
    try {
      if (ep) {
        const r = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
        if (!r.ok) throw new Error(r.status);
        toast(T.consult.done, { ms: 4200 });
      } else {
        const list = store.get('vics.inquiries', []); list.push(payload); store.set('vics.inquiries', list);
        toast(T.consult.done); setTimeout(() => toast(T.consult.demo, { icon: 'i-info', ms: 5200 }), 500);
      }
      cForm.reset(); closeDlg(dlgConsult);
    } catch { toast(T.consult.fail, { icon: 'i-info', ms: 5000 }); }
    finally { btn.disabled = false; btn.textContent = label; }
  });

  /* ---------- 학교 수준 비교 (랭킹) ---------- */
  const RK = D.rank, TR = T.rank;
  const rkList = $('#rkList'), rkCardEl = $('#rkCard');
  const rkState = { metric: 'qs', sub: RK ? RK.subjects[0] : '', cc: '', sel: RK ? RK.default : null };
  // "=52"→52, "501-550"→525.5, "1401+"→1450 (정렬·막대용 대표값)
  const rkNum = r => { if (!r) return null; const s = String(r).replace(/^=/, ''); const m = s.match(/^(\d+)(?:-(\d+))?/); if (!m) return null; return s.endsWith('+') ? +m[1] + 50 : m[2] ? (+m[1] + +m[2]) / 2 : +m[1]; };
  const rkShow = r => String(r).replace(/^=/, '');   // 공동 순위 표시(=)는 숨김
  const rkVal = (u, metric = rkState.metric, sub = rkState.sub) => metric === 'subject' ? (u.sub || {})[sub] || null : u[metric] || null;
  const rkName = u => (D.lang === 'ko' && u.ko) ? u.ko : u.en;
  const rkCC = cc => T.countries[cc] || ccName(cc);
  const rkLabel = (metric = rkState.metric, sub = rkState.sub) => metric === 'subject' ? `QS ${TR.subjects[sub]}` : TR.metrics[metric];
  const rkPct = n => Math.max(3, Math.min(100, 100 * (1 - Math.log(n) / Math.log(1700)))).toFixed(1);
  function rkRows() {
    return [...RK.korea.map(u => ({ u, kr: true })), ...RK.overseas.filter(u => !rkState.cc || u.cc === rkState.cc).map(u => ({ u, kr: false }))]
      .map(x => ({ ...x, r: rkVal(x.u), n: rkNum(rkVal(x.u)) })).filter(x => x.n != null).sort((a, b) => a.n - b.n || (a.kr ? -1 : 1));
  }
  function rkRender(keepScroll) {
    if (!RK || !rkList) return;
    const rows = rkRows();
    $('#rkListH').textContent = rkState.metric === 'subject' ? `${RK.editions.qsSubject} · ${TR.subjects[rkState.sub]}` : RK.editions[rkState.metric];
    rkList.innerHTML = rows.map(x => x.kr
      ? `<li class="rk-row is-kr" data-id="${x.u.id}"><span class="rk-in"><span class="rk-n">${esc(rkShow(x.r))}</span><span class="rk-name">${esc(rkName(x.u))}</span><span class="rk-bar"><i style="--p:${rkPct(x.n)}%"></i></span></span></li>`
      : `<li class="rk-row is-os" data-id="${x.u.id}"><button type="button" class="rk-in"><span class="rk-n">${esc(rkShow(x.r))}</span><span class="rk-name">${esc(rkName(x.u))}<small>${esc(rkCC(x.u.cc))}</small></span><span class="rk-bar"><i style="--p:${rkPct(x.n)}%"></i></span></button></li>`).join('');
    const os = rows.filter(x => !x.kr);
    if (!rkState.sel || !os.some(x => x.u.id === rkState.sel)) rkState.sel = os.length ? os[0].u.id : rkState.sel;
    rkSelect(rkState.sel, !keepScroll);
  }
  // 순위 차이가 가장 작은 국내 대학 3곳 (그 기준에 순위가 있는 학교가 2곳뿐이면 2곳). 차이가 같으면 종합 순위가 더 가까운 쪽
  function lvNear(u, metric, sub) {
    const n = rkNum(rkVal(u, metric, sub)); if (n == null) return null;
    const qs = rkNum(u.qs), qd = k => { const q = rkNum(k.qs); return qs == null && q == null ? 0 : qs == null || q == null ? 1e9 : Math.abs(q - qs); };
    const kr = RK.korea.map(k => ({ k, r: rkVal(k, metric, sub), n: rkNum(rkVal(k, metric, sub)) })).filter(x => x.n != null)
      .map(x => ({ ...x, d: Math.abs(x.n - n), q: qd(x.k) })).sort((a, b) => a.d - b.d || a.q - b.q).slice(0, 3);
    if (!kr.length) return null;
    const far = Math.max(kr[0].n / n, n / kr[0].n) >= 2;   // 가장 가까운 학교도 순위가 2배 넘게 벌어지면 '비슷한'이라고 하지 않는다
    return { n, far, near: kr.map(x => x.k), list: kr.sort((a, b) => a.n - b.n) };
  }
  function lvHtml(u, metric, sub) {
    const nb = lvNear(u, metric, sub), L = TR.lv; if (!nb) return '';
    const key = vsKey(u, nb.near, Object.keys(u.sub || {}));
    const rel = x => x.n < nb.n ? ['up', L.higher] : x.n > nb.n ? ['down', L.lower] : ['same', TR.same];
    return `<div class="lv-cmp"><p class="rk-cmp-h">${esc(nb.far ? L.nearest : L.similar)} · ${esc(rkLabel(metric, sub))}</p>${nb.far ? `<p class="lv-far">${esc(L.far)}</p>` : ''}
      <ul class="lv-row">${nb.list.map((x, i) => { const [c, t] = rel(x); return `<li style="--i:${i}" data-vs="${key}" data-k="${x.k.id}"><span class="sc-logo">${scMark(x.k)}</span><b>${esc(rkName(x.k))}</b><em>${scShow(x.r)}</em><small class="${c}">${esc(t)}</small></li>`; }).join('')}</ul>
      ${vsOpenBtn(key)}
      <p class="lv-note">${esc(L.note)}</p></div>`;
  }
  // 과정 창 안: 이 과정의 해외 대학 이름을 누르면 바로 아래에 비교가 나온다
  const F2S = { medicine: 'medicine', dentistry: 'dentistry', pharmacy: 'pharmacy', nursing: 'nursing', music: 'performingArts', art: 'artDesign', hospitality: 'hospitality' };
  function lvMetric(u, p) {
    for (const f of p.fields) { if (f === 'general' && u.qs) return ['qs', '']; if (F2S[f] && (u.sub || {})[F2S[f]]) return ['subject', F2S[f]]; }
    return u.qs ? ['qs', ''] : u.the ? ['the', ''] : ['subject', Object.keys(u.sub || {})[0]];
  }
  function lvPanel(u, p) {
    const [m, s] = lvMetric(u, p), r = rkVal(u, m, s);
    return `<div class="lv-me"><p class="rk-card-cc">${esc(rkCC(u.cc))}${u.city ? ' · ' + esc(u.city) : ''}</p><p class="lv-t"><b>${esc(rkName(u))}</b><em>${scShow(r)}</em></p></div>${lvHtml(u, m, s)}`;
  }
  function lvBlock(p) {
    const us = RK ? RK.overseas.filter(u => (u.programs || []).includes(p.id)) : []; if (!us.length) return '';
    return `<section class="lv" data-pid="${p.id}"><p class="pm-h">${esc(TS.compare)}</p><p class="lv-lead">${esc(TR.lv.pickU)}</p>
      <div class="lv-tabs" role="group" aria-label="${esc(TR.overseas)}">${us.map((u, i) => `<button type="button" data-lv="${u.id}" aria-pressed="${!i}">${esc(rkName(u))}</button>`).join('')}</div>
      <div class="lv-panel" aria-live="polite">${lvPanel(us[0], p)}</div></section>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-lv]'); if (!b) return;
    const box = b.closest('.lv'), u = RK.overseas.find(x => x.id === b.dataset.lv);
    $$('[data-lv]', box).forEach(x => x.setAttribute('aria-pressed', x === b));
    $('.lv-panel', box).innerHTML = lvPanel(u, PBYID[box.dataset.pid]);
    const go = $('[data-go-rank]', box.parentElement); if (go) go.dataset.goRank = u.id;
  });
  /* ---------- 학교 나란히 비교 (값: src/compare.json, 문구: i18n 의 vs) ---------- */
  const TV = T.vs, CP = D.compare || { univ: {}, inst: {} };
  const LOC = document.documentElement.lang || 'ko';
  const vsInt = n => new Intl.NumberFormat(LOC, { numberingSystem: 'latn' }).format(n);
  const vsMonth = m => new Intl.DateTimeFormat(LOC, { month: 'short', numberingSystem: 'latn' }).format(new Date(2026, m - 1, 1));
  const vsDots = a => a.map(esc).join('\u00a0· ');   // 줄이 가운뎃점으로 시작하지 않게
  const vsMax = () => NARROW() ? 3 : 4;
  const vsRange = s => `<bdi dir="ltr">${esc(String(s).replace('-', '–'))}</bdi>`;
  // cols: [{ name, sub, mark, me }], rows: [{ k, v: [칸마다 HTML 또는 ''], wide, rank }]. 모든 칸이 빈 줄은 뺀다
  function vsTable(cols, rows) {
    return `<div class="vs" role="table" aria-label="${esc(TV.title)}" style="--n:${cols.length}">
      <div class="vs-row vs-head" role="row"><span class="vs-k" role="columnheader"><span class="sr-only">${esc(TV.title)}</span></span>${cols.map(c => `<div class="vs-c${c.me ? ' is-me' : ''}" role="columnheader">${c.mark ? `<span class="sc-logo">${c.mark}</span>` : ''}<b>${esc(c.name)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</div>`).join('')}</div>
      ${rows.filter(r => r.v.some(Boolean)).map(r => `<div class="vs-row${r.wide ? ' is-wide' : ''}${r.rank ? ' is-rank' : ''}" role="row"><span class="vs-k" role="rowheader">${esc(r.k)}</span>${r.v.map((v, i) => `<div class="vs-c${cols[i].me ? ' is-me' : ''}" role="cell" data-n="${esc(cols[i].name)}">${v || `<span class="vs-no">${esc(r.rank ? TR.none : TV.none)}</span>`}</div>`).join('')}</div>`).join('')}</div>`;
  }
  // 대학끼리: 순위 · 위치 · 설립 · 규모. us 는 순위표의 학교, subs 는 함께 볼 전공 순위
  function vsUni(us, subs, me, extra = []) {
    const f = u => CP.univ[u.id] || {}, L = TV.rows, num = (v, t) => v == null ? '' : esc(fmt(t, { n: vsInt(v) }));
    const cols = us.map(u => ({ name: rkName(u), sub: u.kr ? '' : [rkCC(u.cc), u.city].filter(Boolean).join(' · '), mark: u.kr ? scMark(u) : me ? `<b class="vs-abbr">${icon('i-globe')}</b>` : '', me: u === me }));
    const rank = (k, get) => ({ k, rank: true, v: us.map(u => get(u) ? scShow(get(u)) : '') });
    return vsTable(cols, [
      rank(TR.metrics.qs, u => u.qs), rank(TR.metrics.the, u => u.the), ...subs.map(s => rank('QS ' + TR.subjects[s], u => (u.sub || {})[s])),
      ...extra,
      { k: L.est, v: us.map(u => f(u).est ? esc(fmt(TV.year, { n: f(u).est })) : '') },
      { k: L.own, v: us.map(u => f(u).own ? esc(TV[f(u).own]) : '') },
      { k: L.stu, v: us.map(u => (f(u).stuAbout ? '≈' : '') + num(f(u).stu, TV.people)) },
      { k: L.ratio, v: us.map(u => num(f(u).ratio, TV.people)) },
      { k: L.intl, v: us.map(u => f(u).intl == null ? '' : `<bdi dir="ltr">${f(u).about ? '≈' : ''}${f(u).intl}%</bdi>`) }
    ]) + `<p class="vs-src">${us.some(u => f(u).own === 'fnd') ? esc(TV.fndNote) + ' ' : ''}${esc(fmt(TV.src, { d: CP.checked }))}</p>`;
  }
  // 계약 학교끼리: 어학원 · 캠프 · 학교 · 대학
  const vsKind = p => ({ language: 'language', camp: 'camp', boarding: 'boarding' }[p.route] || 'college');
  const vsAge = a => { const m = /^(\d+)(\+|-(\d+))$/.exec(a || ''); return !m ? '' : esc(m[3] ? fmt(TV.ageTo, { a: m[1], b: m[3] }) : fmt(TV.ageFrom, { a: m[1] })); };
  function vsInst(names, kind, pid) {
    const xs = names.map(n => { const c = CP.inst[n][kind]; return { n, ...c, ...(c.for || {})[pid] }; }), L = TV.rows;   // for: 그 과정에서만 다른 값(예: 몰타 과정의 Cavendish)
    const row = (k, get, o) => ({ k, v: xs.map(x => get(x) || ''), ...o });
    const cols = xs.map(x => ({ name: x.n, sub: (x.cities.length > 5 ? [...x.cities.slice(0, 4), '+' + (x.cities.length - 4)] : x.cities).join('\u00a0· ') }));
    return vsTable(cols, [
      row(L.lang, x => x.teach && names.length > 1 && new Set(xs.map(y => y.teach)).size > 1 ? esc(T.teachLangs[x.teach]) : ''),
      row(L.subj, x => esc(TV.items[x.id + '.' + kind] || ''), { wide: true }),
      row(L.age, x => vsAge(x.age)),
      row(L.eng, x => x.eng ? `<bdi dir="ltr">${esc(x.eng)}</bdi>` : ''),
      row(kind === 'camp' ? L.hrsEn : L.hrs, x => !x.hrs ? '' : x.hrsUnit === 60 || (kind === 'camp' && !x.hrsUnit) ? fmt(esc(TV.hours), { n: vsRange(x.hrs) }) : fmt(esc(TV.lessons), { n: vsRange(x.hrs) }) + (x.hrsUnit ? `<small>${esc(fmt(TV.min, { n: x.hrsUnit }))}</small>` : '')),
      row(L.cls, x => x.clsMax || x.clsAvg ? `${x.clsMax ? esc(fmt(TV.clsMax, { n: x.clsMax })) : ''}${x.clsAvg ? `<small>${esc(fmt(TV.clsAvg, { n: x.clsAvg }))}</small>` : ''}` : ''),
      row(kind === 'camp' ? L.when : L.start, x => !x.start ? '' : x.start === 'mon' ? esc(TV.mon) : vsDots(x.start.split(',').map(vsMonth))),
      row(L.stay, x => x.stay ? vsDots(x.stay.map(s => TV.stay[s])) : '', { wide: true }),
      row(kind === 'college' ? L.degree : L.cert, x => vsDots(x.cert || []), { wide: true }),
      row(L.exam, x => vsDots(x.exam || []), { wide: true }),
      row(L.est, x => x.est ? esc(fmt(TV.year, { n: x.est })) : '')
    ]) + `<p class="vs-src">${esc(fmt(TV.srcInst, { d: CP.checked }))}${kind === 'language' ? ' ' + esc(TV.beg) : ''}</p>`;
  }
  // 과정 창 안의 비교표. 학교가 많으면 이름을 눌러 바꿔 본다
  function vsSet(p, set) {
    if (set === 'inst') return p.inst.filter(n => (CP.inst[n] || {})[vsKind(p)]).map(n => ({ id: n, name: n }));
    if (p.route === 'language') return [];   // 어학 과정의 표에는 가르치는 어학원만 넣는다
    const S = SCH[p.id];
    return (S ? S.items.map(s => ({ ...s, ...(RKBY[s.id] || {}), kr: false })) : RK ? RK.overseas.filter(u => (u.programs || []).includes(p.id)) : []).map(u => ({ id: u.id, name: S ? TS.items[u.id].short : rkName(u), u }));
  }
  function vsBody(p, set, sel) {
    const all = vsSet(p, set), xs = sel.map(id => all.find(x => x.id === id));
    if (set === 'inst') return vsInst(xs.map(x => x.id), vsKind(p), p.id);
    const us = xs.map(x => x.u), S = SCH[p.id];
    const subs = [...new Set(p.fields.map(f => F2S[f]).filter(s => s && us.some(u => (u.sub || {})[s])))];
    return vsUni(us, subs, null, S ? [{ k: TS.seatsNon, v: us.map(u => esc(scSeats(u.seats.non))) }, { k: TS.krList, v: us.map(u => esc(u.krList ? TS.krListYes : TS.krListNo)) }] : []);
  }
  function vsBlock(p) {
    return ['univ', 'inst'].map(set => {
      const all = vsSet(p, set); if (all.length < 2) return '';
      const sel = all.slice(0, vsMax()).map(x => x.id);
      return `<section class="vsb" data-pid="${p.id}" data-set="${set}"><p class="pm-h">${esc(TV.title)}</p><p class="lv-lead">${esc(set === 'inst' ? TV.leadInst : TV.lead)}${all.length > sel.length ? ' ' + esc(fmt(TV.pick, { n: vsMax() })) : ''}</p>
        ${all.length > sel.length ? `<div class="lv-tabs" role="group" aria-label="${esc(TV.title)}">${all.map(x => `<button type="button" data-vs-pick="${esc(x.id)}" aria-pressed="${sel.includes(x.id)}">${esc(x.name)}</button>`).join('')}</div>` : ''}
        <div class="vs-out">${vsBody(p, set, sel)}</div></section>`;
    }).join('');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-vs-pick]'); if (!b) return;
    const box = b.closest('.vsb'), p = PBYID[box.dataset.pid], id = b.dataset.vsPick, btns = $$('[data-vs-pick]', box);
    let sel = box.vsSel || btns.filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.dataset.vsPick);
    if (sel.includes(id)) { if (sel.length <= 2) { toast(TV.min2, { icon: 'i-info' }); return; } sel = sel.filter(x => x !== id); }
    else sel = [...sel, id].slice(-vsMax());   // 자리가 차면 먼저 고른 학교가 빠진다
    box.vsSel = sel;
    btns.forEach(x => x.setAttribute('aria-pressed', sel.includes(x.dataset.vsPick)));
    const order = btns.map(x => x.dataset.vsPick).filter(x => sel.includes(x));
    $('.vs-out', box).innerHTML = vsBody(p, box.dataset.set, order);
  });
  // 엠블럼(또는 "나란히 비교하기")을 누르면 해외 대학과 국내 대학을 한 창에 놓는다. data-vs="해외 id|국내 id,…|전공 순위,…"
  const vsKey = (u, ks, subs) => esc(`${u.id}|${ks.map(k => k.id).join(',')}|${subs.join(',')}`);
  const vsOpenBtn = key => `<button type="button" class="vs-open" data-vs="${key}">${esc(TV.open)}${icon('i-arrow')}</button>`;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-vs]'); if (!b) return;
    const [uid, ks, ss] = b.dataset.vs.split('|'), on = b.dataset.k || '', S = Object.values(SCH).flatMap(x => x.items).find(x => x.id === uid);
    const u = { ...(S || {}), ...(RKBY[uid] || {}), kr: false }; if (!u.id) return;
    const kr = ks.split(',').map(k => RKBY[k]).filter(Boolean).sort((a, z) => (z.id === on) - (a.id === on)).slice(0, vsMax() - 1);   // 휴대폰은 3칸(해외 1 · 국내 2). 누른 학교가 맨 앞이라 빠지지 않는다
    $('#vsSheet').innerHTML = `<header class="sheet-h"><h2 id="dlgVsT">${esc(TV.title)}</h2><button class="icon-btn js-close" aria-label="${esc(T.ui.close)}">${icon('i-close')}</button></header><div class="vs-in">${vsUni([u, ...kr], ss ? ss.split(',') : [], u)}<p class="vs-src">${esc(TR.lv.note)}</p></div>`;
    openDlg($('#dlgVs'));
  });

  // 휴대폰에서는 옆 카드 대신 아래에서 올라오는 창으로 보여 준다
  const rkPhone = matchMedia('(max-width: 820px)');
  function rkSheet() {
    if (!rkPhone.matches) return;
    $('#levelSheet').innerHTML = `<div class="pm-x"><button class="icon-btn pm-close js-close" aria-label="${esc(T.ui.close)}">${icon('i-close')}</button></div><div class="rk-card">${rkCardEl.innerHTML}</div>`;
    const h = $('#levelSheet h3'); if (h) h.id = 'dlgLevelT';
    openDlg($('#dlgLevel'));
  }
  function rkSelect(id, scroll) {
    const u = RK.overseas.find(x => x.id === id) || (RK.unranked || []).find(x => x.id === id);
    $$('.rk-row', rkList).forEach(li => li.classList.remove('is-sel', 'is-near'));
    if (!u) { rkCardEl.innerHTML = `<p class="rk-pick">${esc(TR.pick)}</p>`; return; }
    rkState.sel = id;
    const li = $(`.rk-row[data-id="${id}"]`, rkList);
    if (li) { li.classList.add('is-sel'); if (scroll) rkList.scrollTo({ top: li.offsetTop - rkList.clientHeight / 2 + li.offsetHeight / 2, behavior: REDUCE ? 'auto' : 'smooth' }); }
    const cell = (label, v, cur) => `<div${cur ? ' class="is-cur"' : ''}><dt>${esc(label)}</dt><dd${v ? '' : ' class="none"'}>${v ? '#' + esc(rkShow(v)) : esc(TR.none)}</dd></div>`;
    const subs = Object.keys(u.sub || {});
    const isUn = (RK.unranked || []).some(x => x.id === id);
    let html = `<p class="rk-card-cc">${esc(rkCC(u.cc))}${u.city ? ' · ' + esc(u.city) : ''}</p><h3>${esc(u.en)}${u.ko && D.lang === 'ko' ? `<small>${esc(u.ko)}</small>` : ''}</h3>`;
    if (u.ref) html += `<p class="rk-tagline">${esc(TR.refNote)}</p>`;
    else if (u.partner) html += `<p class="rk-tagline is-met">${esc(TR.metNote)}</p>`;   // VCIS 계약 기관
    if (!isUn) {
      html += `<dl class="rk-nums">${cell(TR.metrics.qs, u.qs, rkState.metric === 'qs')}${cell(TR.metrics.the, u.the, rkState.metric === 'the')}${subs.map(s => cell('QS ' + TR.subjects[s], u.sub[s], rkState.metric === 'subject' && rkState.sub === s)).join('')}</dl>`;
    } else html += `<p class="rk-sum">${esc(TR.notListed)}</p>`;
    const nb = isUn ? null : lvNear(u);
    if (nb) {
      html += lvHtml(u);
      nb.list.forEach(x => { const k = $(`.rk-row[data-id="${x.k.id}"]`, rkList); if (k) k.classList.add('is-near'); });
    } else if (!isUn) {
      html += `<p class="rk-sum">${esc(fmt(TR.noRank, { metric: rkLabel() }))}</p>`;
    }
    if (u.other && u.other.length) html += `<ul class="rk-other">${u.other.map(o => `<li>${esc(TR.other[o.k] || o.k)}: <b>${esc(o.v === '@listed' ? TR.other.listed : o.v)}</b>${o.sr ? ` <span>(${esc(TR.other.sr)})</span>` : ''}${o.src ? ` <a href="${esc(o.src)}" target="_blank" rel="noopener">${esc(TR.sourceShort)}</a>` : ''}</li>`).join('')}</ul>`;
    const progs = (u.programs || []).filter(pid => PBYID[pid]);
    if (progs.length) html += `<p class="rk-cmp-h">${esc(TR.related)}</p><div class="rk-progs">${progs.map(pid => `<button type="button" class="js-detail" data-id="${pid}">${esc(ptxt(pid).title)}</button>`).join('')}</div>`;
    rkCardEl.innerHTML = html;
  }
  if (RK && rkList) {
    $$('[data-rk-metric]').forEach(b => b.addEventListener('click', () => {
      rkState.metric = b.dataset.rkMetric;
      $$('[data-rk-metric]').forEach(x => x.setAttribute('aria-pressed', x === b));
      $('.rk-sub').hidden = rkState.metric !== 'subject';
      rkRender();
    }));
    $('#rkSubject').addEventListener('change', e => { rkState.sub = e.target.value; rkRender(); });
    $$('[data-rk-cc]').forEach(b => b.addEventListener('click', () => {
      rkState.cc = b.dataset.rkCc;
      $$('[data-rk-cc]').forEach(x => x.setAttribute('aria-pressed', x === b));
      rkRender();
    }));
    rkList.addEventListener('click', e => { const li = e.target.closest('.rk-row.is-os'); if (li) { rkSelect(li.dataset.id, false); rkSheet(); } });
    document.addEventListener('click', e => { const b = e.target.closest('[data-rk-open]'); if (b) { rkSelect(b.dataset.rkOpen, true); if (rkPhone.matches) rkSheet(); else rkCardEl.scrollIntoView({ block: 'nearest', behavior: REDUCE ? 'auto' : 'smooth' }); } });
    rkRender(true);
  }
  // 프로그램 모달 → 랭킹·진로로 이동
  // 부드러운 스크롤이 레이아웃 변화(지연 로드 이미지 등)로 취소되면 그 자리로 바로 이동
  function goTo(el) {
    if (!el) return;
    el.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' });
    if (!REDUCE) setTimeout(() => { const top = el.getBoundingClientRect().top; if (top < 0 || top > innerHeight * 0.4) el.scrollIntoView({ behavior: 'instant' }); }, 1100);
  }
  function goRank(id) {
    const u = RK && RK.overseas.find(x => x.id === id); if (!u) return;
    if (!rkVal(u)) {   // 지금 기준에 순위가 없으면 이 학교가 가진 기준으로 바꾼다 (종합 → 전공별)
      const sub = Object.keys(u.sub || {})[0];
      const metric = u.qs ? 'qs' : u.the ? 'the' : sub ? 'subject' : rkState.metric;
      rkState.metric = metric; if (metric === 'subject') { rkState.sub = sub; $('#rkSubject').value = sub; }
      $('.rk-sub').hidden = metric !== 'subject';
      $$('[data-rk-metric]').forEach(x => x.setAttribute('aria-pressed', x.dataset.rkMetric === metric));
    }
    rkState.cc = ''; $$('[data-rk-cc]').forEach(x => x.setAttribute('aria-pressed', !x.dataset.rkCc));
    rkState.sel = id; rkRender(true);
    // 화면 위쪽 내용이 바뀐 직후 부드러운 스크롤을 걸면 스크롤 앵커링 보정에 취소된다 → 레이아웃이 자리 잡은 뒤 이동
    void document.body.offsetHeight;
    setTimeout(() => {
      const li = $(`.rk-row[data-id="${id}"]`, rkList); if (li) rkList.scrollTop = li.offsetTop - rkList.clientHeight / 2;
      goTo($('#rankings'));
    }, 80);
  }
  function goCareer(field) {
    const tab = $(`#crtab-${field}`) || $('#crtab-general'); if (!tab) return;
    tab.click();
    setTimeout(() => goTo($('#careers')), 60);
  }
  document.addEventListener('click', e => {
    const r = e.target.closest('[data-go-rank]'), c = e.target.closest('[data-go-career]');
    if (!r && !c) return;
    const ds = $$('dialog[open]'); ds.forEach(closeDlg);   // 비교 창 위에 과정 창이 겹쳐 있을 수 있어 모두 닫고 이동한다
    setTimeout(() => r ? goRank(r.dataset.goRank) : goCareer(c.dataset.goCareer), ds.length ? 380 : 0);
  });

  /* ---------- 제휴 문의 드로어 (에이전트 · 교육기관 · 단체) ---------- */
  const pForm = $('#partnerForm'), dlgPartner = $('#dlgPartner');
  function openPartner(type) {
    if (type) { const r = $(`input[name=ptype][value="${type}"]`, pForm); if (r) r.checked = true; }
    closeDlg($('#dlgMenu'));
    openDlg(dlgPartner);
    setTimeout(() => pForm.org.focus({ preventScroll: true }), 80);
  }
  $$('.js-partner-open').forEach(b => b.addEventListener('click', e => { e.preventDefault(); openPartner(b.dataset.ptype); }));
  function pValidate() {
    const C = T.consult; let ok = true, first = null;
    const chk = (el, msg) => { fieldErr(el, msg); if (msg) { ok = false; first = first || el; } };
    ['org', 'name', 'country'].forEach(n => chk(pForm[n], pForm[n].value.trim() ? '' : C.required));
    const em = pForm.email.value.trim();
    chk(pForm.email, !em ? C.required : (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) ? '' : C.invalidEmail));
    chk(pForm.consent, pForm.consent.checked ? '' : C.needConsent);
    if (first) first.focus();
    return ok;
  }
  ['org', 'name', 'country', 'email'].forEach(n => pForm[n].addEventListener('blur', () => { if (pForm[n].getAttribute('aria-invalid') === 'true') pValidate(); }));
  pForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!pValidate()) return;
    const btn = $('button[type=submit]', pForm); const label = btn.textContent;
    btn.disabled = true; btn.textContent = T.consult.sending + '…';
    const fd = new FormData(pForm);
    const payload = {
      kind: 'partner', type: fd.get('ptype'), org: fd.get('org'), name: fd.get('name'), country: fd.get('country'), email: fd.get('email'), phone: fd.get('phone'),
      web: fd.get('web'), fields: fd.getAll('fields'), volume: fd.get('volume'), message: fd.get('message'), lang: D.lang, page: location.href, consent: true, at: new Date().toISOString()
    };
    const ep = (D.config || {}).inquiryEndpoint;
    try {
      if (ep) {
        const r = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
        if (!r.ok) throw new Error(r.status);
        toast(T.partner.done, { ms: 4600 });
      } else {
        const list = store.get('vics.partners', []); list.push(payload); store.set('vics.partners', list);
        toast(T.partner.done, { ms: 4600 }); setTimeout(() => toast(T.consult.demo, { icon: 'i-info', ms: 5200 }), 500);
      }
      pForm.reset(); closeDlg(dlgPartner);
    } catch { toast(T.consult.fail, { icon: 'i-info', ms: 5000 }); }
    finally { btn.disabled = false; btn.textContent = label; }
  });

  /* ---------- 검색 팔레트 (Ctrl/⌘ K, /) ---------- */
  const dlgSearch = $('#dlgSearch'), palQ = $('#palQ'), palRes = $('#palRes');
  const IDX = [
    ...PROGS.map(p => ({ type: 'programs', id: p.id, title: ptxt(p.id).title, sub: T.routes.items[p.route].name + ' · ' + countryNames(p), hay: qIndex[p.id] })),
    ...D.fields.map(f => { const x = T.fields.items[f.id]; return { type: 'fields', id: f.id, title: x.name, sub: x.en, hay: (x.name + ' ' + x.en + ' ' + x.desc).toLowerCase() }; }),
    ...T.faq.items.map((q, i) => ({ type: 'faq', id: i + 1, title: q.q, sub: q.a.slice(0, 70) + '…', hay: (q.q + ' ' + q.a).toLowerCase() }))
  ];
  let palSel = 0, palItems = [];
  const hl = (s, q) => { if (!q) return esc(s); const i = s.toLowerCase().indexOf(q.toLowerCase()); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)); };
  function palRender() {
    const q = palQ.value.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    palItems = (words.length ? IDX.filter(x => words.every(w => x.hay.includes(w) || x.title.toLowerCase().includes(w))) : IDX.filter(x => x.type !== 'faq').slice(0, 8)).slice(0, 14);
    palSel = 0;
    if (!palItems.length) { palRes.innerHTML = `<p class="pal-empty">${esc(T.search.empty)}</p>`; return; }
    let html = '', g = '';
    palItems.forEach((x, i) => {
      if (x.type !== g) { g = x.type; html += `<p class="pal-g">${esc(T.search[g])}</p>`; }
      html += `<button class="pal-item" role="option" data-i="${i}" aria-selected="${i === 0}"><b>${hl(x.title, words[0] || '')}</b><span>${esc(x.sub)}</span>${icon('i-arrow')}</button>`;
    });
    palRes.innerHTML = html; palRes.scrollTop = 0;
  }
  function palGo(i) {
    const x = palItems[i]; if (!x) return;
    // 비교 창은 여기서 닫는다. 질문은 뒤쪽 본문에 있으니 열린 창을 모두 닫고 간다
    const all = x.type === 'faq' ? $$('dialog[open]') : [dlgSearch, $('#dlgVs')], many = x.type === 'faq' && all.length > 1;
    all.forEach(closeDlg);
    setTimeout(() => {
      if (x.type === 'programs') openProgram(x.id);
      else if (x.type === 'fields') openField(x.id);
      else { const d = $('#faq-' + x.id); if (d) { d.open = true; d.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'center' }); } }
    }, many ? 400 : 200);
  }
  function openSearch() { palQ.value = ''; palRender(); openDlg(dlgSearch); palRes.scrollTop = 0; setTimeout(() => palQ.focus(), 30); }
  $$('.js-search-open').forEach(b => b.addEventListener('click', openSearch));
  palQ.addEventListener('input', palRender);
  palQ.addEventListener('keydown', e => {
    const btns = $$('.pal-item', palRes);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length; btns.forEach((b, i) => b.setAttribute('aria-selected', i === palSel)); btns[palSel] && btns[palSel].scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); palGo(palSel); }
  });
  palRes.addEventListener('click', e => { const b = e.target.closest('.pal-item'); if (b) palGo(+b.dataset.i); });
  document.addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
    else if (e.key === '/' && !typing && !$$('dialog[open]').length) { e.preventDefault(); openSearch(); }
  });

  /* ---------- 기타 ---------- */
  $$('.js-soon').forEach(a => a.addEventListener('click', e => { e.preventDefault(); toast(T.ui.soon || '…', { icon: 'i-info' }); }));

  // 첫 방문 언어 제안 (자동 이동하지 않음 — 기본은 한국어)
  if (D.lang === 'ko' && !store.get('vics.lang', null) && !store.get('vics.langAsked', null)) {
    const pref = (navigator.languages || [navigator.language || ''])[0] || '';
    const base = pref.toLowerCase().split('-')[0];
    const match = D.langs.find(l => l.code === base && l.code !== 'ko');
    if (match) {
      store.set('vics.langAsked', 1);
      setTimeout(() => toast(`<a href="${match.rel}" hreflang="${match.hreflang}" lang="${match.hreflang}" style="text-decoration:underline;text-underline-offset:3px">${esc(match.name)} →</a>`, { html: true, icon: 'i-globe', ms: 9000 }), 2500);
    }
  }

  // 해시로 들어온 프로그램 열기 (#p-<id>)
  if (location.hash.startsWith('#p-')) { const id = location.hash.slice(3); if (PBYID[id]) setTimeout(() => openProgram(id), 400); }

  onScroll();
})();
