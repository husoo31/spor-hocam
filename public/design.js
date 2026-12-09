/* Spor Hocam — görsel katman desteği
   app.js'i değiştirmeden: sekme göstergesi, ekran geçişi animasyonu, yapışkan başlık.
   Kurallar: yalnızca transform/opacity, 150–350 ms, prefers-reduced-motion'a saygılı. */
(() => {
  const app = document.getElementById('app');
  if (!app) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let lastKey = null;
  let lastPill = null;
  let lastOverview = null;
  let overviewMetrics = [];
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

  function syncOverview(screenChanged) {
    const overview = app.querySelector('.daily-overview');
    if (overview === lastOverview) return;
    const entering = screenChanged || !lastOverview;
    lastOverview = overview;
    if (!overview || reduce.matches || !overview.animate) {
      overviewMetrics = [];
      return;
    }

    const easing = 'cubic-bezier(.23,1,.32,1)';
    if (entering) {
      overview.querySelectorAll('.overview-head, .overview-metric, .quick-actions, .overview-week').forEach((el, i) => {
        el.animate([{opacity: .35, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}],
          {duration: 280, delay: i * 26, easing, fill: 'backwards'});
      });
    }

    // Tam yeniden çizimde ilerleme çubuğunu ekrandaki son konumundan sürdür.
    overviewMetrics = [...overview.querySelectorAll('.overview-metric')].map((metric, i) => {
      const bar = metric.querySelector('.overview-track i');
      const value = metric.querySelector('strong');
      const target = Number(bar.style.getPropertyValue('--progress'));
      const prior = entering ? null : overviewMetrics[i];
      const progress = prior?.animation?.effect.getComputedTiming().progress ?? 1;
      const from = prior ? prior.from + (prior.target - prior.from) * progress : entering ? 0 : target;
      const animation = from === target ? null : bar.animate(
        [{transform: `scaleX(${from})`}, {transform: `scaleX(${target})`}],
        {duration: 340, delay: entering ? 50 + i * 26 : 0, easing, fill: 'backwards'},
      );
      if (prior && prior.text !== value.textContent) {
        value.animate([{opacity: .6, transform: 'translateY(3px)'}, {opacity: 1, transform: 'none'}],
          {duration: 220, easing});
      }
      return {from, target, animation, text: value.textContent};
    });
  }

  function syncHeader() {
    const head = app.querySelector('.svw');
    if (head) head.classList.toggle('scrolled', scrollY > 4);
  }

  function sync() {
    const key = screenKey();
    const changed = key !== lastKey;
    if (changed) { enter(); countUp(); }
    syncOverview(changed);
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
