'use strict';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const svgEl = (tag) => document.createElementNS('http://www.w3.org/2000/svg', tag);

/* ---------- Language: English lives in the HTML, Indonesian here ---------- */
const ID = {
  skip: 'Langsung ke proyek',
  contact: 'Kontak',
  tag: 'Founder yang membangun produk software. Naik motor dan mampir ke tiap produknya.',
  tagScroll: 'Founder yang membangun produk software. Gulir ke bawah dan motornya jalan.',
  motion: 'Nyalakan animasi', horn: 'Klakson',
  time: 'Waktu',
  open: 'Buka',
  octafy: 'AI gateway: satu API key untuk banyak model AI, bayar pakai rupiah atau kripto.',
  emakpay: 'Top up game dan voucher digital, bayar pakai QRIS. Tanpa login.',
  kryptoiz: 'Payment gateway untuk QRIS dinamis dan USDT atau USDC dalam satu dashboard.',
  sharelok: 'Game gratis di browser: lihat sekeliling di Street View, lalu tebak kamu ada di mana di Indonesia.',
  clear: 'Kosongkan',
  send: 'Kirim request', idle: 'Semua rute siap.', route: 'Rute', up: 'aktif', down: 'mati',
  sending: (n) => `Mengirim lewat rute ${n}…`, failed: (n) => `Rute ${n} mati, pindah jalur…`,
  done: (n) => `Berhasil lewat rute ${n}.`, allDown: 'Semua rute mati. Nyalakan satu dulu.',
  capOcta: 'Ketuk satu rute untuk mematikannya, lalu kirim request dan lihat ia mencari jalan lain. Model sederhana dari failover.',
  pay: 'Bayar', paid: 'LUNAS', none: 'Belum ada belanjaan',
  capEmak: 'Isi keranjang lalu bayar. Barang dan harganya contoh, hanya untuk halaman ini.',
  payBill: 'Bayar tagihan', incoming: 'Pembayaran masuk', amount: 'Jumlah tagihan',
  capKrypto: 'Geser jumlahnya dan kodenya ikut berubah. Pembayarannya contoh, dan kodenya hanya gambar.',
  round: (n, of) => `Petunjuk ${n} dari ${of}`, guess: 'Tebak', nextClue: 'Petunjuk lain',
  place: 'Di mana ini?', result: (km, name) => `${km} km dari ${name}.`,
  capShare: 'Ketuk peta untuk menaruh pin. Ini contoh kecil di halaman ini; game aslinya memakai Street View.',
  hello: 'Sapa aku',
  copy: 'Salin email', copied: 'Tersalin', copyFail: 'Tidak bisa menyalin',
  top: 'Kembali ke jalan',
  more: 'Lihat', pin: 'Pin kamu, geser dengan tombol panah',
};
const EN = {
  tagScroll: 'Founder building software products. Scroll down and the motorbike rides.',
  horn: 'Honk',
  idle: 'Every route is ready.', route: 'Route', up: 'up', down: 'down',
  sending: (n) => `Sending through route ${n}…`, failed: (n) => `Route ${n} is down, switching…`,
  done: (n) => `Delivered through route ${n}.`, allDown: 'Every route is down. Bring one back first.',
  paid: 'PAID', none: 'Nothing here yet', amount: 'Bill amount',
  round: (n, of) => `Clue ${n} of ${of}`, guess: 'Guess', nextClue: 'Next clue',
  place: 'Where is this?', result: (km, name) => `${km} km from ${name}.`,
  copied: 'Copied', copyFail: 'Could not copy',
  more: 'See', pin: 'Your pin, move it with the arrow keys',
};
document.querySelectorAll('[data-t]').forEach((el) => { EN[el.dataset.t] ??= el.textContent; });

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
// Animations follow the device setting, unless the visitor turned them on here.
const deviceCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const calm = deviceCalm && store.get('motion') !== 'on';
root.classList.toggle('moving', !calm);
$('tag').dataset.t = calm ? 'tag' : 'tagScroll';
$('motion').hidden = !calm;
$('motion').addEventListener('click', () => { store.set('motion', 'on'); location.reload(); });

