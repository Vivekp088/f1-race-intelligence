// Time controls the notice only. Lab access always comes from the built release list.
(() => {
  const { round, start, key, title, count, cover, topic, destination, radio } = document.currentScript.dataset;
  if (radio) {
    // A query can only pick a prewritten reply for a currently locked round.
    const number = new URL(location.href).searchParams.get('radio');
    const replies = JSON.parse(radio);
    if (!/^\d{2}$/.test(number) || !Object.hasOwn(replies,number)) return;
    const [roundName, reply] = replies[number];
    const message = document.createElement('aside');
    message.className = 'pit-reply';
    message.setAttribute('aria-label','Team radio');
    const channel = document.createElement('strong');
    channel.textContent = 'Round ' + number + ' · ' + roundName + ' · Pit wall';
    const text = document.createElement('p');
    text.textContent = reply;
    const back = document.createElement('a');
    back.href = '../../labs/#round-' + number;
    back.textContent = 'Back to Engineering Labs';
    message.append(channel,text,back);
    document.querySelector('.race-games header')?.after(message);
    return;
  }

  const age = Date.now() - Number(start);
  const windowMs = 48 * 60 * 60 * 1000;
  if (!round) return;
  if (!destination) {
    // The async directory can finish either before or after this script runs.
    // It moves these same cards into a fragment when filtering, then restores them.
    let arrived = false;
    const locate = () => {
      const hash = location.hash;
      document.querySelector('#shelf .task[aria-current]')?.removeAttribute('aria-current');
      if (!/^#round-\d{2}$/.test(hash)) return;
      const card = document.getElementById(hash.slice(1));
      if (!card) return;
      card.setAttribute('aria-current','location');
      card.scrollIntoView({block:'start'});
    };
    const decorate = () => {
      const shelf = document.querySelector('#shelf.pathways');
      if (!shelf) return;
      const waiting = document.getElementById('waiting-grid');
      if (waiting && !shelf.querySelector('.standby')) {
        shelf.append(waiting.content.cloneNode(true));
        shelf.setAttribute('aria-label','Open and upcoming lab rounds');
      }
      const locked = shelf.querySelectorAll('.standby').length;
      const found = document.getElementById('foundV');
      if (locked && found && !found.querySelector('.waiting-total')) {
        const total = document.createElement('span');
        total.className = 'waiting-total';
        total.textContent = ' · ' + locked + (locked === 1 ? ' round coming soon' : ' rounds coming soon');
        found.append(total);
      }
      for (const card of shelf.querySelectorAll('.task:not(.standby)')) {
        const art = card.querySelector('.tileArt');
        if (!art || art.querySelector('.round-number')) continue;
        const label = document.createElement('span');
        label.className = 'round-number';
        label.textContent = 'Round ' + card.id.slice(6);
        art.append(label);
      }
      const label = document.getElementById('round-' + round)?.querySelector('.round-number');
      const left = windowMs + Number(start) - Date.now();
      if (label && left > 0 && left <= windowMs && !label.querySelector('.round-new')) {
        const badge = document.createElement('span');
        badge.className = 'round-new';
        badge.textContent = 'New';
        label.append(badge);
        setTimeout(() => badge.remove(),left);
      }
      if (!arrived) {
        arrived = true;
        locate();
        window.addEventListener('hashchange',locate);
      }
    };
    document.addEventListener('labs:grouped',decorate);
    decorate();
    return;
  }
  if (!(age >= 0 && age < windowMs)) return;
  if (document.getElementById('lab-start')) return;

  const memory = 'f1-lab-round';
  function remembered() {
    try { return localStorage.getItem(memory) === key; }
    catch { try { return sessionStorage.getItem(memory) === key; } catch { return false; } }
  }
  if (remembered()) return;
  const panel = document.createElement('aside');
  panel.id = 'lab-start';
  // First red at 0.5 s, four one-second intervals, then a variable starter hold.
  panel.style.setProperty('--blackout', (5500 + Math.floor(Math.random() * 2000)) + 'ms');
  panel.setAttribute('aria-labelledby','round-title');
  panel.innerHTML = `
    <header class="round-band">
      <span class="round-channel">Engineering Labs</span>
      <button type="button" class="round-skip" aria-label="Skip start sequence">Skip</button>
      <button type="button" class="round-close" aria-label="Dismiss lab announcement">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12 M6 18 18 6"/></svg>
      </button>
    </header>
    <div class="round-photo" aria-hidden="true">
      <img alt="" width="480" height="270" decoding="async">
    </div>
    <div class="round-fx" aria-hidden="true">
      <div class="round-grid">
        <div class="round-signal">${'<i></i>'.repeat(5)}</div>
        <span>Lights out<em>.</em></span>
      </div>
      <div class="round-chequer"></div>
    </div>
    <div class="round-body">
      <div class="round-meta"><span></span> <b>Now live</b></div>
      <h2 id="round-title"></h2>
      <p></p>
      <a><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d="M2 2h2v16H2zM5 2h4v3H5zm8 0h4v3h-4zM9 5h4v3H9zM5 8h4v3H5zm8 0h4v3h-4z"/></svg><span></span></a>
    </div>`;
  const button = panel.querySelector('.round-close');
  const skip = panel.querySelector('.round-skip');
  const link = panel.querySelector('a');
  panel.querySelector('.round-meta span').textContent = 'Round ' + round + ' / 12';
  panel.querySelector('h2').textContent = title;
  panel.querySelector('p').textContent = topic;
  panel.querySelector('img').src = cover;
  link.href = destination;
  link.querySelector('span').textContent = 'Explore ' + count + ' labs';
  const events = new AbortController();
  const opts = {signal:events.signal};
  let expiry;
  function close() {
    clearTimeout(expiry);
    events.abort();
    if (panel.contains(document.activeElement)) {
      const lab = document.querySelector('[data-section="Labs"] > a');
      (lab?.getClientRects().length ? lab : document.getElementById('nav-toggle'))?.focus({preventScroll:true});
    }
    panel.remove();
  }
  function finish() {
    const focused = document.activeElement === skip;
    panel.classList.add('round-ready');
    skip.remove();
    if (focused) link.focus({preventScroll:true});
  }
  skip.addEventListener('click',finish,opts);
  panel.querySelector('.round-grid').addEventListener('animationend',event => {
    if (event.animationName === 'lab-off') {
      if (document.activeElement === skip) finish();
      else skip.remove();
    }
  },opts);
  button.addEventListener('click',close,opts);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) close();
  }, opts);
  const show = () => {
    if (document.hidden || panel.isConnected) return;
    const left = windowMs + Number(start) - Date.now();
    if (left <= 0 || remembered()) return close();
    document.body.append(panel);
    expiry = setTimeout(close, left);
    try { localStorage.setItem(memory,key); }
    catch { try { sessionStorage.setItem(memory,key); } catch { /* Storage disabled. */ } }
  };
  document.addEventListener('visibilitychange',show,opts);
  window.addEventListener('pagehide',close,opts);
  show();
})();
