
(function () {
  const app = document.querySelector('.app');
  const mq = window.matchMedia('(max-width: 720px), (max-height: 500px) and (pointer: coarse), (pointer: coarse) and (hover: none) and (max-width: 1400px)');
  const main = document.getElementById('main');
  const pillText = document.getElementById('mPillText');
  const filterInput = document.getElementById('filter');
  const channelInput = document.getElementById('channel');
  const usernameInput = document.getElementById('username');
  const dayInput = document.getElementById('day');
  const monthSelect = document.getElementById('month');
  const yearInput = document.getElementById('year');
  const viewSeg = document.getElementById('viewSeg');
  const loadBtn = document.getElementById('loadBtn');
  const channelError = document.getElementById('channelError');
  const header = document.querySelector('header');
  const scrim = document.getElementById('mScrim');
  const grab = document.getElementById('mGrab');
  const mBar = document.getElementById('mBar');
  const fRow = document.getElementById('mFrow');
  const fBtn = document.getElementById('mFbtn');
  const fBox = document.getElementById('mFbox');
  const fField = document.querySelector('.f-filter');
  const filterWrap = filterInput.parentElement;
  const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let pendingLoad = 0;
  let lastPill = null;

  const pill = document.getElementById('mPill');
  function clearDrag() {
    header.style.transition = '';
    header.style.transform = '';
    scrim.style.transition = '';
    scrim.style.opacity = '';
  }
  let expandTimer = 0;
  let collapseTimer = 0;
  let sheetWanted = false;
  let searched = false;
  function applyExpanded() {
    mBar.classList.toggle('ex', searched || sheetWanted);
  }
  function openSheet() {
    clearTimeout(collapseTimer);
    clearDrag();
    pill.setAttribute('aria-expanded', 'true');
    if (expandTimer || app.classList.contains('m-open')) return;
    sheetWanted = true;
    if (mBar.classList.contains('ex')) {
      app.classList.add('m-open');
      return;
    }
    applyExpanded();
    expandTimer = setTimeout(() => {
      expandTimer = 0;
      app.classList.add('m-open');
    }, 240);
  }
  function closeSheet() {
    clearTimeout(expandTimer);
    expandTimer = 0;
    clearDrag();
    app.classList.remove('m-open');
    pill.setAttribute('aria-expanded', 'false');
    clearTimeout(collapseTimer);
    collapseTimer = setTimeout(() => {
      sheetWanted = false;
      applyExpanded();
    }, 260);
  }

  function setFilterRow(show) {
    fRow.classList.toggle('show', show);
    fBtn.classList.toggle('open', show);
    fBtn.setAttribute('aria-expanded', String(show));
    if (show) {
      if (!filterInput.disabled) filterInput.focus({ preventScroll: true });
    } else if (document.activeElement === filterInput) {
      filterInput.blur();
    }
  }

  function placeFilter() {
    if (mq.matches) {
      if (filterWrap.parentElement !== fBox) fBox.appendChild(filterWrap);
    } else {
      if (filterWrap.parentElement !== fField) fField.appendChild(filterWrap);
      setFilterRow(false);
    }
  }

  function pickedSearch() {
    const view = viewSeg.querySelector('.seg-btn.active');
    return { channel: channelInput.value, user: usernameInput.value, view: view ? view.dataset.view : 'day', day: dayInput.value, month: monthSelect.value, year: yearInput.value };
  }
  function periodLabel(s) {
    if (s.view === 'year') return ['Year', s.year];
    if (s.view === 'month') {
      const m = parseInt(s.month, 10);
      return ['Month', (SHORT[m - 1] || '') + ' ' + s.year];
    }
    const mt = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.day);
    return ['Day', mt ? SHORT[parseInt(mt[2], 10) - 1] + ' ' + parseInt(mt[3], 10) + ', ' + mt[1] : s.day];
  }
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function sync() {
    const start = !!document.getElementById('bgToggle');
    const shown = window.omniShown || pickedSearch();
    const chan = shown.channel.trim();
    let html = 'Search logs';
    if (!start && chan) {
      const pl = periodLabel(shown);
      const user = shown.user.trim();
      html = '<b>' + esc(chan) + '</b>' + (user ? ' &middot; ' + esc(user) : '') + '<span class="m-pv"> &middot; ' + pl[0] + '</span> &middot; ' + esc(pl[1]);
    }
    if (html !== lastPill) { pillText.innerHTML = html; lastPill = html; }
    const q = filterInput.value.trim();
    mBar.classList.toggle('fa', !start && !!q);
    searched = !start;
    applyExpanded();
    fBtn.disabled = start || filterInput.disabled;
    if (start && fRow.classList.contains('show')) setFilterRow(false);
  }
  const later = () => setTimeout(sync, 0);

  pill.addEventListener('click', openSheet);
  document.getElementById('mSheetClose').addEventListener('click', closeSheet);
  scrim.addEventListener('click', closeSheet);
  document.getElementById('mLogo').addEventListener('click', () => {
    document.getElementById('brandWrap').click();
    closeSheet();
    setFilterRow(false);
    later();
  });
  fBtn.addEventListener('click', () => { if (!fBtn.disabled) setFilterRow(!fRow.classList.contains('show')); });
  document.getElementById('mFdone').addEventListener('click', () => setFilterRow(false));
  main.addEventListener('click', (e) => {
    if (e.target.closest('#mStart')) openSheet();
  });

  function channelErrorShown() {
    return channelInput.classList.contains('error') || (channelError.style.display && channelError.style.display !== 'none');
  }
  function onLoadRequested() {
    if (!mq.matches || !channelInput.value.trim() || channelErrorShown()) return;
    pendingLoad = Date.now();
    closeSheet();
    setFilterRow(false);
  }
  loadBtn.addEventListener('click', onLoadRequested);
  [channelInput, usernameInput].forEach(el => el.addEventListener('keydown', (e) => { if (e.key === 'Enter') onLoadRequested(); }));
  filterInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && mq.matches) filterInput.blur();
  });
  new MutationObserver(() => {
    if (!mq.matches || !pendingLoad) return;
    if (Date.now() - pendingLoad > 15000) { pendingLoad = 0; return; }
    if (channelErrorShown()) { pendingLoad = 0; openSheet(); }
  }).observe(channelError, { attributes: true, attributeFilter: ['style'] });
  new MutationObserver(() => {
    if (!mq.matches || !pendingLoad) return;
    if (Date.now() - pendingLoad > 15000) { pendingLoad = 0; return; }
    const note = main.querySelector('.empty-state');
    if (note && note.querySelector('[data-bad-channel]')) { pendingLoad = 0; openSheet(); }
  }).observe(main, { childList: true });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !(app.classList.contains('m-open') || expandTimer)) return;
    closeSheet();
  });
  mq.addEventListener('change', () => { if (!mq.matches) closeSheet(); placeFilter(); });

  let startY = 0, dy = 0, lastY = 0, lastT = 0, vel = 0, drag = false;
  grab.addEventListener('pointerdown', (e) => {
    if (!app.classList.contains('m-open') || e.target.closest('button')) return;
    drag = true;
    startY = lastY = e.clientY;
    lastT = performance.now();
    dy = 0;
    vel = 0;
    header.style.transition = 'none';
    scrim.style.transition = 'none';
    try { grab.setPointerCapture(e.pointerId); } catch (_) {}
  });
  grab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    dy = Math.max(0, e.clientY - startY);
    const now = performance.now(), dt = now - lastT;
    if (dt > 0) vel = (e.clientY - lastY) / dt;
    lastY = e.clientY;
    lastT = now;
    header.style.transform = 'translateY(' + dy + 'px)';
    scrim.style.opacity = String(Math.max(0, 1 - dy / Math.max(1, header.offsetHeight)));
  });
  function endDrag(cancelled) {
    if (!drag) return;
    drag = false;
    const close = !cancelled && (dy > header.offsetHeight / 3 || (vel > 0.6 && dy > 20));
    clearDrag();
    if (close) closeSheet();
  }
  grab.addEventListener('pointerup', () => endDrag(false));
  grab.addEventListener('pointercancel', () => endDrag(true));

  ['input', 'change', 'click'].forEach(t => header.addEventListener(t, later));
  filterInput.addEventListener('input', sync);
  new MutationObserver(sync).observe(filterInput, { attributes: true, attributeFilter: ['disabled'] });
  new MutationObserver(later).observe(main, { childList: true });
  new MutationObserver(later).observe(document.getElementById('summaryText'), { childList: true, characterData: true, subtree: true });
  placeFilter();
  sync();
})();