let lang = store.get('lang') || (navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en');
const t = (key) => (lang === 'id' ? ID : EN)[key];

function applyLang() {
  root.lang = lang;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  const other = lang === 'id' ? 'en' : 'id';
  $('lang').textContent = other.toUpperCase();
  $('lang').lang = other;
  $('lang').setAttribute('aria-label', other === 'id' ? 'Ganti ke Bahasa Indonesia' : 'Switch to English');
  showStop();
  drawGate();
  drawGoods();
  drawReceipt();
  drawBill();
  drawGuess();
}
$('lang').addEventListener('click', () => {
  lang = lang === 'id' ? 'en' : 'id';
  store.set('lang', lang);
  applyLang();
});

/* ---------- The street: camera, motorbike, stops ---------- */
const H = 560;
const WORLD = 1860;
const STOPS = [
  { name: 'Octafy', id: 'octafy', from: 150, to: 450, x: 300 },
  { name: 'EmakPay', id: 'emakpay', from: 550, to: 1000, x: 770 },
  { name: 'Kryptoiz', id: 'kryptoiz', from: 1070, to: 1360, x: 1215 },
  { name: 'Sharelok', id: 'sharelok', from: 1450, to: 1820, x: 1600 },
];
const town = $('town');
const bike = { x: 300, target: 300, dir: 1, roll: 0, v: 0 };
const cam = { x: 0, w: WORLD };
let stop = 0;
let frame = 0;
let last = 0;

const camGoal = () => (cam.w >= WORLD ? (WORLD - cam.w) / 2 : clamp(bike.x - cam.w / 2, 0, WORLD - cam.w));

function drawTown() {
  town.setAttribute('viewBox', `${cam.x} 0 ${cam.w} ${H}`);
  $('bike').setAttribute('transform', `translate(${bike.x} 538)`);
  $('flip').setAttribute('transform', `scale(${bike.dir} 1)`);
  document.querySelectorAll('.wheel > g').forEach((w) => w.setAttribute('transform', `rotate(${bike.roll})`));
  placeSky();
  document.dispatchEvent(new CustomEvent('ride'));
}

function tick(now) {
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  const gap = bike.target - bike.x;
  const top = Math.min(1500, Math.abs(gap) * 3.6 + 25);
  bike.v = Math.min(top, bike.v + 2400 * dt);
  const step = Math.min(Math.abs(gap), bike.v * dt);
  bike.x += Math.sign(gap) * step;
  bike.roll += (step / 17) * (180 / Math.PI);
  cam.x += (camGoal() - cam.x) * Math.min(1, dt * 7);
  const arrived = Math.abs(bike.target - bike.x) < 0.5;
  if (arrived) bike.v = 0;
  if (arrived && Math.abs(camGoal() - cam.x) < 0.5) {
    cam.x = camGoal();
    frame = 0;
  } else {
    frame = requestAnimationFrame(tick);
  }
  drawTown();
}

function rideTo(x) {
  bike.target = clamp(x, 60, WORLD - 60);
  if (Math.abs(bike.target - bike.x) > 1) bike.dir = bike.target > bike.x ? 1 : -1;
  if (calm) {
    bike.x = bike.target;
    cam.x = camGoal();
    drawTown();
  } else if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

function showStop() {
  const s = STOPS[stop];
  $('now').firstElementChild.textContent = t(s.id);
  const link = $('now').lastElementChild;
  link.href = `#${s.id}`;
  link.textContent = `${t('more')} ${s.name}`;
  document.querySelectorAll('#stops button').forEach((b, i) => b.setAttribute('aria-pressed', i === stop));
}

// motion.js replaces this so that choosing a stop scrolls to it.
let goStop = (i) => {
  stop = i;
  showStop();
  rideTo(STOPS[i].x);
};

$('stops').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) goStop(Number(b.dataset.i));
});
town.addEventListener('click', (e) => {
  if (e.target.closest('#cat, #bike, [data-tap=coin]')) return;
  const box = town.getBoundingClientRect();
  const x = cam.x + ((e.clientX - box.left) / box.width) * cam.w;
  const i = STOPS.findIndex((s) => x >= s.from && x <= s.to);
  if (i >= 0) goStop(i);
  else rideTo(x);
});

new ResizeObserver(() => {
  const box = town.getBoundingClientRect();
  if (!box.height) return;
  cam.w = (H * box.width) / box.height;
  if (!frame) cam.x = camGoal();
  drawTown();
}).observe(town);

