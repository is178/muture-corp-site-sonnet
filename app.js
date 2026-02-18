/* ============================================================
   muture — app.js
   - Scroll-triggered fade-in animations
   - Nav scroll behaviour
   - Hamburger menu
   - Organic blob canvas (WebGL-free, Canvas 2D)
   ============================================================ */

'use strict';

/* ---- Utility: debounce ---- */
function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}

/* ============================================================
   1. NAVIGATION
   ============================================================ */
(function initNav() {
  const nav       = document.getElementById('nav');
  const hamburger = document.getElementById('hamburger');
  const navLinks  = document.getElementById('navLinks');

  // Scroll → add .scrolled
  const onScroll = () => {
    if (window.scrollY > 40) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Hamburger toggle
  hamburger.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    hamburger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    hamburger.setAttribute('aria-label', isOpen ? 'メニューを閉じる' : 'メニューを開く');
  });

  // Close nav on link click (mobile)
  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      hamburger.setAttribute('aria-expanded', 'false');
    });
  });
})();


/* ============================================================
   2. SCROLL-TRIGGERED FADE-IN
   ============================================================ */
(function initFadeIn() {
  const targets = document.querySelectorAll('.fade-in');

  if (!targets.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          // Slight stagger per sibling index
          const siblings = Array.from(entry.target.parentElement.querySelectorAll('.fade-in'));
          const idx = siblings.indexOf(entry.target);
          const delay = Math.min(idx * 90, 360);
          entry.target.style.transitionDelay = delay + 'ms';
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: '0px 0px -60px 0px' }
  );

  targets.forEach(el => observer.observe(el));
})();


/* ============================================================
   3. HERO BLOB CANVAS
   Draws soft, animated organic blobs using Canvas 2D.
   No WebGL required — works everywhere.
   ============================================================ */
(function initBlobCanvas() {
  const canvas = document.getElementById('blobCanvas');
  if (!canvas) return;

  const ctx    = canvas.getContext('2d');
  let   width, height, raf;

  /* Blob configuration */
  const blobs = [
    {
      x: 0.55, y: 0.35,
      radius: 0.38,
      color1: 'rgba(200,170,255,0.55)',
      color2: 'rgba(124,92,252,0.12)',
      speed: 0.0006,
      offset: 0,
      numPoints: 8,
      amp: 0.18,
    },
    {
      x: 0.80, y: 0.60,
      radius: 0.26,
      color1: 'rgba(255,190,190,0.5)',
      color2: 'rgba(244,123,123,0.1)',
      speed: 0.0009,
      offset: 2.1,
      numPoints: 7,
      amp: 0.22,
    },
    {
      x: 0.40, y: 0.70,
      radius: 0.20,
      color1: 'rgba(180,220,255,0.45)',
      color2: 'rgba(123,184,244,0.08)',
      speed: 0.0007,
      offset: 4.3,
      numPoints: 6,
      amp: 0.20,
    },
  ];

  function resize() {
    const rect   = canvas.parentElement.getBoundingClientRect();
    width        = canvas.width  = rect.width;
    height       = canvas.height = rect.height;
  }

  /**
   * Returns a smooth closed spline through a set of control points.
   * Uses Catmull-Rom interpolation converted to cubic bezier.
   */
  function drawBlob(blob, t) {
    const cx = blob.x * width;
    const cy = blob.y * height;
    const r  = blob.radius * Math.min(width, height);
    const n  = blob.numPoints;

    // Generate perturbed control points
    const pts = [];
    for (let i = 0; i < n; i++) {
      const angle  = (i / n) * Math.PI * 2 - Math.PI / 2;
      // Two overlapping sin waves create the organic wobble
      const noise  =
        Math.sin(angle * 2.1 + t * blob.speed * 1000 + blob.offset) * 0.5 +
        Math.sin(angle * 3.7 + t * blob.speed * 700  + blob.offset + 1.2) * 0.35 +
        Math.sin(angle * 1.4 + t * blob.speed * 1300 + blob.offset + 2.4) * 0.15;
      const dist   = r * (1 + noise * blob.amp);
      pts.push({
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
      });
    }

    // Draw smooth closed curve using cubic bezier from Catmull-Rom
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      if (i === 0) ctx.moveTo(p1.x, p1.y);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
    ctx.closePath();

    // Radial gradient fill
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.2);
    grad.addColorStop(0, blob.color1);
    grad.addColorStop(1, blob.color2);

    ctx.fillStyle = grad;
    ctx.fill();
  }

  function render(t) {
    ctx.clearRect(0, 0, width, height);
    blobs.forEach(b => drawBlob(b, t));
    raf = requestAnimationFrame(render);
  }

  resize();
  window.addEventListener('resize', debounce(resize, 150));

  // Pause when off-screen for performance
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        raf = requestAnimationFrame(render);
      } else {
        cancelAnimationFrame(raf);
      }
    });
  });
  io.observe(canvas);
})();


/* ============================================================
   4. SMOOTH SCROLL (polyfill for Safari < 15.4)
   ============================================================ */
(function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const target = document.querySelector(this.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      const navH   = document.getElementById('nav').offsetHeight;
      const top    = target.getBoundingClientRect().top + window.scrollY - navH;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
})();


/* ============================================================
   5. CONTACT FORM (simple client-side feedback)
   ============================================================ */
(function initContactForm() {
  const form = document.querySelector('.contact__form');
  if (!form) return;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    btn.textContent = '送信中…';
    btn.disabled = true;

    // Simulate async (replace with real fetch to backend)
    setTimeout(() => {
      btn.textContent = '✓ 送信が完了しました';
      btn.style.background = '#3DBB91';
      form.reset();

      setTimeout(() => {
        btn.textContent = '送信する';
        btn.disabled = false;
        btn.style.background = '';
      }, 4000);
    }, 1200);
  });
})();


/* ============================================================
   6. ANEMONE SVG ANIMATION — tentacle wave via SMIL (CSS only fallback)
   Already handled by CSS keyframes in style.css.
   This block adds a JS-driven tilt to the fish on pointer move.
   ============================================================ */
(function initFishParallax() {
  const svg       = document.querySelector('.vision__svg');
  const fish      = document.querySelector('.clownfish');
  if (!svg || !fish) return;

  let targetX = 0, targetY = 0, curX = 0, curY = 0;
  let frameId;

  svg.addEventListener('pointermove', (e) => {
    const rect = svg.getBoundingClientRect();
    const cx   = rect.left + rect.width  / 2;
    const cy   = rect.top  + rect.height / 2;
    targetX    = (e.clientX - cx) / rect.width  * 18;
    targetY    = (e.clientY - cy) / rect.height * 10;
  });

  svg.addEventListener('pointerleave', () => {
    targetX = 0;
    targetY = 0;
  });

  function tick() {
    curX += (targetX - curX) * 0.08;
    curY += (targetY - curY) * 0.08;
    fish.style.transform = `translate(${curX}px, ${curY}px)`;
    frameId = requestAnimationFrame(tick);
  }
  tick();
})();
