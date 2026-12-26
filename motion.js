'use strict';

/* Scroll-driven ride, section entrances and tappable things.
   app.js runs first and works on its own; this file only adds movement. */
if (!calm) {
  const ride = $('ride');
  const hero = $('top');
  const sections = [...document.querySelectorAll('main .band')];
  const ease = (f) => f * f * (3 - 2 * f);

  /* ---------- Scrolling rides the motorbike ---------- */
  // Share of the ride spent parked at each stop: [arrive, leave].
  const PARK = [[0, 0.07], [0.29, 0.39], [0.61, 0.71], [0.93, 1]];

  function streetAt(p) {
    for (let i = 0; i < PARK.length; i++) {
      if (p <= PARK[i][1]) {
        if (p >= PARK[i][0]) return STOPS[i].x;
        const from = PARK[i - 1][1];
        const f = ease((p - from) / (PARK[i][0] - from));
        return STOPS[i - 1].x + (STOPS[i].x - STOPS[i - 1].x) * f;
      }
    }
    return STOPS[3].x;
  }
  const rideStart = () => Math.max(0, hero.offsetHeight - innerHeight);
  const rideLength = () => ride.offsetHeight - hero.offsetHeight;

  new ResizeObserver(() => root.style.setProperty('--hero', `${hero.offsetHeight}px`)).observe(hero);

  goStop = (i) => {
    const middle = i === 0 ? 0 : i === 3 ? 0.97 : (PARK[i][0] + PARK[i][1]) / 2;
    const y = rideStart() + rideLength() * middle;
    if (Math.abs(scrollY - y) < 4) rideTo(STOPS[i].x);
    else scrollTo({ top: y, behavior: 'smooth' });
  };

  let lastP = -1;
  let lastMinutes = -1;
  function driveStreet() {
    const p = clamp((scrollY - rideStart()) / rideLength(), 0, 1);
    if (p === lastP) return;
    lastP = p;
    rideTo(streetAt(p));
    let near = 0;
    PARK.forEach(([a, b], i) => { if (p > (a + (PARK[i - 1]?.[1] ?? a)) / 2) near = i; });
    if (near !== stop) { stop = near; showStop(); }
    // The trip starts at sunrise and ends at night.
    const minutes = Math.round((5.9 + 14.4 * p) * 6) * 10;
    if (minutes !== lastMinutes) {
      lastMinutes = minutes;
      $('time').value = minutes;
      setTime(minutes);
    }
  }

  /* ---------- Coins on the road, fireworks for the last one ---------- */
  const purse = $('purse');
  const loot = Array.from({ length: 10 }, (_, i) => {
    const g = svgEl('g');
    g.setAttribute('transform', `translate(${430 + i * 122} 446)`);
    g.innerHTML = '<g><circle cx="3" r="17" fill="#b9701d"/><circle r="17" fill="#ffc533"/><circle r="11" fill="#ffe08a"/></g>';
    $('loot').append(g);
    return { g, x: 430 + i * 122, got: false };
  });
  const drawPurse = () => { $('coins').textContent = `${loot.filter((c) => c.got).length}/${loot.length}`; };
  purse.hidden = false;
  drawPurse();

  document.addEventListener('ride', () => {
    let found = false;
    for (const c of loot) {
      if (!c.got && bike.x > c.x - 30) {
        c.got = true;
        c.g.classList.add('got');
        found = true;
      }
    }
    if (!found) return;
    drawPurse();
    purse.classList.remove('bump');
    void purse.offsetWidth;
    purse.classList.add('bump');
    if (loot.every((c) => c.got)) fireworks();
  });

  function fireworks() {
    const colours = ['#ffc533', '#ff7fa8', '#7ff0d0', '#ff7a5c', '#fff'];
    for (let n = 0; n < 9; n++) {
      setTimeout(() => {
        const x = cam.x + cam.w * (0.12 + ((n * 0.37) % 0.78));
        const y = 60 + ((n * 67) % 130);
        for (let i = 0; i < 16; i++) {
          const dot = svgEl('circle');
          const a = (i / 16) * Math.PI * 2;
          const far = 62 + (i % 2) * 26;
          dot.setAttribute('r', 4.5);
          dot.setAttribute('fill', colours[n % colours.length]);
          $('fire').append(dot);
          dot.animate([
            { transform: `translate(${x}px,${y}px)`, opacity: 1 },
            { transform: `translate(${x + Math.cos(a) * far}px,${y + Math.sin(a) * far}px)`, opacity: 1, offset: 0.6 },
            { transform: `translate(${x + Math.cos(a) * far * 1.1}px,${y + Math.sin(a) * far + 34}px)`, opacity: 0 },
          ], { duration: 1300, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => dot.remove();
        }
      }, n * 380);
    }
  }

  /* ---------- Things to tap ---------- */
  let audio;
  function tone(type, from, to, start, length, level) {
    audio ??= new AudioContext();
    audio.resume();
    const at = audio.currentTime + start;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.linearRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.02);
    gain.gain.linearRampToValueAtTime(0, at + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length);
  }
  const honk = () => { tone('square', 440, 440, 0, 0.1, 0.05); tone('square', 440, 440, 0.15, 0.2, 0.05); };
  const hop = (el, up) => el.animate(
    [{ transform: 'translateY(0)' }, { transform: `translateY(${-up}px)`, easing: 'ease-in' }, { transform: 'translateY(0)' }],
    { duration: 480, easing: 'ease-out' },
  );
  const TAPS = {
    bike() { hop($('rider'), 46); honk(); },
    cat(el) { hop(el, 70); tone('triangle', 620, 940, 0, 0.16, 0.12); tone('triangle', 940, 480, 0.16, 0.34, 0.12); },
    coin(el) {
      el.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(-1)' }, { transform: 'scaleX(1)' }], { duration: 420, iterations: 3 });
      tone('sine', 988, 988, 0, 0.09, 0.12);
      tone('sine', 1319, 1319, 0.09, 0.35, 0.12);
    },
    pin(el) { hop(el, 60); },
  };
  town.addEventListener('click', (e) => {
    const el = e.target.closest('[data-tap]');
    if (el) TAPS[el.dataset.tap](el);
  });

  /* ---------- Small motorbike along the bottom of the page ---------- */
  const trail = $('trail');
  const mini = $('mini');
  let lastY = scrollY;
  let facing = 1;
  trail.hidden = false;
  mini.setAttribute('aria-label', t('horn'));
  $('lang').addEventListener('click', () => mini.setAttribute('aria-label', t('horn')));
  mini.addEventListener('click', () => { hop(mini.firstElementChild, 34); honk(); });

  function driveTrail() {
    const from = ride.offsetHeight;
    const to = root.scrollHeight - innerHeight;
    const on = scrollY > from - innerHeight * 0.55;
    trail.classList.toggle('on', on);
    trail.inert = !on;
    if (on) {
      const f = clamp((scrollY - from + innerHeight * 0.55) / (to - from + innerHeight * 0.55), 0, 1);
      if (Math.abs(scrollY - lastY) > 1) facing = scrollY > lastY ? 1 : -1;
      mini.style.transform = `translateX(${f * (root.clientWidth - 76) + 4}px) scaleX(${facing})`;
      const roll = scrollY * 0.9;
      document.querySelectorAll('.wheel > g').forEach((w) => w.setAttribute('transform', `rotate(${roll})`));
    }
    lastY = scrollY;
  }

  /* ---------- Background shapes that drift at their own speed ---------- */
  const SHAPES = {
    octafy: ['#f56e55', '<path d="M-21-50H21L50-21V21L21 50H-21L-50 21V-21Z"/>'],
    emakpay: ['#ffd05c', '<path d="M-28-40H28L50-12 0 50-50-12Z"/>'],
    kryptoiz: ['#2bc2b2', '<path fill-rule="evenodd" d="M-50-50H50V50H-50ZM-32-32V32H32V-32ZM-16-16H16V16H-16Z"/>'],
    sharelok: ['#216a7f', '<path fill-rule="evenodd" d="M0 55C-8 22-40 14-40-15a40 40 0 0 1 80 0C40 14 8 22 0 55ZM0-32a16 16 0 1 0 .1 0Z"/>'],
    contact: ['#ffb1c9', '<circle r="50"/>'],
  };
  // left %, top %, size px, travel in screen heights, turn in degrees
  const SPOTS = [[4, 14, 150, -0.35, 90], [88, 8, 210, 0.4, -120], [46, 46, 110, -0.7, 200], [94, 62, 130, -0.5, 160], [8, 82, 230, 0.3, -90], [60, 92, 90, 0.65, 240]];
  const decor = sections.map((section) => {
    const [colour, art] = SHAPES[section.id];
    const layer = document.createElement('div');
    layer.className = 'deco';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = SPOTS.map(([x, y, size]) => `<svg viewBox="-50 -50 100 100" fill="${colour}" style="left:${x}%;top:${y}%;width:${size}px;height:${size}px;margin:${-size / 2}px">${art}</svg>`).join('');
    section.prepend(layer);
    return [...layer.children];
  });

  function driveSections() {
    const vh = innerHeight;
    sections.forEach((section, i) => {
      const box = section.getBoundingClientRect();
      if (box.top > vh * 1.2 || box.bottom < -vh * 0.2) return;
      const p = (box.top + box.height / 2 - vh / 2) / vh;
      const turnFactor = section.id === 'sharelok' ? 0.15 : 1; // pins stay roughly upright
      decor[i].forEach((el, n) => {
        const [, , , travel, turn] = SPOTS[n];
        el.style.transform = `translate3d(0,${(p * travel * vh).toFixed(1)}px,0) rotate(${(p * turn * turnFactor).toFixed(1)}deg)`;
      });
      section.style.setProperty('--hill', Math.sin(Math.PI * clamp(box.top / vh, 0, 1)).toFixed(3));
    });
  }

  /* ---------- Entrances ---------- */
  function split(heading) {
    const text = heading.textContent;
    heading.setAttribute('aria-label', text);
    heading.innerHTML = text.split(' ').map((word) => `<span aria-hidden="true" style="white-space:nowrap">${[...word].map((ch) => `<span class="char">${ch}</span>`).join('')}</span>`).join(' ');
    heading.querySelectorAll('.char').forEach((el, i) => el.style.setProperty('--i', i));
  }
  const number = (selector) => document.querySelectorAll(selector).forEach((el, i) => el.style.setProperty('--i', i % 8));

  const title = document.querySelector('h1');
  split(title);
  title.classList.add('wait');
  requestAnimationFrame(() => requestAnimationFrame(() => title.classList.remove('wait')));

  document.querySelectorAll('.copy h2').forEach(split);
  document.querySelectorAll('.copy .lead, .copy p:last-child, .log, .octafy .row, figcaption, .clue, .guess, .contact > :not(.deco)').forEach((el) => el.classList.add('rise'));
  document.querySelectorAll('.copy p:last-child, figcaption, .contact .row').forEach((el) => el.style.setProperty('--d', '.15s'));
  const popGoods = () => document.querySelectorAll('#goods button').forEach((el, i) => { el.classList.add('pop'); el.style.setProperty('--i', i); });
  popGoods();
  number('#gate .node');
  number('#gate .spoke');
  document.querySelector('.receipt').classList.add('fromR');
  document.querySelector('.bill').classList.add('fromL');
  document.querySelector('.inbox').classList.add('fromR');
  $('map').classList.add('rise');

  const enter = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      enter.unobserve(target);
      target.classList.remove('wait');
      if (target.contains($('gate'))) setTimeout(() => $('send').click(), 1300);
      if (target.contains($('map'))) {
        $('me').querySelectorAll('path, .dot').forEach((el) => el.animate(
          [{ transform: 'translateY(-150px)' }, { transform: 'translateY(0)', offset: 0.6 }, { transform: 'translateY(-26px)', offset: 0.78 }, { transform: 'translateY(0)' }],
          { duration: 900, delay: 350, fill: 'backwards', easing: 'ease-in' },
        ));
      }
    }
  }, { rootMargin: '0px 0px -18% 0px' });
  document.querySelectorAll('.copy, figure, .contact').forEach((el) => {
    // Anything already on screen, or above it, is left as it is.
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('wait');
    enter.observe(el);
  });
  // Keyboard focus must never land on something still hidden.
  document.addEventListener('focusin', (e) => e.target.closest('.wait')?.classList.remove('wait'));
  new IntersectionObserver(([e]) => hero.classList.toggle('away', !e.isIntersecting)).observe(hero);

  /* ---------- A burst when something gets paid or guessed ---------- */
  function burst(from, colours) {
    const box = from.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    for (let i = 0; i < 22; i++) {
      const bit = document.createElement('i');
      const a = Math.random() * Math.PI * 2;
      const far = 70 + Math.random() * 130;
      bit.className = 'bit';
      bit.style.background = colours[i % colours.length];
      bit.style.borderRadius = i % 2 ? '50%' : '3px';
      document.body.append(bit);
      bit.animate([
        { transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 1 },
        { transform: `translate(${x + Math.cos(a) * far}px,${y + Math.sin(a) * far - 70}px) rotate(${a * 200}deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${x + Math.cos(a) * far * 1.3}px,${y + Math.sin(a) * far + 190}px) rotate(${a * 400}deg)`, opacity: 0 },
      ], { duration: 1200, easing: 'cubic-bezier(.2,.7,.5,1)' }).onfinish = () => bit.remove();
    }
  }
  $('pay').addEventListener('click', () => { if (basket.some(Boolean)) burst($('pay'), ['#ee5a40', '#2b8fae', '#fff6e6', '#d63f77']); });
  $('settle').addEventListener('click', () => burst($('settle'), ['#ffc533', '#fff6e6', '#14262b']));
  $('guess').addEventListener('click', () => { if (distance !== null && distance < 250) burst($('goal'), ['#ffc533', '#ee4a34', '#fff6e6']); });

  /* ---------- One scroll loop for everything ---------- */
  let queued = false;
  const drive = () => {
    queued = false;
    if (scrollY < ride.offsetHeight) driveStreet();
    driveSections();
    driveTrail();
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(drive);
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', () => { lastP = -1; queue(); });
  // Language changes redraw the goods, so they need their entrance class again.
  $('lang').addEventListener('click', popGoods);
  drive();
}
