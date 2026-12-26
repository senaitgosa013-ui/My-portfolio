/* ==========================================================================
   NIGHT SKY PORTFOLIO — script.js
   --------------------------------------------------------------------------
   1.  Helpers & config
   2.  Night sky starfield (canvas)
   3.  Floating particles
   4.  Navigation (mobile menu + active link + header state)
   5.  Theme switcher
   6.  Typing animation
   7.  Scroll reveal
   8.  Back to top
   9.  Contact form validation
   10. Custom cursor (desktop only)
   11. Auto-update footer year
   ========================================================================== */
(function () {
  "use strict";

  /* ======================================================================
     1. HELPERS & CONFIG
     ====================================================================== */

  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isReducedMotion = () => reduceMotionQuery.matches;

  const rand = (min, max) => Math.random() * (max - min) + min;
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const debounce = (fn, wait) => {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  };

  /* ======================================================================
     2. NIGHT SKY STARFIELD
     ====================================================================== */

  const Starfield = (function () {
    const canvas = document.getElementById("starCanvas");
    if (!canvas) return { init: () => {} };

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return { init: () => {} };

    const STAR_COLORS = ["#ffffff", "#dfe8ff", "#c3d4ff", "#ffeccf", "#e8d9ff"];

    const LAYERS = [
      [0.35, 0.70, 0.004, 0.010, 0.38],
      [0.65, 1.10, 0.010, 0.020, 0.62],
      [1.05, 1.90, 0.018, 0.036, 0.95]
    ];

    let w = 0, h = 0, dpr = 1;
    let stars = [];
    let shootingStars = [];
    let rafId = null;
    let running = false;
    let lastTime = 0;
    let elapsed = 0;
    let nextShootAt = 0;

    function buildStars() {
      const count = clamp(Math.round((w * h) / 7000), 60, 260);
      stars = [];

      for (let i = 0; i < count; i++) {
        const layerIndex = i % 3;
        const cfg = LAYERS[layerIndex];

        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: rand(cfg[0], cfg[1]),
          vx: rand(cfg[2], cfg[3]),
          vy: rand(-cfg[2], cfg[2]) * 0.4,
          baseAlpha: cfg[4] * rand(0.7, 1),
          twinkleSpeed: rand(0.6, 1.9),
          twinklePhase: Math.random() * Math.PI * 2,
          color: STAR_COLORS[randInt(0, STAR_COLORS.length - 1)]
        });
      }
    }

    function drawStars(dtMs, animate) {
      const seconds = elapsed / 1000;

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];

        if (animate) {
          s.x += s.vx * dtMs;
          s.y += s.vy * dtMs;

          if (s.x > w + 2) s.x = -2;
          if (s.x < -2) s.x = w + 2;
          if (s.y > h + 2) s.y = -2;
          if (s.y < -2) s.y = h + 2;
        }

        const twinkle = animate
          ? 0.65 + 0.35 * Math.sin(seconds * s.twinkleSpeed + s.twinklePhase)
          : 0.9;

        ctx.globalAlpha = s.baseAlpha * twinkle;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    }

    function spawnShootingStar() {
      const fromLeft = Math.random() > 0.5;
      const x = fromLeft ? rand(-w * 0.1, w * 0.6) : rand(w * 0.4, w * 1.1);
      const y = rand(0, h * 0.5);

      const angle = fromLeft ? rand(0.22, 0.42) : rand(Math.PI - 0.42, Math.PI - 0.22);
      const speed = rand(0.75, 1.5);

      shootingStars.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: rand(700, 1400),
        tail: rand(120, 220)
      });
    }

    function drawShootingStars(dtMs) {
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const s = shootingStars[i];
        s.life += dtMs;

        if (s.life >= s.maxLife || s.x < -s.tail || s.x > w + s.tail ||
            s.y < -s.tail || s.y > h + s.tail) {
          shootingStars.splice(i, 1);
          continue;
        }

        s.x += s.vx * dtMs;
        s.y += s.vy * dtMs;

        const p = s.life / s.maxLife;
        const alpha = p < 0.15 ? p / 0.15 : p > 0.75 ? (1 - p) / 0.25 : 1;

        const tailX = s.x - s.vx * s.tail;
        const tailY = s.y - s.vy * s.tail;

        const grad = ctx.createLinearGradient(s.x, s.y, tailX, tailY);
        grad.addColorStop(0, "rgba(255, 255, 255, " + (alpha * 0.95) + ")");
        grad.addColorStop(0.35, "rgba(190, 215, 255, " + (alpha * 0.55) + ")");
        grad.addColorStop(1, "rgba(190, 215, 255, 0)");

        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    }

    function frame(now) {
      if (!running) return;
      rafId = requestAnimationFrame(frame);

      if (!lastTime) lastTime = now;
      const dtMs = Math.min(now - lastTime, 50);
      lastTime = now;
      elapsed += dtMs;

      ctx.clearRect(0, 0, w, h);
      drawStars(dtMs, true);

      if (elapsed > nextShootAt && shootingStars.length < 2) {
        spawnShootingStar();
        nextShootAt = elapsed + rand(3500, 11000);
      }

      drawShootingStars(dtMs);
    }

    function renderStatic() {
      ctx.clearRect(0, 0, w, h);
      drawStars(0, false);
    }

    function start() {
      if (running || isReducedMotion()) return;
      running = true;
      lastTime = 0;
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();

      if (isReducedMotion()) {
        renderStatic();
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    }

    function init() {
      resize();
      window.addEventListener("resize", debounce(resize, 180));

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          stop();
        } else if (!isReducedMotion()) {
          start();
        }
      });

      if (reduceMotionQuery.addEventListener) {
        reduceMotionQuery.addEventListener("change", () => {
          if (isReducedMotion()) {
            stop();
            renderStatic();
          } else {
            nextShootAt = elapsed + 2500;
            start();
          }
        });
      }

      if (isReducedMotion()) {
        renderStatic();
      } else {
        nextShootAt = elapsed + 2500;
        start();
      }
    }

    return { init };
  })();

  /* ======================================================================
     3. FLOATING PARTICLES
     ====================================================================== */

  function initParticles() {
    const container = document.getElementById("particles");
    if (!container || isReducedMotion()) return;

    const count = window.innerWidth < 640 ? 8 : 16;
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      const size = rand(2, 5);

      p.style.left = rand(0, 100).toFixed(2) + "%";
      p.style.width = size.toFixed(1) + "px";
      p.style.height = size.toFixed(1) + "px";
      p.style.animationDuration = rand(16, 34).toFixed(1) + "s";
      p.style.animationDelay = (-rand(0, 34)).toFixed(1) + "s";
      p.style.setProperty("--dx", rand(-40, 40).toFixed(0) + "px");
      p.style.opacity = rand(0.25, 0.6).toFixed(2);

      fragment.appendChild(p);
    }

    container.appendChild(fragment);
  }

  /* ======================================================================
     4. NAVIGATION
     ====================================================================== */

  function initNavigation() {
    const header = document.getElementById("siteHeader");
    const toggle = document.getElementById("navToggle");
    const links = document.getElementById("navLinks");

    if (toggle && links) {
      const closeMenu = () => {
        links.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      };

      toggle.addEventListener("click", () => {
        const open = links.classList.toggle("open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });

      links.addEventListener("click", (e) => {
        if (e.target.closest("a")) closeMenu();
      });

      document.addEventListener("click", (e) => {
        if (!links.classList.contains("open")) return;
        if (e.target.closest(".nav")) return;
        closeMenu();
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeMenu();
      });

      window.addEventListener("resize", debounce(() => {
        if (window.innerWidth >= 960) closeMenu();
      }, 150));
    }

    if (header) {
      const onScroll = () => {
        header.classList.toggle("scrolled", window.scrollY > 20);
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    const navLinks = Array.from(document.querySelectorAll(".nav-link"));
    const sections = navLinks
      .map((a) => document.querySelector(a.getAttribute("href")))
      .filter(Boolean);

    if (sections.length && "IntersectionObserver" in window) {
      const spy = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = "#" + entry.target.id;
            navLinks.forEach((a) =>
              a.classList.toggle("active", a.getAttribute("href") === id)
            );
          });
        },
        { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
      );

      sections.forEach((sec) => spy.observe(sec));
    }
  }

  /* ======================================================================
     5. THEME SWITCHER
     ====================================================================== */

  function initTheme() {
    const root = document.documentElement;
    const toggle = document.getElementById("themeToggle");
    const STORAGE_KEY = "portfolio-theme";

    let stored = null;
    try { stored = localStorage.getItem(STORAGE_KEY); } catch (err) {}

    const apply = (theme) => {
      root.setAttribute("data-theme", theme);
      if (toggle) {
        const isLight = theme === "light";
        toggle.textContent = isLight ? "🌙" : "☀️";
        toggle.setAttribute(
          "aria-label",
          isLight ? "Switch to dark theme" : "Switch to light theme"
        );
        toggle.setAttribute("aria-pressed", isLight ? "true" : "false");
      }
    };

    apply(stored === "light" ? "light" : "dark");

    if (!toggle) return;

    toggle.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      apply(next);
      try { localStorage.setItem(STORAGE_KEY, next); } catch (err) {}
    });
  }

  /* ======================================================================
     6. TYPING ANIMATION
     ====================================================================== */

  function initTyping() {
    const el = document.getElementById("typed");
    if (!el) return;

    const raw = el.getAttribute("data-words") || "Web Developer,UI Designer";
    const words = raw.split(",").map((w) => w.trim()).filter(Boolean);
    if (!words.length) return;

    if (isReducedMotion()) {
      el.textContent = words[0];
      const cursor = el.nextElementSibling;
      if (cursor && cursor.classList.contains("typed-cursor")) {
        cursor.style.display = "none";
      }
      return;
    }

    const TYPE_SPEED = 75;
    const DELETE_SPEED = 40;
    const HOLD_TIME = 1600;
    const GAP_TIME = 350;

    let wordIndex = 0;
    let charIndex = 0;
    let deleting = false;

    function tick() {
      const word = words[wordIndex];
      el.textContent = word.slice(0, charIndex);

      let delay;

      if (!deleting && charIndex < word.length) {
        charIndex++;
        delay = TYPE_SPEED;
      } else if (!deleting) {
        deleting = true;
        delay = HOLD_TIME;
      } else if (charIndex > 0) {
        charIndex--;
        delay = DELETE_SPEED;
      } else {
        deleting = false;
        wordIndex = (wordIndex + 1) % words.length;
        delay = GAP_TIME;
      }

      setTimeout(tick, delay);
    }

    tick();
  }

  /* ======================================================================
     7. SCROLL REVEAL
     ====================================================================== */

  function initScrollReveal() {
    const items = Array.from(document.querySelectorAll(".reveal"));
    if (!items.length) return;

    if (isReducedMotion() || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -60px 0px" }
    );

    items.forEach((el, i) => {
      el.style.setProperty("--d", Math.min(i % 4, 3) * 90 + "ms");
      observer.observe(el);
    });
  }

  /* ======================================================================
     8. BACK TO TOP
     ====================================================================== */

  function initBackToTop() {
    const btn = document.getElementById("backToTop");
    if (!btn) return;

    const onScroll = () => {
      btn.classList.toggle("show", window.scrollY > 420);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    btn.addEventListener("click", () => {
      window.scrollTo({
        top: 0,
        behavior: isReducedMotion() ? "auto" : "smooth"
      });
    });
  }

  /* ======================================================================
     9. CONTACT FORM VALIDATION
     ====================================================================== */

  function initContactForm() {
    const form = document.getElementById("contactForm");
    if (!form) return;

    const message = document.getElementById("formMessage");
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    const showError = (field, errorEl, text) => {
      field.classList.add("invalid");
      field.setAttribute("aria-invalid", "true");
      if (errorEl) errorEl.textContent = text;
    };

    const clearError = (field, errorEl) => {
      field.classList.remove("invalid");
      field.removeAttribute("aria-invalid");
      if (errorEl) errorEl.textContent = "";
    };

    form.querySelectorAll("input, textarea").forEach((field) => {
      field.addEventListener("input", () => {
        const errorEl = document.getElementById(field.id + "Error");
        if (field.classList.contains("invalid")) clearError(field, errorEl);
      });
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const name = form.querySelector("#name");
      const email = form.querySelector("#email");
      const msg = form.querySelector("#message");

      let valid = true;

      if (!name.value.trim() || name.value.trim().length < 2) {
        showError(name, document.getElementById("nameError"), "Please enter your name.");
        valid = false;
      } else {
        clearError(name, document.getElementById("nameError"));
      }

      if (!EMAIL_RE.test(email.value.trim())) {
        showError(email, document.getElementById("emailError"), "Please enter a valid email.");
        valid = false;
      } else {
        clearError(email, document.getElementById("emailError"));
      }

      if (msg.value.trim().length < 10) {
        showError(msg, document.getElementById("messageError"), "Message should be at least 10 characters.");
        valid = false;
      } else {
        clearError(msg, document.getElementById("messageError"));
      }

      if (!valid) {
        if (message) {
          message.textContent = "Please fix the highlighted fields.";
          message.style.color = "#ff8f8f";
        }
        const firstInvalid = form.querySelector(".invalid");
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      if (message) {
        message.textContent = "Thanks! Your message has been sent. ✨";
        message.style.color = "";
      }

      form.reset();
    });
  }

  /* ======================================================================
     10. CUSTOM CURSOR (subtle, desktop only)
     ====================================================================== */

  function initCursor() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (isReducedMotion()) return;

    const ring = document.getElementById("cursor");
    const dot  = document.getElementById("cursorDot");
    if (!ring || !dot) return;

    let mouseX = 0, mouseY = 0;
    let ringX = 0, ringY = 0;

    document.addEventListener("mousemove", (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;

      dot.style.left = mouseX + "px";
      dot.style.top  = mouseY + "px";

      ring.classList.add("active");
      dot.classList.add("active");
    });

    document.addEventListener("mouseleave", () => {
      ring.classList.remove("active");
      dot.classList.remove("active");
    });

    const hoverTargets = document.querySelectorAll(
      "a, button, .card, .img-frame, .nav-link, .social-links a"
    );
    hoverTargets.forEach((el) => {
      el.addEventListener("mouseenter", () => ring.classList.add("hovering"));
      el.addEventListener("mouseleave", () => ring.classList.remove("hovering"));
    });

    function animate() {
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;
      ring.style.left = ringX + "px";
      ring.style.top  = ringY + "px";
      requestAnimationFrame(animate);
    }
    animate();
  }

  /* ======================================================================
     11. AUTO-UPDATE FOOTER YEAR
     ====================================================================== */

  function initYear() {
    const el = document.getElementById("year");
    if (el) el.textContent = new Date().getFullYear();
  }

  /* ======================================================================
     BOOT
     ====================================================================== */

  function boot() {
    initTheme();
    Starfield.init();
    initParticles();
    initNavigation();
    initTyping();
    initScrollReveal();
    initBackToTop();
    initContactForm();
    initCursor();
    initYear();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();