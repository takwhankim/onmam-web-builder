'use strict';
// 직접 올리는 글이 함께 쓰는 연장: 이 기기에 저장하기, 사진 줄이기, 금액과 날짜 읽기. 어디로도 보내지 않는다.
window.PostKit = (() => {
  const {SIDO, LIMIT} = window.PostData;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  // 저장: 브라우저의 IndexedDB. 막힌 곳(비공개 창 등)에서는 화면이 열려 있는 동안만 기억한다.
  const memory = new Map();
  let opened = null;
  const db = () => opened ??= new Promise((ok, no) => {
    const r = indexedDB.open('onmam-post', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('keep');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const tx = async (mode, run) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('keep', mode), r = run(t.objectStore('keep')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
  const outside = window.PV?.keep;
  const store = {
    lasting:true,
    async get(k) { if (outside) return outside.get(k); try { return await tx('readonly', s => s.get(k)); } catch { this.lasting = false; return memory.get(k); } },
    async set(k, v) { if (outside) return outside.set(k, v); try { await tx('readwrite', s => s.put(v, k)); } catch { this.lasting = false; memory.set(k, v); } },
    async del(k) { if (outside) return outside.set(k, undefined); try { await tx('readwrite', s => s.delete(k)); } catch { memory.delete(k); } },
  };
  const posts = {
    async ids() { return (await store.get('posts')) || []; },
    async get(id) { return store.get('post:' + id); },
    async all() { return (await Promise.all((await this.ids()).map(id => this.get(id)))).filter(Boolean); },
    async put(p) { await store.set('post:' + p.id, p); const ids = await this.ids(); if (!ids.includes(p.id)) await store.set('posts', [p.id, ...ids]); },
    async drop(id) { await store.set('posts', (await this.ids()).filter(x => x !== id)); await store.del('post:' + id); },
  };

  // 날짜: 서울 시각의 오늘
  const p2 = n => String(n).padStart(2, '0');
  const today = () => new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
  const plus = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const week = iso => '일월화수목금토'[new Date(iso + 'T00:00:00Z').getUTCDay()];
  const day = (iso, year) => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return `${year || y !== Number(today().slice(0, 4)) ? y + '년 ' : ''}${m}월 ${d}일(${week(iso)})`; };
  const gap = iso => Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400000);
  const clock = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ' ' + m + '분' : ''}`; };
  const when = ms => { const d = new Date(ms), f = new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul', month:'long', day:'numeric', hour:'numeric', minute:'2-digit'}); return f.format(d); };

  // 금액: 만 원 단위의 수를 "9억 8,000만 원"으로 읽는다
  const num = n => Number(n).toLocaleString('ko-KR');
  const won = n => { n = Math.round(Number(n)); if (!(n > 0)) return n === 0 ? '0원' : ''; const e = Math.floor(n / 10000), r = n % 10000; return (e ? num(e) + '억' : '') + (e && r ? ' ' : '') + (r ? num(r) + '만' : '') + ' 원'; };
  const cash = n => { n = Math.round(Number(n)); if (!(n > 0)) return ''; return n % 10000 === 0 ? won(n / 10000) : num(n) + '원'; };
  const PY = 3.305785;
  const py = m => Math.round(Number(m) / PY * 10) / 10, m2 = p => Math.round(Number(p) * PY * 10) / 10;
  const size = m => m ? `${num(m)}㎡ (약 ${num(Math.round(py(m)))}평)` : '';
  const phone = s => {
    const d = String(s).replace(/\D/g, '').slice(0, 11);
    if (d.startsWith('02')) return d.replace(/^(02)(\d{0,4}?)(\d{0,4})$/, (_, a, b, c) => [a, b, c].filter(Boolean).join('-'));
    if (d.length < 4) return d;
    if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3);
    return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
  };
  const sido = name => SIDO.find(s => s.name === name);
  const place = p => p.region_sido ? [sido(p.region_sido)?.short, p.region_sigungu].filter(Boolean).join(' ') : '';
  // 매물 주소는 언제나 동·읍·면·리까지만 보인다
  const shownAddress = p => {
    if (!p.address) return '';
    if (p.type !== 'sale') return p.address;
    const m = p.address.match(/^.*?[가-힣0-9]+(?:동|읍|면|리|가)(?=\s|$)/);
    return m ? m[0] : '';
  };

  // 사진: 긴 쪽 1920으로 줄이고 다시 그린다. 다시 그리면 찍은 위치 같은 숨은 정보가 남지 않는다.
  async function decode(file) {
    try { return await createImageBitmap(file, {imageOrientation:'from-image'}); }
    catch {
      const url = URL.createObjectURL(file);
      try { const im = new Image(); im.src = url; await im.decode(); return im; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
    }
  }
  const wide = b => b.width || b.naturalWidth, tall = b => b.height || b.naturalHeight;
  function draw(bmp, side, turn = 0) {
    const w = wide(bmp), h = tall(bmp), k = Math.min(1, side / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), c = document.createElement('canvas');
    [c.width, c.height] = turn % 2 ? [H, W] : [W, H];
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2); x.rotate(turn * Math.PI / 2); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, -W / 2, -H / 2, W, H);
    return c;
  }
  const blob = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('그림을 만들지 못함')), 'image/jpeg', q));
  let serial = 0;
  async function photo(file, turn = 0) {
    const bmp = await decode(file), big = draw(bmp, LIMIT.photoSide, turn);
    const out = {id:'p' + Date.now().toString(36) + (serial++), blob:await blob(big, .84), thumb:await blob(draw(bmp, LIMIT.thumbSide, turn), .8), w:big.width, h:big.height, caption:''};
    bmp.close?.();
    return out;
  }
  // 영상: 길이와 크기를 재고 첫 장면을 그림으로 남긴다
  async function video(file) {
    const url = URL.createObjectURL(file), v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    try {
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('열 수 없음')); setTimeout(() => no(new Error('너무 오래 걸림')), 15000); });
      // 녹화한 그대로인 영상은 길이가 적혀 있지 않기도 하다. 끝으로 보내면 길이가 나온다.
      if (!Number.isFinite(v.duration)) { v.currentTime = 1e7; await new Promise(ok => { v.ontimeupdate = () => { if (Number.isFinite(v.duration)) ok(); }; setTimeout(ok, 3000); }); }
      const seconds = Number.isFinite(v.duration) ? v.duration : 0;
      let cover = null;
      try { v.currentTime = Math.min(.5, seconds / 4); await new Promise(ok => { v.onseeked = ok; setTimeout(ok, 3000); }); const c = document.createElement('canvas'), k = Math.min(1, 960 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); cover = await blob(c, .8); } catch { /* 첫 장면이 없어도 올릴 수 있다 */ }
      return {kind:'file', blob:file, name:file.name, bytes:file.size, seconds, cover};
    } finally { v.removeAttribute('src'); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  const youtube = s => { const m = String(s).trim().match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/); return m ? m[1] : ''; };
  const urls = new WeakMap();
  const url = b => { if (!b) return ''; if (!urls.has(b)) urls.set(b, URL.createObjectURL(b)); return urls.get(b); };

  // 글 비밀번호는 그대로 두지 않고 섞어서 저장한다
  async function lock(id, word) {
    const text = 'onmam|' + id + '|' + word;
    if (!crypto.subtle) { let h = 5381; for (const c of text) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return 'x' + h.toString(16); }
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // 보내기: 휴대폰은 카카오톡 등이 나오는 창을, 없으면 주소 복사를 쓴다
  async function share(title, link) {
    if (navigator.share) { try { await navigator.share({title, url:link}); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'closed'; } }
    return copy(link);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return 'copied'; } catch { return 'failed'; }
  }
  return {esc, store, posts, today, plus, day, week, gap, clock, when, num, won, cash, py, m2, size, phone, place, sido, shownAddress, photo, video, youtube, url, lock, share, copy, p2};
})();
