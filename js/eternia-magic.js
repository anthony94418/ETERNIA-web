/**
 * ETERNIA 2.0 — Capa Mágica para Recuerdos (versión cinematográfica)
 * Incluye únicamente:
 * 1. Cielo estrellado vivo + estrellas fugaces + aurora visible
 * 2. Tarjetas con glassmorphism, resplandor dorado y destello diagonal al hover
 * 3. Hero con fondo difuminado dinámico y respiración suave
 * 5. Botón "🎲 Sorpréndeme" con estilo mágico y destello al pulsar
 * 6. Ráfaga de corazones, chispas y onda de luz al hacer doble clic en un recuerdo
 * 8. Revelado suave (blur → nítido) al hacer scroll en recuerdos e historia
 */
(() => {
    let heroBgObserver = null;
    let shootingTimer = null;
  
    /* ESTILOS GLOBALES (enfocados en recuerdos) */
    function injectStyles() {
      if (document.getElementById('eternia-magic-styles')) return;
      const style = document.createElement('style');
      style.id = 'eternia-magic-styles';
      style.textContent = `
        /* 1. Cielo estrellado detrás de todo */
        #em-starfield {
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100vh;
          pointer-events: none;
          z-index: 0;
          opacity: 0.95;
        }
  
        /* 1. Aurora más visible y etérea */
        body::before {
          content: "";
          position: fixed;
          inset: -25%;
          pointer-events: none;
          z-index: 0;
          background:
            radial-gradient(circle at 18% 20%, rgba(255, 94, 149, 0.22), transparent 44%),
            radial-gradient(circle at 82% 72%, rgba(228, 193, 90, 0.18), transparent 46%),
            radial-gradient(circle at 52% 10%, rgba(132, 96, 255, 0.20), transparent 42%);
          filter: blur(28px);
          animation: emAurora 14s ease-in-out infinite alternate;
        }
        @keyframes emAurora {
          0% { transform: translate3d(0, 0, 0) scale(1) rotate(0deg); }
          100% { transform: translate3d(-3%, 3%, 0) scale(1.1) rotate(2deg); }
        }
  
        /* 2. Etiquetas glassmorphism de alto contraste */
        .ms-card .ms-card-badge,
        .ms-card .ms-badge,
        .ms-card [class*="badge"],
        .ms-card [class*="tag"] {
          background: rgba(14, 10, 26, 0.7) !important;
          backdrop-filter: blur(10px) !important;
          -webkit-backdrop-filter: blur(10px) !important;
          border: 1px solid rgba(255, 224, 145, 0.42) !important;
          color: #fff6dc !important;
          text-shadow: 0 1px 6px rgba(0, 0, 0, 0.8);
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
        }
  
        /* 2. Tarjetas con halo mágico y destello diagonal al pasar el mouse */
        .ms-card {
          position: relative;
          overflow: hidden;
          transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                      box-shadow 0.35s ease,
                      border-color 0.35s ease !important;
        }
        .ms-card::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(
            118deg,
            transparent 20%,
            rgba(255, 232, 175, 0.22) 48%,
            rgba(255, 130, 180, 0.14) 55%,
            transparent 75%
          );
          transform: translateX(-130%);
          transition: transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
          pointer-events: none;
          z-index: 2;
        }
        .ms-card:hover {
          transform: translateY(-7px) scale(1.015);
          border-color: rgba(242, 204, 102, 0.85) !important;
          box-shadow:
            0 22px 44px rgba(0, 0, 0, 0.58),
            0 0 28px rgba(242, 204, 102, 0.26),
            0 0 50px rgba(255, 94, 149, 0.22) !important;
        }
        .ms-card:hover::after {
          transform: translateX(130%);
        }
        .ms-card img {
          transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1), filter 0.4s ease !important;
        }
        .ms-card:hover img {
          transform: scale(1.07);
          filter: saturate(1.1) brightness(1.04);
        }
  
        /* 3. Hero cinematográfico con resplandor respirando */
        .em-hero-enhanced {
          position: relative;
          overflow: hidden;
          isolation: isolate;
          border-color: rgba(242, 204, 102, 0.35) !important;
          box-shadow: 0 20px 55px rgba(0, 0, 0, 0.55), 0 0 38px rgba(255, 94, 149, 0.14);
        }
        .em-hero-enhanced::after {
          content: "";
          position: absolute;
          inset: -32px;
          background-image: var(--em-hero-bg, none);
          background-size: cover;
          background-position: center;
          filter: blur(42px) saturate(1.45) brightness(0.95);
          opacity: 0.42;
          z-index: -1;
          transition: background-image 0.6s ease;
          animation: emHeroBreath 10s ease-in-out infinite alternate;
          pointer-events: none;
        }
        @keyframes emHeroBreath {
          0% { transform: scale(1); opacity: 0.36; }
          100% { transform: scale(1.1); opacity: 0.48; }
        }
  
        /* 5. Botón Sorpréndeme con halo dorado/rosa */
        #em-random-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          white-space: nowrap;
          background: linear-gradient(135deg, rgba(228, 193, 90, 0.18), rgba(255, 94, 149, 0.18)) !important;
          border: 1px solid rgba(242, 204, 102, 0.58) !important;
          color: #fff3d1 !important;
          box-shadow: 0 0 18px rgba(242, 204, 102, 0.18);
          transition: transform 0.25s ease, box-shadow 0.25s ease, filter 0.25s ease !important;
        }
        #em-random-btn:hover {
          transform: translateY(-2px) scale(1.03);
          box-shadow: 0 0 24px rgba(242, 204, 102, 0.4), 0 0 16px rgba(255, 94, 149, 0.3);
          filter: brightness(1.12);
        }
  
        /* 6. Corazones flotantes + chispas + onda de luz */
        .em-heart {
          position: fixed;
          pointer-events: none;
          z-index: 9999;
          font-size: 1.45rem;
          animation: emFloatHeart 1.35s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          filter: drop-shadow(0 0 12px rgba(255, 110, 165, 0.78));
        }
        @keyframes emFloatHeart {
          0% { transform: translate(-50%, -50%) scale(0.45) rotate(0deg); opacity: 0; }
          18% { opacity: 1; }
          100% {
            transform: translate(calc(-50% + var(--dx, 0px)), var(--dy, -150px))
                       scale(var(--sc, 1.4))
                       rotate(var(--rot, 12deg));
            opacity: 0;
          }
        }
        .em-ripple {
          position: fixed;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 2px solid rgba(255, 224, 145, 0.85);
          box-shadow: 0 0 24px rgba(255, 94, 149, 0.65);
          pointer-events: none;
          z-index: 9998;
          transform: translate(-50%, -50%) scale(0.4);
          animation: emRipple 0.75s ease-out forwards;
        }
        @keyframes emRipple {
          0% { opacity: 0.95; transform: translate(-50%, -50%) scale(0.4); }
          100% { opacity: 0; transform: translate(-50%, -50%) scale(5.2); }
        }
  
        /* 8. Revelado suave (blur → nítido) al hacer scroll */
        .em-reveal {
          opacity: 0;
          filter: blur(7px);
          transform: translateY(22px) scale(0.97);
          transition: opacity 0.65s ease, filter 0.65s ease, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .em-reveal.is-visible {
          opacity: 1;
          filter: blur(0);
          transform: translateY(0) scale(1);
        }
  
        @media (prefers-reduced-motion: reduce) {
          body::before,
          .em-hero-enhanced::after {
            animation: none !important;
          }
          .em-reveal {
            opacity: 1 !important;
            filter: none !important;
            transform: none !important;
          }
        }
          @media (prefers-reduced-motion: reduce) {
          body::before,
          .em-hero-enhanced::after {
            animation: none !important;
          }
          .em-reveal {
            opacity: 1 !important;
            filter: none !important;
            transform: none !important;
          }
        }

        /* ===== PEGA AQUÍ EL BLOQUE "MODO CELULAR LIMPIO" ===== */
        @media (max-width: 768px) {
          header,
          .ms-topbar,
          [class*="topbar"] {
            flex-wrap: wrap !important;
            gap: 6px !important;
            padding-left: 10px !important;
            padding-right: 10px !important;
          }

          .ms-filters,
          .ms-toolbar,
          [class*="filter"] {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 8px !important;
          }
          .ms-filters input[type="search"],
          .ms-filters input[type="text"],
          .ms-toolbar input[type="search"],
          .ms-toolbar input[type="text"] {
            grid-column: 1 / -1 !important;
            width: 100% !important;
          }
          .ms-filters select,
          .ms-filters button,
          .ms-toolbar select,
          .ms-toolbar button,
          #em-random-btn {
            width: 100% !important;
            justify-content: center !important;
            font-size: 0.84rem !important;
            padding: 0.55rem 0.65rem !important;
          }

          .em-hero-enhanced {
            padding: 16px 14px !important;
            border-radius: 18px !important;
          }
          .em-hero-enhanced::after {
            filter: blur(26px) saturate(1.35) brightness(0.95);
          }
          .em-hero-enhanced img {
            max-height: 220px !important;
            object-fit: cover !important;
            border-radius: 14px !important;
          }

          .ms-grid,
          #ms-grid {
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 12px !important;
          }
          .ms-card {
            touch-action: manipulation;
            border-radius: 14px !important;
          }
          .ms-card:hover {
            transform: none !important;
          }
          .ms-card:active {
            transform: scale(0.98) !important;
            border-color: rgba(242, 204, 102, 0.85) !important;
          }

          .ms-card-badge {
            font-size: 0.68rem !important;
            padding: 3px 8px !important;
          }
          .ms-fav-btn {
            width: 28px !important;
            height: 28px !important;
            font-size: 0.9rem !important;
          }
          .ms-card-info {
            padding: 10px 10px 12px !important;
          }
          .ms-card-title {
            font-size: 0.9rem !important;
            line-height: 1.25 !important;
            display: -webkit-box !important;
            -webkit-line-clamp: 2 !important;
            -webkit-box-orient: vertical !important;
            overflow: hidden !important;
            white-space: normal !important;
          }
          .ms-card-meta {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 2px !important;
            font-size: 0.72rem !important;
            margin-top: 6px !important;
          }

          body::before {
            filter: blur(18px);
          }
          .em-reveal {
            filter: none !important;
            transform: translateY(14px);
          }
        }

        @media (max-width: 380px) {
          .ms-grid,
          #ms-grid {
            grid-template-columns: 1fr !important;
          }
        }
        /* ===== HASTA AQUÍ ===== */

    /* ===== FIX PARA LA FOTO EN EL RECUErDO ABIERTO ===== */
    .ms-modal,
    .ms-lightbox,
    .ms-detail-modal,
    [class*="modal"][class*="open"],
    [class*="viewer"] {
    z-index: 9990 !important;
    padding-top: 16px !important;
    }

    .ms-modal img,
    .ms-lightbox img,
    .ms-detail-media img,
    [class*="detail"] img {
    width: 100% !important;
    max-height: 55vh !important;
    object-fit: contain !important;
    background: rgba(10, 8, 18, 0.85) !important;
    border-radius: 14px !important;
    display: block !important;
    }

    /* En celular la imagen un poco más compacta para que no empuje los controles */
    @media (max-width: 768px) {
    .ms-modal img,
    .ms-lightbox img,
    .ms-detail-media img,
    [class*="detail"] img {
        max-height: 42vh !important;
    }
    }
      `;

      
      document.head.appendChild(style);
    }
  
    /* 1. CIELO ESTRELLADO + ESTRELLAS FUGACES */
    function initStarfield() {
      if (document.getElementById('em-starfield')) return;
      const canvas = document.createElement('canvas');
      canvas.id = 'em-starfield';
      document.body.prepend(canvas);
  
      const ctx = canvas.getContext('2d');
      let w = (canvas.width = window.innerWidth);
      let h = (canvas.height = window.innerHeight);
  
      const stars = Array.from({ length: 120 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.9 + 0.4,
        a: Math.random() * 0.7 + 0.25,
        s: Math.random() * 0.018 + 0.006,
        p: Math.random() * Math.PI * 2,
        gold: Math.random() < 0.38
      }));
  
      const shooters = [];
      function spawnShooter() {
        shooters.push({
          x: Math.random() * w * 0.75,
          y: Math.random() * h * 0.4,
          vx: 7 + Math.random() * 5,
          vy: 3.5 + Math.random() * 2.5,
          life: 1,
          len: 90 + Math.random() * 70
        });
      }
  
      if (!shootingTimer) {
        shootingTimer = setInterval(() => {
          if (!document.hidden && shooters.length < 2) spawnShooter();
        }, 4200);
      }
  
      window.addEventListener('resize', () => {
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
      });
  
      function draw(t) {
        ctx.clearRect(0, 0, w, h);
  
        // Estrellas con halo suave
        for (const st of stars) {
          const twinkle = st.a * (0.55 + 0.45 * Math.sin(t * st.s * 0.16 + st.p));
          const rgb = st.gold ? '255, 226, 150' : '255, 246, 255';
          ctx.fillStyle = `rgba(${rgb}, ${twinkle.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
  
          if (st.r > 1.45) {
            ctx.fillStyle = `rgba(${rgb}, ${(twinkle * 0.24).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(st.x, st.y, st.r * 3.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
  
        // Estrellas fugaces
        for (let i = shooters.length - 1; i >= 0; i--) {
          const sh = shooters[i];
          const grad = ctx.createLinearGradient(
            sh.x,
            sh.y,
            sh.x - sh.len,
            sh.y - sh.len * (sh.vy / sh.vx)
          );
          grad.addColorStop(0, `rgba(255, 240, 195, ${sh.life})`);
          grad.addColorStop(1, 'rgba(255, 240, 195, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sh.x, sh.y);
          ctx.lineTo(sh.x - sh.len, sh.y - sh.len * (sh.vy / sh.vx));
          ctx.stroke();
  
          sh.x += sh.vx;
          sh.y += sh.vy;
          sh.life -= 0.018;
          if (sh.life <= 0) shooters.splice(i, 1);
        }
  
        requestAnimationFrame(draw);
      }
      requestAnimationFrame(draw);
    }
  
    /* 3. FONDO DIFUMINADO DINÁMICO EN HERO */
    function syncHeroBg() {
      const hero = document.querySelector('.ms-hero, [class*="hero"]');
      if (!hero) return;
      const img = hero.querySelector('img');
      if (!img || !img.src) return;
      hero.classList.add('em-hero-enhanced');
      hero.style.setProperty('--em-hero-bg', `url("${img.src}")`);
    }
  
    function watchHero() {
      syncHeroBg();
      if (heroBgObserver) return;
      const hero = document.querySelector('.ms-hero, [class*="hero"]');
      if (!hero) return;
      heroBgObserver = new MutationObserver(() => syncHeroBg());
      heroBgObserver.observe(hero, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
    }
  
    /* 5. BOTÓN "SORPRÉNDEME" */
    function mountRandomButton() {
      if (document.getElementById('em-random-btn')) return;
      const filters = document.querySelector('.ms-filters, .ms-toolbar, [class*="filter"]');
      if (!filters) return;
  
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'em-random-btn';
      btn.className = 'ms-btn ms-btn-ghost';
      btn.textContent = '🎲 Sorpréndeme';
      btn.title = 'Abrir un recuerdo al azar';
  
      btn.addEventListener('click', () => {
        const cards = Array.from(document.querySelectorAll('.ms-card'));
        if (!cards.length) {
          window.MemoriesWorld?.showToast?.('Aún no hay recuerdos visibles');
          return;
        }
        const chosen = cards[Math.floor(Math.random() * cards.length)];
        chosen.scrollIntoView({ behavior: 'smooth', block: 'center' });
        spawnBurst(window.innerWidth / 2, window.innerHeight / 2, 10);
        setTimeout(() => chosen.click(), 440);
      });
  
      filters.appendChild(btn);
    }
  
    /* 6. RÁFAGA DE CORAZONES + CHISPAS + ONDA DE LUZ */
    function spawnBurst(x, y, count = 9) {
      const ripple = document.createElement('span');
      ripple.className = 'em-ripple';
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      document.body.appendChild(ripple);
      setTimeout(() => ripple.remove(), 780);
  
      const icons = ['❤️', '💖', '✨', '💕', '🌟', '💗'];
      for (let i = 0; i < count; i++) {
        const el = document.createElement('span');
        el.className = 'em-heart';
        el.textContent = icons[i % icons.length];
        el.style.left = `${x + (Math.random() - 0.5) * 44}px`;
        el.style.top = `${y + (Math.random() - 0.5) * 24}px`;
        el.style.setProperty('--dx', `${(Math.random() - 0.5) * 140}px`);
        el.style.setProperty('--dy', `${-110 - Math.random() * 110}px`);
        el.style.setProperty('--sc', `${1.1 + Math.random() * 0.7}`);
        el.style.setProperty('--rot', `${(Math.random() - 0.5) * 40}deg`);
        el.style.animationDelay = `${Math.random() * 0.14}s`;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 1500);
      }
    }
  
    document.addEventListener('dblclick', (e) => {
      const card = e.target.closest?.('.ms-card');
      if (!card) return;
      spawnBurst(e.clientX, e.clientY, 10);
    });
  
    /* 8. REVELADO SUAVE AL HACER SCROLL (solo tarjetas e historia) */
    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 }
    );
  
    function bindReveals() {
      document.querySelectorAll('.ms-card, .ms-timeline-item').forEach((el) => {
        if (el.dataset.emReveal === '1') return;
        el.dataset.emReveal = '1';
        el.classList.add('em-reveal');
        revealObserver.observe(el);
      });
    }
  
    function boot() {
      injectStyles();
      initStarfield();
      mountRandomButton();
      watchHero();
      bindReveals();
    }
  
    const domObserver = new MutationObserver(() => {
      mountRandomButton();
      watchHero();
      bindReveals();
    });
  
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        boot();
        domObserver.observe(document.body, { childList: true, subtree: true });
      });
    } else {
      boot();
      domObserver.observe(document.body, { childList: true, subtree: true });
    }
  })();