(() => {
  'use strict';

  /* ---- Car artwork into each slot ---- */
  const tpl = document.getElementById('car-tpl');
  document.querySelectorAll('[data-car]').forEach((slot) => {
    slot.appendChild(tpl.content.cloneNode(true));
  });

  /* ---- Hero scene: the car glides in and parks; scrolling drives it away ----
     Everything is derived from one position value, so the wheels turn exactly as far
     as the car travels, the body pitches with acceleration, and nothing ever "cuts". */
  const drive = document.getElementById('drive');
  const rig = document.getElementById('rig');
  if (drive && rig) {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stage = drive.querySelector('.drive__stage');
    const cam = document.getElementById('scene-cam');
    const word = document.getElementById('scene-word');
    const city = drive.querySelector('.scene__city');
    const copy = document.getElementById('hero-copy');
    const beat = document.getElementById('hero-beat');
    const beam = document.getElementById('rig-beam');
    const trails = [document.getElementById('rig-trail'), document.getElementById('rig-trail-2')];
    const shell = rig.querySelector('.car__shell');
    const spins = rig.querySelectorAll('.wheel__spin');
    const blurs = rig.querySelectorAll('.wheel__blur');
    const sheen = rig.querySelector('.car__sheen');

    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
    const easeInCubic = (t) => t * t * t;
    const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const damp = (cur, target, tau, dt) => cur + (target - cur) * (1 - Math.exp(-dt / tau));

    const DELAY = 0.35; // s before the car appears
    const ARRIVE = 3.0; // s to glide in and brake
    const SHEEN = 1.3; // s for the light sweep once parked

    let W = 0, carW = 0, rPx = 1, parkX = 0, startX = 0, exitX = 0, scrollLen = 1, driveTop = 0;
    const measure = () => {
      W = window.innerWidth;
      carW = rig.offsetWidth;
      rPx = Math.max(1, (carW * 39) / 620); // tyre radius in px
      parkX = W >= 960 ? W * 0.06 : 0;
      startX = -(W / 2 + carW / 2 + 80);
      exitX = W / 2 + carW / 2 + 160;
      scrollLen = Math.max(1, drive.offsetHeight - stage.offsetHeight);
      driveTop = drive.getBoundingClientRect().top + window.scrollY;
    };

    let x = startX, lastX = null, v = 0, lastV = 0, pitch = 0, pitchVel = 0, angle = 0, pS = 0;
    let t0 = null, last = null, running = false, visible = true;

    const render = () => {
      rig.style.transform = `translate3d(${(x - carW / 2).toFixed(2)}px,0,0)`;
      const deg = (angle * 180) / Math.PI;
      spins.forEach((s) => { s.style.transform = `rotate(${deg.toFixed(2)}deg)`; });
      const omega = Math.abs(v) / rPx;
      const blur = clamp((omega - 6) / 28, 0, 0.8);
      blurs.forEach((b) => b.setAttribute('opacity', blur.toFixed(3)));
      shell.style.transform = `translateY(${(Math.abs(pitch) * 0.6).toFixed(2)}px) rotate(${pitch.toFixed(3)}deg)`;
      const tr = clamp((v - 250) / 1600);
      trails[0].style.transform = `scaleX(${tr.toFixed(3)})`;
      trails[0].style.opacity = tr.toFixed(3);
      trails[1].style.transform = `scaleX(${(tr * 0.8).toFixed(3)})`;
      trails[1].style.opacity = (tr * 0.8).toFixed(3);

      const fade = 1 - clamp(pS / 0.32);
      copy.style.opacity = fade.toFixed(3);
      copy.style.transform = `translate3d(0,${(-pS * 90).toFixed(1)}px,0)`;
      copy.style.visibility = fade < 0.02 ? 'hidden' : '';
      const b = easeInOut(clamp((pS - 0.48) / 0.26));
      beat.style.opacity = b.toFixed(3);
      beat.style.transform = `translate3d(0,${((1 - b) * 28).toFixed(1)}px,0)`;
      cam.style.transform = `scale(${(1 + pS * 0.05).toFixed(4)})`;
      word.style.transform = `translate3d(${(-pS * W * 0.07).toFixed(1)}px,0,0)`;
      city.style.transform = `translate3d(${(-pS * W * 0.03).toFixed(1)}px,0,0)`;
    };

    const frame = (now) => {
      if (t0 === null) { t0 = now; last = now; }
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const time = (now - t0) / 1000;

      // 1. arrival (time-based, ends at ~3.4 s)
      const arrive = easeOutCubic(clamp((time - DELAY) / ARRIVE));
      const baseX = startX + (parkX - startX) * arrive;

      // 2. scroll drive-off (user-controlled, smoothed so wheel-steps feel like a dolly)
      const p = clamp((window.scrollY - driveTop) / scrollLen);
      pS = damp(pS, p, 0.11, dt);
      if (Math.abs(pS - p) < 0.0002) pS = p;
      const driveX = (exitX - parkX) * easeInCubic(clamp(pS / 0.78));

      x = baseX + driveX;
      const dx = lastX === null ? 0 : x - lastX;
      lastX = x;
      angle += dx / rPx;
      v = damp(v, dx / dt, 0.06, dt);
      const a = (v - lastV) / dt;
      lastV = v;

      // body pitch: nose dips when braking, lifts when pulling away; a soft spring settles it
      const target = clamp(-a * 0.0016, -1.6, 1.6);
      pitchVel += (140 * (target - pitch) - 15 * pitchVel) * dt;
      pitch += pitchVel * dt;

      // headlights fade up, then a single light sweep across the paint once parked
      beam.style.opacity = clamp((time - 0.1) / 0.5).toFixed(3);
      const s = easeInOut(clamp((time - DELAY - ARRIVE + 0.15) / SHEEN));
      sheen.setAttribute('transform', `translate(${(-120 + s * 840).toFixed(1)} 0) skewX(-18)`);

      render();
      if (visible) requestAnimationFrame(frame); else running = false;
    };

    const start = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

    measure();
    if (reduce) {
      x = parkX;
      render();
      window.addEventListener('resize', () => { measure(); x = parkX; render(); });
    } else {
      x = startX;
      render();
      start();
      window.addEventListener('resize', measure);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          visible = entries[0].isIntersecting;
          if (visible) start();
        }).observe(drive);
      }
      // keyboard users tabbing into the hero links get the hero back in view
      copy.addEventListener('focusin', () => {
        if (window.scrollY > driveTop + 10) window.scrollTo({ top: driveTop, behavior: 'auto' });
      });
    }
  }
  /* ---- Request form ----
     LIVE SITE: set FORM_ENDPOINT to the form service's address (e.g. a Formspree form URL,
     or the host's form handler) and every request is emailed straight to the owner at
     auto@tatevikenterprises.com — the visitor never leaves the page.
     PREVIEW (empty endpoint): falls back to opening a pre-filled email in the visitor's app. */
  const FORM_ENDPOINT = 'https://formsubmit.co/ajax/auto@tatevikenterprises.com';
  const form = document.getElementById('request-form');
  if (!form) return;
  const status = document.getElementById('form-status');
  const TO = 'auto@tatevikenterprises.com';

  const fields = [
    { id: 'f-name', err: 'e-name', check: (v) => (v.trim().length > 1 ? '' : 'Enter your name so we know who to reply to.') },
    { id: 'f-phone', err: 'e-phone', check: (v) => (v.replace(/\D/g, '').length >= 10 ? '' : 'Enter a phone number with area code, e.g. (818) 555‑0100.') },
    { id: 'f-from', err: 'e-from', check: (v) => (v ? '' : 'Choose the day you want the car.') },
    {
      id: 'f-to', err: 'e-to', check: (v) => {
        if (!v) return 'Choose the day you’ll bring it back.';
        const from = document.getElementById('f-from').value;
        return from && v < from ? 'Pick a return date on or after the pickup date.' : '';
      },
    },
    { id: 'f-from-time', err: 'e-from-time', check: (v) => (!v ? 'Choose a pickup time.' : v < '09:00' || v > '20:00' ? 'Pick a time between 9 AM and 8 PM, when we’re open.' : '') },
    {
      id: 'f-to-time', err: 'e-to-time', check: (v) => {
        if (!v) return 'Choose a return time.';
        if (v < '09:00' || v > '20:00') return 'Pick a time between 9 AM and 8 PM, when we’re open.';
        const sameDay = document.getElementById('f-from').value === document.getElementById('f-to').value;
        const from = document.getElementById('f-from-time').value;
        return sameDay && from && v <= from ? 'Pick a return time after the pickup time.' : '';
      },
    },
  ];

  const setError = (f, msg) => {
    const input = document.getElementById(f.id);
    document.getElementById(f.err).textContent = msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  };

  fields.forEach((f) => {
    document.getElementById(f.id).addEventListener('blur', (e) => {
      if (e.target.value) setError(f, f.check(e.target.value));
    });
  });

  const fmt = new Intl.DateTimeFormat(navigator.language || 'en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const niceDate = (v) => {
    const [y, m, d] = v.split('-').map(Number);
    return fmt.format(new Date(y, m - 1, d));
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let firstBad = null;
    fields.forEach((f) => {
      const input = document.getElementById(f.id);
      const msg = f.check(input.value);
      setError(f, msg);
      if (msg && !firstBad) firstBad = input;
    });
    if (firstBad) {
      status.textContent = 'Please fix the highlighted fields.';
      firstBad.focus();
      return;
    }
    const data = new FormData(form);
    const timeFmt = new Intl.DateTimeFormat(navigator.language || 'en-US', { hour: 'numeric', minute: '2-digit' });
    const niceTime = (v) => { const [h, m] = v.split(':').map(Number); return timeFmt.format(new Date(2000, 0, 1, h, m)); };
    const pickup = `${niceDate(data.get('pickup'))}, ${niceTime(data.get('pickup_time'))}`;
    const ret = `${niceDate(data.get('return'))}, ${niceTime(data.get('return_time'))}`;
    const fieldsOut = {
      Name: data.get('name'),
      Phone: data.get('phone'),
      Pickup: pickup,
      Return: ret,
      'Pickup or delivery': data.get('handoff'),
      'Kind of car': data.get('car') || 'Not sure yet',
    };
    const subject = `Car request — ${data.get('name')} — ${pickup}`;

    if (!FORM_ENDPOINT) {
      const body = Object.entries(fieldsOut).map(([k, v]) => `${k}: ${v}`).join('\n');
      status.textContent = 'Opening your email app…';
      window.location.href = `mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      return;
    }

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    status.textContent = '';
    fetch(FORM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ _subject: subject, _template: 'table', _captcha: 'false', ...fieldsOut }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((res) => {
        if (res && String(res.success) === 'false') throw new Error(res.message || 'not sent');
        form.reset();
        status.textContent = 'Request sent. We’ll text you back to confirm.';
      })
      .catch(() => {
        status.textContent = 'That didn’t go through. Please try again, or text (747) 588‑2587.';
      })
      .finally(() => {
        btn.disabled = false;
        btn.textContent = 'Send Request';
      });
  });
})();