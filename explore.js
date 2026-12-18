(() => {
  'use strict';
  // ---- Data (swap loadDestinations() for a fetch() when a backend exists) ----
  const DESTINATIONS = [
    { id: 'lake-sevan', name: 'Lake Sevan', region: 'Gegharkunik', type: 'Lake', cat: 'relax', price: 0, img: 'lake-sevan.jpg' },
    { id: 'sevanavank', name: 'Sevanavank', region: 'Gegharkunik', type: 'Monastery', cat: 'relax', price: 0, img: 'lake-sevan.jpg' },
    { id: 'garni', name: 'Garni Temple', region: 'Kotayk', type: 'Temple', cat: 'relax', price: 1500, img: 'garni.jpg' },
    { id: 'geghard', name: 'Geghard Monastery', region: 'Kotayk', type: 'Monastery', cat: 'relax', price: 0 },
    { id: 'tatev', name: 'Tatev Monastery', region: 'Syunik', type: 'Monastery', cat: 'relax', price: 1000, img: 'tatev.jpg' },
    { id: 'noravank', name: 'Noravank', region: 'Vayots Dzor', type: 'Monastery', cat: 'relax', price: 0, img: 'noravank.jpg' },
    { id: 'history-museum', name: 'History Museum of Armenia', region: 'Yerevan', type: 'Museum', cat: 'relax', price: 2000 },
    { id: 'yenokavan', name: 'Yenokavan Zipline', region: 'Tavush', type: 'Zipline', cat: 'active', price: 8000 },
    { id: 'dilijan-trail', name: 'Dilijan National Park Trail', region: 'Tavush', type: 'Hike', cat: 'active', price: 5000, img: 'dilijan.jpg' },
    { id: 'aragats', name: 'Mount Aragats Hike', region: 'Aragatsotn', type: 'Hike', cat: 'active', price: 10000, img: 'armenia-mountains.jpg' },
    { id: 'amberd', name: 'Amberd Fortress', region: 'Aragatsotn', type: 'Fortress', cat: 'relax', price: 1500 },
    { id: 'zorats-karer', name: 'Zorats Karer', region: 'Syunik', type: 'Archaeological site', cat: 'relax', price: 0 },
    { id: 'khor-virap', name: 'Khor Virap', region: 'Ararat', type: 'Monastery', cat: 'relax', price: 0 },
    { id: 'debed-canyon', name: 'Debed Canyon Hike', region: 'Lori', type: 'Hike', cat: 'active', price: 0, img: 'debed-canyon.jpg' },
  ];
  const params = new URLSearchParams(location.search);
  let forceError = params.get('state') === 'error';   // test hook: explore.html?state=error
  let failSaveOnce = params.get('fail-save') === '1';  // test hook: explore.html?fail-save=1

  const $ = (id) => document.getElementById(id);
  const el = { search: $('search'), clear: $('search-clear'), pills: $('pills'), region: $('f-region'), type: $('f-type'),
    clearAll: $('clear-all'), sort: $('sort'), count: $('count'), chips: $('chips'), grid: $('grid'), state: $('state'),
    overlay: $('overlay'), sheetTitle: $('sheet-title'), toast: $('toast'), toastTitle: $('toast-title'),
    filters: $('filters'), toggle: $('filters-toggle') };
  const S = { q: '', cat: 'all', region: '', type: '', price: 'all', sort: 'default', status: 'loading', data: [] };

  // ---- Storage helpers (guarded: storage can be blocked) ----
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  };
  const isSignedIn = () => !!store.get('trace-user', null); // placeholder: auth dev sets 'trace-user' on login
  let saved = new Set(store.get('trace-saved', []));

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BOOKMARK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
  const feeLabel = (d) => d.price === 0 ? 'Free entry'
    : `${d.cat === 'active' ? 'Participation' : 'Entry'}: ${d.price.toLocaleString('en-US')} AMD`;

  // ---- Loading ----
  function loadDestinations() {
    return new Promise((resolve, reject) => setTimeout(() => {
      if (forceError) reject(new Error('load failed')); else resolve(DESTINATIONS);
    }, 600));
  }
  function load() {
    S.status = 'loading'; render();
    loadDestinations().then((d) => { S.data = d; S.status = 'ready'; fillOptions(); render(); })
      .catch(() => { S.status = 'error'; render(); });
  }
  function fillOptions() {
    const fill = (sel, key) => {
      const cur = sel.value;
      [...new Set(S.data.map((d) => d[key]))].sort().forEach((v) => sel.add(new Option(v, v)));
      sel.value = cur;
    };
    if (el.region.options.length === 1) { fill(el.region, 'region'); fill(el.type, 'type'); }
  }

  // ---- Filtering ----
  function visible() {
    const q = S.q.trim().toLowerCase();
    let r = S.data.filter((d) =>
      (S.cat === 'all' || d.cat === S.cat) && (!S.region || d.region === S.region) && (!S.type || d.type === S.type) &&
      (S.price === 'all' || (S.price === 'free' ? d.price === 0 : d.price > 0)) &&
      (!q || [d.name, d.region, d.type].some((x) => x.toLowerCase().includes(q))));
    if (S.sort === 'price-asc') r = [...r].sort((a, b) => a.price - b.price);
    if (S.sort === 'price-desc') r = [...r].sort((a, b) => b.price - a.price);
    if (S.sort === 'name') r = [...r].sort((a, b) => a.name.localeCompare(b.name));
    return r;
  }

  // ---- Render ----
  function showState(icon, title, text, btnId, btnText) {
    el.state.hidden = false; el.grid.hidden = true;
    el.state.innerHTML = `<div class="state-icon">${icon}</div><h3>${title}</h3><p>${text}</p><button type="button" class="btn-primary" id="${btnId}">${btnText}</button>`;
  }
  function render() {
    el.clear.hidden = !S.q;
    el.region.classList.toggle('set', !!S.region); el.type.classList.toggle('set', !!S.type);
    el.state.hidden = true; el.grid.hidden = false; el.count.className = 'count';
    renderChips();
    if (S.status === 'loading') {
      el.count.className = 'count skel'; el.count.textContent = 'Loading';
      el.grid.setAttribute('aria-busy', 'true');
      el.grid.innerHTML = '<article class="card skeleton"><div class="photo"></div><div class="card-body"><div class="line" style="width:70%"></div><div class="line" style="width:45%"></div><div class="line" style="width:30%"></div></div></article>'.repeat(6);
      return;
    }
    el.grid.removeAttribute('aria-busy');
    if (S.status === 'error') {
      el.count.className = 'count muted'; el.count.textContent = 'Results unavailable'; el.grid.innerHTML = '';
      return showState('!', 'Couldn’t load destinations', 'Something went wrong while loading. Your search and filters are still applied.', 'retry-load', 'Retry');
    }
    const list = visible();
    el.count.textContent = S.q || S.cat !== 'all' || S.region || S.type || S.price !== 'all'
      ? `${list.length} ${S.sort !== 'default' || S.region || S.type ? 'results' : 'destinations'}` : `${list.length} destinations`;
    if (!list.length) {
      el.grid.innerHTML = '';
      const msg = S.q ? `No destinations match “${esc(S.q)}”` : 'No destinations found';
      return showState('⌕', msg, S.q ? 'Check the spelling or try a different search term.' : 'Try changing or clearing your filters.',
        S.q ? 'edit-search' : 'clear-filters', S.q ? 'Edit search' : 'Clear all');
    }
    el.grid.innerHTML = list.map((d) => {
      const on = saved.has(d.id);
      return `<article class="card" data-id="${d.id}">
        <div class="photo${d.img ? '' : ' none'}">${d.img ? `<img src="${d.img}" alt="${esc(d.name)}" loading="lazy">` : 'No photo yet'}</div>
        <button type="button" class="bookmark" aria-pressed="${on}" aria-label="${on ? 'Remove' : 'Save'} ${esc(d.name)} ${on ? 'from saved places' : ''}">${BOOKMARK}</button>
        <a class="card-body" href="destination_details.html?place=${d.id}"><h3>${esc(d.name)}</h3>
          <p class="meta">${esc(d.region)} · ${esc(d.type)}</p>
          <div class="card-bottom"><span class="fee">${feeLabel(d)}</span><span aria-hidden="true">›</span></div></a></article>`;
    }).join('');
  }
  function renderChips() {
    const c = [];
    if (S.region) c.push(['region', `Region: ${S.region}`]);
    if (S.type) c.push(['type', `Type: ${S.type}`]);
    if (S.price !== 'all') c.push(['price', `Price: ${S.price === 'free' ? 'Free' : 'Paid'}`]);
    el.chips.innerHTML = c.map(([k, t]) => `<button type="button" class="chip" data-k="${k}" aria-label="Remove filter ${esc(t)}">${esc(t)} <span aria-hidden="true">✕</span></button>`).join('');
  }
  function syncControls() {
    el.search.value = S.q; el.region.value = S.region; el.type.value = S.type; el.sort.value = S.sort;
    document.querySelectorAll('input[name=price]').forEach((r) => { r.checked = r.value === S.price; });
    el.pills.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p.dataset.cat === S.cat));
  }
  function clearFilters() { Object.assign(S, { q: '', cat: 'all', region: '', type: '', price: 'all' }); syncControls(); render(); }

  // ---- Save / bookmark ----
  let lastTarget = null;
  const closeSheet = () => { el.overlay.hidden = true; if (lastTarget) lastTarget.focus(); };
  function toast(msg) { el.toastTitle.textContent = msg; el.toast.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.toast.hidden = true; }, 6000); }
  function toggleSave(id) {
    const d = S.data.find((x) => x.id === id);
    if (failSaveOnce) { failSaveOnce = false; el.toast.dataset.id = id; return toast(`Couldn’t save ${d.name}`); }
    el.toast.hidden = true;
    saved.has(id) ? saved.delete(id) : saved.add(id);
    store.set('trace-saved', [...saved]); render();
    const b = el.grid.querySelector(`[data-id="${id}"] .bookmark`); if (b) b.focus();
  }

  // ---- Events ----
  let timer;
  el.search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { S.q = el.search.value; render(); }, 150); });
  el.clear.addEventListener('click', () => { S.q = ''; el.search.value = ''; render(); el.search.focus(); });
  el.pills.addEventListener('click', (e) => { const p = e.target.closest('.pill'); if (!p) return; S.cat = p.dataset.cat; syncControls(); render(); });
  el.region.addEventListener('change', () => { S.region = el.region.value; render(); });
  el.type.addEventListener('change', () => { S.type = el.type.value; render(); });
  el.sort.addEventListener('change', () => { S.sort = el.sort.value; render(); });
  document.querySelectorAll('input[name=price]').forEach((r) => r.addEventListener('change', () => { S.price = r.value; render(); }));
  el.clearAll.addEventListener('click', clearFilters);
  el.chips.addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (!c) return; const k = c.dataset.k; S[k] = k === 'price' ? 'all' : ''; syncControls(); render(); });
  el.state.addEventListener('click', (e) => {
    const id = e.target.id;
    if (id === 'retry-load') { forceError = false; load(); }
    if (id === 'edit-search') { el.search.focus(); el.search.select(); }
    if (id === 'clear-filters') clearFilters();
  });
  el.grid.addEventListener('click', (e) => {
    const b = e.target.closest('.bookmark'); if (!b) return;
    const id = b.closest('.card').dataset.id; lastTarget = b;
    if (!isSignedIn()) { el.sheetTitle.textContent = `Sign in to save ${S.data.find((x) => x.id === id).name}`; el.overlay.hidden = false; $('sheet-close').focus(); return; }
    toggleSave(id);
  });
  $('toast-retry').addEventListener('click', () => toggleSave(el.toast.dataset.id));
  $('sheet-close').addEventListener('click', closeSheet);
  $('sheet-cancel').addEventListener('click', closeSheet);
  el.overlay.addEventListener('click', (e) => { if (e.target === el.overlay) closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.overlay.hidden) closeSheet(); });
  el.toggle.addEventListener('click', () => { const o = el.filters.classList.toggle('open'); el.toggle.setAttribute('aria-expanded', o); });

  load();
})();
