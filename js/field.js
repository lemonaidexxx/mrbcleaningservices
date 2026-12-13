// Field tools: device fingerprint, GPS, SHA-256, geotagged photo stamp, signature pad.
// The stamp follows the idea of GPS-camera apps: address, coordinates, accuracy, time with
// GMT offset, staff and job burned into the image, plus a SHA-256 hash kept with the record.
(function () {
  const cfg = window.MRB_CONFIG;

  async function deviceInfo() {
    const n = navigator;
    let id = localStorage.getItem('mrb_device_id');
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
      localStorage.setItem('mrb_device_id', id);
    }
    const info = {
      deviceId: id,
      userAgent: n.userAgent,
      platform: n.platform || '',
      language: n.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen: screen.width + 'x' + screen.height + ' @' + (window.devicePixelRatio || 1) + 'x',
      touchPoints: n.maxTouchPoints || 0,
      cpuCores: n.hardwareConcurrency || '',
      memoryGB: n.deviceMemory || '',
      online: n.onLine,
    };
    if (n.userAgentData) {
      info.mobile = n.userAgentData.mobile;
      try {
        const h = await n.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion', 'fullVersionList']);
        info.model = h.model || '';
        info.os = h.platform === 'Windows'
          ? (parseInt(h.platformVersion, 10) >= 13 ? 'Windows 11' : 'Windows 10')
          : ((h.platform || '') + ' ' + (h.platformVersion || '')).trim();
        info.browser = (h.fullVersionList || []).filter((b) => !/not|chromium/i.test(b.brand)).map((b) => b.brand + ' ' + b.version.split('.')[0]).join(', ');
      } catch (e) { /* not available */ }
    }
    if (!info.os) {
      const ua = n.userAgent;
      const m = ua.match(/Android [\d.]+|iPhone OS [\d_]+|iPad; CPU OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_]+|CrOS|Linux/);
      info.os = m ? m[0].replace(/_/g, '.') : '';
      if (!info.model) { const a = ua.match(/Android [\d.]+; ([^;)]+)/); info.model = a ? a[1].trim() : (/iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : ''); }
      if (!info.browser) { const b = ua.match(/(Edg|SamsungBrowser|CriOS|FxiOS|Firefox|Chrome|Version)\/(\d+)/); info.browser = b ? b[1].replace('Version', 'Safari').replace('Edg', 'Edge') + ' ' + b[2] : ''; }
    }
    info.summary = [info.model, info.os.trim(), info.browser].filter(Boolean).join(' · ') + ' · ID ' + id.slice(0, 8);
    return info;
  }

  function getPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('This device cannot share its location.'));
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), accuracy: Math.round(p.coords.accuracy),
          altitude: p.coords.altitude == null ? null : Math.round(p.coords.altitude), heading: p.coords.heading }),
        (e) => reject(new Error(e.code === 1 ? 'Location permission was denied. Allow location for this site and try again.' : 'Could not get your location. Move outside or near a window and try again.')),
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 }
      );
    });
  }

  async function locate() {
    const pos = await getPosition();
    try { pos.address = (await API.call('geocode', { lat: pos.lat, lng: pos.lng })).address || ''; } catch (e) { pos.address = ''; }
    return pos;
  }

  async function sha256(data) {
    const buf = data instanceof Blob ? await data.arrayBuffer() : new TextEncoder().encode(String(data));
    const h = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function blobToBase64(blob) {
    return new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
  }

  function timeWithOffset(d) {
    const off = -d.getTimezoneOffset();
    const sign = off >= 0 ? '+' : '-';
    const hh = String(Math.floor(Math.abs(off) / 60)).padStart(2, '0');
    const mm = String(Math.abs(off) % 60).padStart(2, '0');
    return d.toLocaleDateString(cfg.LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + ' ' +
      d.toLocaleTimeString(cfg.LOCALE, { hour12: false }) + ' GMT' + sign + hh + ':' + mm;
  }

  let logoImg = null;
  function loadLogo() {
    if (logoImg) return Promise.resolve(logoImg);
    return new Promise((res) => { const i = new Image(); i.onload = () => { logoImg = i; res(i); }; i.onerror = () => res(null); i.src = 'assets/logo.png'; });
  }

  async function loadImage(file) {
    if (window.createImageBitmap) {
      try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* fall back */ }
    }
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read that photo.')); i.src = URL.createObjectURL(file); });
  }


  // Live camera only. There is no file picker, so every geotagged photo is taken
  // right now, on this device. Resolves with a JPEG Blob, or null if cancelled.
  function camera(title) {
    return new Promise((resolve, reject) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        reject(new Error('This browser cannot open the camera. Open the app in Chrome or Safari on your phone.'));
        return;
      }
      let facing = 'environment', stream = null, done = false;
      const wrap = document.createElement('div');
      wrap.className = 'cam';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.setAttribute('aria-label', 'Camera');
      wrap.innerHTML = '<div class="cam-top"><strong></strong><small>Photos are taken with the camera only, then stamped with location and time.</small></div>' +
        '<div class="cam-view"><video playsinline autoplay muted></video><p class="cam-wait">Starting camera…</p></div>' +
        '<div class="cam-bar"><button type="button" class="btn ghost cam-cancel">Cancel</button>' +
        '<button type="button" class="cam-shoot" aria-label="Take photo"></button>' +
        '<button type="button" class="btn ghost cam-flip">Switch camera</button></div>';
      wrap.querySelector('.cam-top strong').textContent = title || 'Take photo';
      document.body.appendChild(wrap);
      const video = wrap.querySelector('video');
      const stop = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; };
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); finish(null); } };
      document.addEventListener('keydown', onKey, true);
      function finish(blob, err) {
        if (done) return;
        done = true; stop(); wrap.remove();
        document.removeEventListener('keydown', onKey, true);
        if (err) reject(err); else resolve(blob);
      }
      async function start() {
        stop();
        wrap.classList.remove('live');
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        } catch (e) {
          const blocked = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
          finish(null, new Error(blocked ? 'Camera access is blocked. Allow the camera for this site in your browser settings, then try again.' : 'No camera was found on this device. Use a phone or tablet with a camera.'));
          return;
        }
        if (done) { stop(); return; }
        video.srcObject = stream;
        try { await video.play(); } catch (e) { /* autoplay is muted, so this rarely fails */ }
        wrap.classList.add('live');
        try {
          const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
          wrap.querySelector('.cam-flip').hidden = cams.length < 2;
        } catch (e) { /* keep the switch button */ }
      }
      wrap.querySelector('.cam-cancel').onclick = () => finish(null);
      wrap.querySelector('.cam-flip').onclick = () => { facing = facing === 'environment' ? 'user' : 'environment'; start(); };
      wrap.querySelector('.cam-shoot').onclick = () => {
        if (!video.videoWidth) return;
        const c = document.createElement('canvas');
        c.width = video.videoWidth; c.height = video.videoHeight;
        c.getContext('2d').drawImage(video, 0, 0);
        c.toBlob((b) => finish(b), 'image/jpeg', 0.92);
      };
      start();
    });
  }

  // Draws the photo with a geotag bar along the bottom. Returns { blob, base64, sha256, dataUrl }.
  async function stampPhoto(file, m) {
    const img = await loadImage(file);
    const MAX = 1600;
    const scale = Math.min(1, MAX / Math.max(img.width, img.height));
    const W = Math.round(img.width * scale), Hh = Math.round(img.height * scale);
    const fs = Math.max(14, Math.round(W / 46));
    const pad = Math.round(fs * 0.8);
    const lines = [
      { t: cfg.BUSINESS.name + (m.jobLabel ? '  ·  ' + m.jobLabel : ''), bold: true },
      { t: m.address || 'Address unavailable' },
      { t: 'Lat ' + m.lat.toFixed(6) + '   Long ' + m.lng.toFixed(6) + '   ±' + m.accuracy + ' m' + (m.altitude != null ? '   Alt ' + m.altitude + ' m' : '') },
      { t: timeWithOffset(m.time) },
      { t: 'Staff: ' + m.staff + (m.caption ? '   ·   ' + m.caption : '') },
      { t: 'Device: ' + m.device, small: true },
    ];
    const lh = Math.round(fs * 1.35);
    const barH = pad * 2 + lh * lines.length;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = Hh + barH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, canvas.height);
    ctx.drawImage(img, 0, 0, W, Hh);
    ctx.fillStyle = '#0b3d6e';
    ctx.fillRect(0, Hh, W, barH);

    const logo = await loadLogo();
    let x = pad;
    if (logo) {
      const ls = barH - pad * 2;
      ctx.fillStyle = '#fff';
      roundRect(ctx, pad, Hh + pad, ls, ls, Math.round(ls * 0.12));
      ctx.fill();
      const k = Math.min((ls - 8) / logo.width, (ls - 8) / logo.height);
      ctx.drawImage(logo, pad + (ls - logo.width * k) / 2, Hh + pad + (ls - logo.height * k) / 2, logo.width * k, logo.height * k);
      x = pad * 2 + ls;
    }
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => {
      ctx.font = (l.bold ? '700 ' : '400 ') + (l.small ? Math.round(fs * 0.82) : fs) + 'px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      ctx.fillStyle = l.small ? '#bcd5ee' : '#fff';
      ctx.fillText(fit(ctx, l.t, W - x - pad), x, Hh + pad + i * lh);
    });

    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.86));
    return { blob, base64: await blobToBase64(blob), sha256: await sha256(blob), dataUrl: canvas.toDataURL('image/jpeg', 0.6) };
  }

  function fit(ctx, text, max) {
    if (ctx.measureText(text).width <= max) return text;
    let t = text;
    while (t.length > 4 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // Signature pad on a <canvas>. Returns { clear, isEmpty, toBase64 }.
  function signaturePad(canvas) {
    const ctx = canvas.getContext('2d');
    let drawing = false, empty = true, last = null;
    function size() {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = r.width * dpr; canvas.height = r.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1f33';
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, r.width, r.height);
      empty = true;
    }
    const pt = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.addEventListener('pointerdown', (e) => { drawing = true; last = pt(e); canvas.setPointerCapture(e.pointerId); e.preventDefault(); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pt(e);
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      last = p; empty = false; e.preventDefault();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => canvas.addEventListener(ev, () => { drawing = false; }));
    requestAnimationFrame(size);
    return {
      clear: size,
      isEmpty: () => empty,
      toBase64: () => canvas.toDataURL('image/png').split(',')[1],
    };
  }

  window.Field = { camera, deviceInfo, getPosition, locate, sha256, stampPhoto, signaturePad, timeWithOffset };
})();