/* ---------- Time of day ---------- */
// hour, sky top, sky bottom, night amount
const SKY = [
  [0, [6, 28, 42], [15, 84, 104], 1],
  [4.6, [6, 28, 42], [15, 84, 104], 1],
  [5.8, [255, 160, 140], [255, 226, 178], 0.25],
  [6.6, [255, 208, 160], [255, 240, 214], 0.1],
  [7.5, [79, 192, 214], [211, 243, 234], 0],
  [16, [79, 192, 214], [211, 243, 234], 0],
  [17.6, [255, 138, 92], [255, 216, 150], 0.1],
  [18.6, [126, 40, 66], [240, 112, 82], 0.7],
  [19.6, [6, 28, 42], [15, 84, 104], 1],
  [24, [6, 28, 42], [15, 84, 104], 1],
];
const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
const luminance = (rgb) => rgb.reduce((sum, v, i) => {
  const c = v / 255;
  return sum + (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i];
}, 0);
let hour = 9;

function setTime(minutes) {
  hour = minutes / 60;
  const i = SKY.findIndex((k, n) => hour >= k[0] && hour < SKY[n + 1][0]);
  const [a, b] = [SKY[i], SKY[i + 1]];
  const f = (hour - a[0]) / (b[0] - a[0]);
  const top = mix(a[1], b[1], f);
  const low = mix(a[2], b[2], f);
  const night = a[3] + (b[3] - a[3]) * f;
  // Pick whichever text colour contrasts more with the sky behind the headline.
  const l = luminance(mix(top, low, 0.3));
  const light = 1.05 / (l + 0.05) > (l + 0.05) / 0.068;
  const vars = {
    '--sky1': `rgb(${top})`, '--sky2': `rgb(${low})`, '--night': night.toFixed(3),
    '--n': `${(night * 52).toFixed(1)}%`, '--on-sky': light ? '#fff' : '#14262b',
  };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  document.querySelector('meta[name=theme-color]').content = `rgb(${top})`;
  const label = `${String(Math.floor(hour)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  $('clock').textContent = label;
  $('time').setAttribute('aria-valuetext', label);
  placeSky();
}

function placeSky() {
  const arc = (f) => `translate(${cam.x + cam.w * (0.08 + 0.84 * f)} ${370 - 290 * Math.sin(Math.PI * f)})`;
  const day = (hour - 5.4) / 13.2;
  const dark = ((hour + 24 - 18.4) % 24) / 11.2;
  $('sun').style.display = day > 0 && day < 1 ? '' : 'none';
  $('moon').style.display = dark < 1 ? '' : 'none';
  $('sun').setAttribute('transform', arc(clamp(day, 0, 1)));
  $('moon').setAttribute('transform', arc(clamp(dark, 0, 1)));
}

for (let i = 0; i < 120; i++) {
  const s = svgEl('circle');
  s.setAttribute('cx', ((i * 397) % 3500) - 1000);
  s.setAttribute('cy', (i * 151) % 330);
  s.setAttribute('r', 1.2 + (i % 4) * 0.6);
  $('stars').append(s);
}
$('time').addEventListener('input', (e) => setTime(Number(e.target.value)));

// Open at the visitor's own time of day.
const clockNow = new Date();
$('time').value = clockNow.getHours() * 60 + clockNow.getMinutes();

/* ---------- Octafy: one gateway, eight routes, failover ---------- */
const gate = $('gate');
const at = (i, r) => { const a = (i * Math.PI) / 4 - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; };
const octagon = (r) => `M${Array.from({ length: 8 }, (_, i) => {
  const a = ((i + 0.5) * Math.PI) / 4;
  return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
}).join('L')}Z`;
const routes = Array.from({ length: 8 }, (_, i) => ({ up: i !== 1 }));
let nextRoute = 1; // start at the route that is down, to show the switch
let sending = false;
let delivered = -1;
let logText = () => t('idle');

gate.innerHTML = `${routes.map((_, i) => `<path class="spoke" d="M0 0L${at(i, 160).join(' ')}"/>`).join('')}
  <path class="hub" d="${octagon(66)}"/><path class="key" d="M-8 0a13 13 0 1 1-26 0 13 13 0 0 1 26 0H34V14M18 0V11"/>
  ${routes.map((_, i) => `<g class="node" tabindex="0" role="button" transform="translate(${at(i, 166).join(' ')})"><path d="${octagon(40)}"/><text y="9">${i + 1}</text></g>`).join('')}
  <circle class="req" r="12" visibility="hidden"/>`;
const nodes = [...gate.querySelectorAll('.node')];
const spokes = [...gate.querySelectorAll('.spoke')];
const req = gate.querySelector('.req');

function drawGate() {
  routes.forEach((r, i) => {
    nodes[i].classList.toggle('off', !r.up);
    nodes[i].classList.toggle('ok', i === delivered);
    spokes[i].classList.toggle('off', !r.up);
    nodes[i].setAttribute('aria-pressed', r.up);
    nodes[i].setAttribute('aria-label', `${t('route')} ${i + 1}, ${t(r.up ? 'up' : 'down')}`);
  });
  $('log').textContent = logText();
}
const say = (fn) => { logText = fn; drawGate(); };

nodes.forEach((n, i) => {
  const toggle = () => {
    routes[i].up = !routes[i].up;
    if (delivered === i) delivered = -1;
    drawGate();
  };
  n.addEventListener('click', toggle);
  n.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
  });
});

// Moves the request dot along a spoke, between two distances from the hub.
const travel = (i, from, to) => new Promise((done) => {
  const start = performance.now();
  const length = calm ? 0 : 420;
  const step = (now) => {
    const f = length ? clamp((now - start) / length, 0, 1) : 1;
    const [x, y] = at(i, from + (to - from) * f);
    req.setAttribute('cx', x);
    req.setAttribute('cy', y);
    if (f < 1) requestAnimationFrame(step);
    else done();
  };
  requestAnimationFrame(step);
});

$('send').addEventListener('click', async () => {
  if (sending) return;
  sending = true;
  delivered = -1;
  let landed = false;
  for (let tries = 0; tries < 8 && !landed; tries++) {
    const i = nextRoute;
    nextRoute = (nextRoute + 1) % 8;
    say(() => t('sending')(i + 1));
    req.setAttribute('visibility', 'visible');
    await travel(i, 30, 122);
    if (routes[i].up) {
      delivered = i;
      landed = true;
      say(() => t('done')(i + 1));
    } else {
      say(() => t('failed')(i + 1));
      await travel(i, 122, 30);
    }
  }
  if (!landed) say(() => t('allDown'));
  req.setAttribute('visibility', 'hidden');
  sending = false;
});

/* ---------- EmakPay: the stall ---------- */
const GOODS = [
  { id: 'Diamond', en: 'Diamonds', price: 20000, art: '<path fill="#2b8fae" d="M16 10h32l12 16-28 32L4 26Z"/><path fill="#7fd3e3" d="M16 10l6 16H4ZM48 10L42 26h18ZM22 26h20L32 58Z"/><path fill="#c9f0f5" d="M16 10h32l-6 16H22Z"/>' },
  { id: 'Koin game', en: 'Game coins', price: 10000, art: '<ellipse cx="32" cy="46" rx="24" ry="11" fill="#b9701d"/><ellipse cx="32" cy="40" rx="24" ry="11" fill="#ffc533"/><ellipse cx="32" cy="32" rx="24" ry="11" fill="#b9701d"/><ellipse cx="32" cy="26" rx="24" ry="11" fill="#ffc533"/><ellipse cx="32" cy="26" rx="15" ry="6" fill="#ffe08a"/>' },
  { id: 'Kristal', en: 'Crystals', price: 15000, art: '<path fill="#d63f77" d="M32 4l14 18-6 38H24l-6-38Z"/><path fill="#ff9dbb" d="M32 4v56h-8l-6-38Z"/><path fill="#b02c5d" d="M46 34l12 8-6 18H40ZM18 34L6 42l6 18h12Z"/>' },
  { id: 'Voucher', en: 'Voucher', price: 50000, art: '<path fill="#17805f" d="M4 16h56v11a6 6 0 0 0 0 12v11H4V39a6 6 0 0 0 0-12Z"/><path d="M42 18v30" stroke="#fff6e6" stroke-width="3" stroke-dasharray="4 4"/><path fill="#ffc533" d="M23 22l3.500 7 7.500 1-5.500 5 1.500 8-7-4-7 4 1.500-8-5.500-5 7.500-1Z"/>' },
  { id: 'Skin', en: 'Skin', price: 35000, art: '<path fill="#ee5a40" d="M22 8h20l16 12-8 13-6-4v28H20V29l-6 4-8-13Z"/><path fill="#c8402a" d="M36 57V8h6l16 12-8 13-6-4v28Z"/><path fill="#ffe08a" d="M34 24l-10 14h7l-3 11 11-15h-7Z"/>' },
  { id: 'Tiket musim', en: 'Season pass', price: 45000, art: '<path fill="#14262b" d="M14 6h36v52L32 47 14 58Z"/><path fill="#ffc533" d="M20 34V19l7 6 5-9 5 9 7-6v15Z"/>' },
];
const rupiah = (n) => `Rp${n.toLocaleString('id-ID')}`;
const basket = [1, 2, 0, 0, 0, 0];

function drawGoods() {
  $('goods').innerHTML = GOODS.map((g, i) => `<button type="button" data-i="${i}"><svg viewBox="0 0 64 64" aria-hidden="true">${g.art}</svg>${g[lang]}<small>${rupiah(g.price)}</small></button>`).join('');
}
function drawReceipt() {
  const total = basket.reduce((sum, n, i) => sum + n * GOODS[i].price, 0);
  $('lines').innerHTML = basket.map((n, i) => (n ? `<li><span>${n} × ${GOODS[i][lang]}</span><span>${rupiah(n * GOODS[i].price)}</span></li>` : '')).join('') || `<li>${t('none')}</li>`;
  $('total').textContent = rupiah(total);
  if ($('stamp').classList.contains('show')) $('stamp').textContent = t('paid');
}
function unstamp() {
  $('stamp').classList.remove('show');
  $('stamp').textContent = '';
}
$('goods').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  // A new item after paying starts a new receipt.
  if ($('stamp').classList.contains('show')) { basket.fill(0); unstamp(); }
  basket[b.dataset.i] = Math.min(99, basket[b.dataset.i] + 1);
  drawReceipt();
});
$('pay').addEventListener('click', () => {
  if (!basket.some(Boolean)) return;
  $('stamp').textContent = t('paid');
  $('stamp').classList.add('show');
});
$('empty').addEventListener('click', () => { basket.fill(0); unstamp(); drawReceipt(); });

/* ---------- Kryptoiz: a bill whose code follows its amount ---------- */
const bill = { method: 'QRIS', step: 10 };
const payments = [{ method: 'USDC', step: 12 }, { method: 'QRIS', step: 17 }];
const money = (p) => (p.method === 'QRIS' ? rupiah(p.step * 5000) : `${p.step * 5} ${p.method}`);

// A QR-like drawing. It has no format data, so a scanner reads nothing from it.
function drawCode() {
  let seed = bill.step * 7919 + bill.method.charCodeAt(3) * 104729;
  const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let d = '';
  for (let y = 0; y < 21; y++) {
    for (let x = 0; x < 21; x++) {
      const corner = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
      if (random() < 0.48 && !corner) d += `M${x} ${y}h1v1h-1Z`;
    }
  }
  for (const [x, y] of [[0, 0], [14, 0], [0, 14]]) d += `M${x} ${y}h7v7h-7ZM${x + 1} ${y + 1}v5h5v-5ZM${x + 2} ${y + 2}h3v3h-3Z`;
  $('qr').innerHTML = `<path d="${d}"/>`;
}
function drawBill() {
  drawCode();
  $('amount').textContent = money(bill);
  $('amt').setAttribute('aria-label', t('amount'));
  $('amt').setAttribute('aria-valuetext', money(bill));
  document.querySelectorAll('#seg button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === bill.method));
  $('inbox').innerHTML = payments.map((p) => `<li class="${p.fresh ? 'new' : ''}"><span>${p.method}</span><b>${money(p)}</b></li>`).join('');
}
$('amt').addEventListener('input', (e) => { bill.step = Number(e.target.value); drawBill(); });
$('seg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { bill.method = b.dataset.m; drawBill(); }
});
$('settle').addEventListener('click', () => {
  payments.forEach((p) => { p.fresh = false; });
  payments.unshift({ ...bill, fresh: true });
  payments.length = Math.min(payments.length, 6);
  drawBill();
});

/* ---------- Sharelok: guess the place on a map of Indonesia ---------- */
// The map is equirectangular: 14 units per degree, from 94°E and 7°N.
const project = (lat, lon) => ({ x: (lon - 94) * 14, y: (7 - lat) * 14 });
const CLUES = [
  { name: 'Padang', lat: -0.95, lon: 100.35, id: 'Papan di depan kantor desa bertuliskan “Kantor Wali Nagari”.', en: 'The village office sign says “Kantor Wali Nagari”.' },
  { name: 'Yogyakarta', lat: -7.8, lon: 110.37, id: 'Semua motor yang lewat berplat AB.', en: 'Every passing motorbike has an AB number plate.' },
  { name: 'Denpasar', lat: -8.65, lon: 115.22, id: 'Mobil berplat DK parkir di depan pura.', en: 'A car with a DK plate is parked by a Hindu temple.' },
  { name: 'Banda Aceh', lat: 5.55, lon: 95.32, id: 'Becak motor berplat BL menunggu di depan masjid.', en: 'A motor rickshaw with a BL plate waits by a mosque.' },
  { name: 'Makassar', lat: -5.15, lon: 119.42, id: 'Warung coto dengan motor berplat DD di depannya.', en: 'A coto soup stall with DD-plated motorbikes outside.' },
];
const pin = { x: 330, y: 130 };
const map = $('map');
let clue = 0;
let distance = null;

function drawGuess() {
  const c = CLUES[clue];
  const goal = project(c.lat, c.lon);
  const shown = distance !== null;
  $('round').textContent = t('round')(clue + 1, CLUES.length);
  $('clue').textContent = c[lang];
  $('guess').textContent = t(shown ? 'nextClue' : 'guess');
  $('result').textContent = shown ? t('result')(distance.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US'), c.name) : t('place');
  $('me').setAttribute('transform', `translate(${pin.x} ${pin.y})`);
  $('me').setAttribute('aria-label', t('pin'));
  $('goal').setAttribute('transform', `translate(${goal.x} ${goal.y})`);
  $('goal').style.display = shown ? '' : 'none';
  $('route').setAttribute('d', shown ? `M${pin.x} ${pin.y}L${goal.x} ${goal.y}` : '');
}
function movePin(x, y) {
  if (distance !== null) return;
  pin.x = clamp(x, 6, 666);
  pin.y = clamp(y, 10, 260);
  drawGuess();
}
function kilometres(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
$('guess').addEventListener('click', () => {
  if (distance === null) {
    distance = Math.round(kilometres({ lat: 7 - pin.y / 14, lon: 94 + pin.x / 14 }, CLUES[clue]));
  } else {
    distance = null;
    clue = (clue + 1) % CLUES.length;
  }
  drawGuess();
});
const mapPoint = (e) => {
  const box = map.getBoundingClientRect();
  return { x: ((e.clientX - box.left) / box.width) * 672, y: ((e.clientY - box.top) / box.height) * 266 };
};
let grab = null;
$('me').addEventListener('pointerdown', (e) => {
  const p = mapPoint(e);
  grab = { dx: pin.x - p.x, dy: pin.y - p.y };
  $('me').setPointerCapture(e.pointerId);
});
$('me').addEventListener('pointermove', (e) => {
  if (!grab) return;
  const p = mapPoint(e);
  movePin(p.x + grab.dx, p.y + grab.dy);
});
for (const type of ['pointerup', 'pointercancel']) $('me').addEventListener(type, () => { grab = null; });
map.addEventListener('click', (e) => {
  if (e.target.closest('#me')) return;
  const p = mapPoint(e);
  movePin(p.x, p.y);
});
$('me').addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
  if (!d) return;
  e.preventDefault();
  movePin(pin.x + d[0], pin.y + d[1]);
});

/* ---------- Contact ---------- */
let copyTimer = 0;
$('copy').addEventListener('click', async () => {
  let key = 'copied';
  try { await navigator.clipboard.writeText('hello@octafy.ai'); } catch { key = 'copyFail'; }
  $('copy').textContent = t(key);
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { $('copy').textContent = t('copy'); }, 2000);
});

setTime(Number($('time').value));
applyLang();
