/* Spor Hocam — görsel katman desteği
   app.js'i değiştirmeden: sekme göstergesi, ekran geçişi animasyonu, yapışkan başlık.
   Kurallar: yalnızca transform/opacity, 150–350 ms, prefers-reduced-motion'a saygılı. */
(() => {
  const app = document.getElementById('app');
  if (!app) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let lastKey = null;
  let lastPill = null;
  let enterT = 0;
  let scrollT = 0;

  const navBox = () => app.querySelector('.tabs > div');

  // ekran kimliği: sekme + seçili gün
  function screenKey() {
    const tab = app.querySelector('.tabs button.on');
    const date = app.querySelector('[data-i="pickdate"]');
    return (tab ? tab.dataset.t : 'auth') + '|' + (date ? date.value : '');
  }

  // sekmeler her çizimde yeniden oluştuğu için gösterge FLIP ile taşınır
  function placePill(animate) {
    const box = navBox();
    const btn = box && box.querySelector('button.on');
    const pill = box && box.querySelector('.tpill');
    if (!box || !btn || !pill) { lastPill = null; return; }
    const nr = box.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const next = { x: br.left - nr.left, y: br.top - nr.top };
    pill.style.width = br.width + 'px';
    pill.style.height = br.height + 'px';
    const from = animate && lastPill && !reduce.matches ? lastPill : next;
    pill.style.transition = 'none';
    pill.style.transform = `translate(${from.x}px,${from.y}px)`;
    void pill.offsetWidth; // konumu boya öncesi sabitle
    requestAnimationFrame(() => {
      pill.style.transition = '';
      pill.style.transform = `translate(${next.x}px,${next.y}px)`;
    });
    lastPill = next;
  }

  // sekme/gün değişiminde kartlar sırayla belirir (her çizimde değil)
  function enter() {
    if (reduce.matches) return;
    const cards = [...app.querySelectorAll('.card')].slice(0, 9);
    cards.forEach((el, i) => el.style.setProperty('--i', String(Math.min(i, 5))));
    app.dataset.enter = '';
    clearTimeout(enterT);
    enterT = setTimeout(() => {
      delete app.dataset.enter;
      cards.forEach(el => el.style.removeProperty('--i'));
    }, 1000);
  }

  // kalan kalori sayısı sıfırdan hedefe sayılır (yalnızca ekran değişiminde)
  function countUp() {
    if (reduce.matches) return;
    const el = app.querySelector('.hero .big');
    if (!el) return;
    const node = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    if (!node) return;
    const target = Number(node.textContent.replace(/\D/g, ''));
    if (!target) return;
    const t0 = performance.now();
    const dur = 700;
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur);
      node.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString('tr-TR');
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function syncHeader() {
    const head = app.querySelector('.svw');
    if (head) head.classList.toggle('scrolled', scrollY > 4);
  }

  function sync() {
    const key = screenKey();
    const changed = key !== lastKey;
    if (changed) { enter(); countUp(); }
    placePill(changed);
    lastKey = key;
    syncHeader();
  }

  new MutationObserver(sync).observe(app, { childList: true });
  sync();
  if (document.fonts) document.fonts.ready.then(() => placePill(false));

  addEventListener('scroll', () => {
    if (scrollT) return;
    scrollT = requestAnimationFrame(() => { scrollT = 0; syncHeader(); });
  }, { passive: true });

  addEventListener('resize', () => placePill(false), { passive: true });
  addEventListener('orientationchange', () => placePill(false), { passive: true });
})();
