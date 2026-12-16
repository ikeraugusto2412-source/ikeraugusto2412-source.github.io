import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useLanguage } from '../context/LanguageContext';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import ProgressiveImage from './ProgressiveImage';
import Photo from './Photo';
import './FestaMajor.css';

/*
 * Festa Major gallery — the photos run in shooting order, from the afternoon to the correfoc.
 *
 *   <FestaHero />   three key frames lit by firelight, embers, sparks and tracas over a heat-hazed
 *                   title (they react to the pointer; a click throws sparks)
 *   <Cercavila />   a pinned horizontal "parade": vertical scroll moves the photos sideways while
 *                   the background goes from afternoon to sunset to fire and a fuse burns along
 *   <FestaGrid />   every photo, masonry, opens the lightbox
 */

/* Shared: start/stop a canvas loop only while it is on screen */
function useVisibleLoop(ref, setup, deps) {
  const reduce = usePrefersReducedMotion();
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduce) return undefined;
    const { frame, cleanup } = setup(canvas);
    let raf = 0;
    let running = false;
    const loop = (now) => {
      frame(now);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) {
        running = true;
        raf = requestAnimationFrame(loop);
      } else if (!e.isIntersecting && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, ...deps]);
  return reduce;
}

/* Pointer position relative to a canvas, shared by the hero's effects */
function trackPointer(canvas, pointer, onDown) {
  const host = canvas.closest('.festa-hero') ?? canvas.parentElement;
  const move = (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.fx = pointer.x / r.width;
  };
  const leave = () => {
    pointer.x = -999;
    pointer.fx = -1;
  };
  const down = (e) => {
    move(e);
    onDown?.(pointer.x, pointer.y);
  };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerleave', leave);
  host.addEventListener('pointerdown', down);
  return () => {
    host.removeEventListener('pointermove', move);
    host.removeEventListener('pointerleave', leave);
    host.removeEventListener('pointerdown', down);
  };
}

/*
 * Embers and sparks over everything: slow glowing embers drifting up, fast white-gold sparks
 * with streaks, and a "traca" every few seconds (or on click) that throws a shower of sparks.
 */
function Embers({ density = 140 }) {
  const ref = useRef(null);
  useVisibleLoop(ref, (canvas) => {
    const ctx = canvas.getContext('2d');
    // Phones: fewer embers at 1x (they are soft glows, the extra pixels are not visible)
    const light = window.matchMedia('(hover: none), (max-width: 700px)').matches;
    const count = light ? Math.round(density * 0.4) : density;
    const dpr = light ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    // One pre-drawn glow per hue band, stamped with drawImage (a new gradient per ember per frame was the cost)
    const sprites = new Map();
    const glowSprite = (hue) => {
      const key = Math.round(hue / 4) * 4;
      let s = sprites.get(key);
      if (!s) {
        s = document.createElement('canvas');
        s.width = s.height = 64;
        const c = s.getContext('2d');
        const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, `hsla(${key}, 100%, 72%, 1)`);
        g.addColorStop(0.4, `hsla(${key}, 100%, 55%, 0.45)`);
        g.addColorStop(1, `hsla(${key - 10}, 100%, 40%, 0)`);
        c.fillStyle = g;
        c.fillRect(0, 0, 64, 64);
        sprites.set(key, s);
      }
      return s;
    };
    let W = 0;
    let H = 0;
    const pointer = { x: -999, y: -999, fx: -1 };
    const parts = [];
    const bursts = [];

    const ember = (p = {}, near = false) => {
      p.kind = Math.random() < 0.22 ? 'spark' : 'ember';
      p.x = near ? pointer.x + (Math.random() - 0.5) * 80 : Math.random() * W;
      p.y = near ? pointer.y + (Math.random() - 0.5) * 40 : H * (0.75 + Math.random() * 0.35);
      p.vx = (Math.random() - 0.5) * (p.kind === 'spark' ? 1.6 : 0.5);
      p.vy = -(p.kind === 'spark' ? 2.2 + Math.random() * 3 : 0.5 + Math.random() * 1.4);
      p.r = p.kind === 'spark' ? 0.8 + Math.random() : 0.8 + Math.random() * 2.4;
      p.life = 0;
      p.max = p.kind === 'spark' ? 50 + Math.random() * 60 : 160 + Math.random() * 240;
      p.hue = p.kind === 'spark' ? 38 + Math.random() * 14 : 14 + Math.random() * 30;
      p.px = p.x;
      p.py = p.y;
      return p;
    };
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    for (let i = 0; i < count; i++) {
      const p = ember();
      p.y = Math.random() * H;
      p.life = Math.random() * p.max;
      parts.push(p);
    }
    const traca = (x, y, n = 46) => {
      if (light) n = Math.round(n * 0.5);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
        const v = 4 + Math.random() * 10;
        bursts.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 35 + Math.random() * 45, hue: 35 + Math.random() * 20 });
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const stopPointer = trackPointer(canvas, pointer, (x, y) => traca(x, y, 70));
    let nextTraca = performance.now() + 1200;

    const streak = (p, a, width) => {
      ctx.strokeStyle = `hsla(${p.hue}, 100%, ${70 + 20 * a}%, ${a})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      // tail a few frames long, so sparks read as streaks
      ctx.moveTo(p.x - (p.x - p.px) * 3.5, p.y - (p.y - p.py) * 3.5);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };

    const frame = (now) => {
      if (now > nextTraca) {
        traca(W * (0.12 + Math.random() * 0.76), H * (0.72 + Math.random() * 0.2), 45 + Math.random() * 40);
        nextTraca = now + 2200 + Math.random() * 3200;
      }
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const p of parts) {
        p.life++;
        p.px = p.x;
        p.py = p.y;
        p.vx += (Math.random() - 0.5) * 0.06;
        p.x += p.vx;
        p.y += p.vy;
        const t = p.life / p.max;
        if (t >= 1 || p.y < -20) {
          ember(p, pointer.x > 0 && Math.random() < 0.4);
          continue;
        }
        const a = Math.sin(Math.PI * t) * (0.6 + Math.random() * 0.4); // flicker
        if (p.kind === 'spark') {
          streak(p, a, p.r);
        } else {
          const R = p.r * 5;
          ctx.globalAlpha = a;
          ctx.drawImage(glowSprite(p.hue), p.x - R, p.y - R, R * 2, R * 2);
          ctx.globalAlpha = 1;
        }
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.life++;
        b.px = b.x;
        b.py = b.y;
        b.vx *= 0.97;
        b.vy = b.vy * 0.97 + 0.12; // gravity
        b.x += b.vx;
        b.y += b.vy;
        const t = b.life / b.max;
        if (t >= 1) {
          bursts.splice(i, 1);
          continue;
        }
        streak(b, 1 - t, 1.6 * (1 - t) + 0.4);
      }
    };
    return {
      frame,
      cleanup: () => {
        ro.disconnect();
        stopPointer();
      },
    };
  }, [density]);
  return <canvas ref={ref} className="festa-embers" aria-hidden="true" />;
}

export function FestaHero({ project, images, onOpen }) {
  const { dict } = useLanguage();
  const t = dict.projectDetail.festa;
  const reduce = usePrefersReducedMotion();
  const heroRef = useRef(null);
  // Hero frames: the picked names if still in the gallery, else the first photos
  const wanted = (project.festa?.hero ?? []).map((n) => images.find((src) => src.includes(n))).filter(Boolean);
  const frames = [...wanted, ...images.filter((s) => !wanted.includes(s))].slice(0, 3);

  // Gentle depth: the photos drift against the pointer (CSS reads --px / --py)
  const onMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = heroRef.current.getBoundingClientRect();
    heroRef.current.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    heroRef.current.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };

  return (
    <section ref={heroRef} className={`festa-hero ${reduce ? 'is-still' : ''}`} onPointerMove={onMove}>
      {/* Heat haze for the title */}
      <svg className="festa-defs" aria-hidden="true" focusable="false">
        <filter id="festa-heat" x="-10%" y="-20%" width="120%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.008 0.05" numOctaves="2" seed="4" result="n">
            <animate attributeName="baseFrequency" dur="7s" values="0.008 0.05;0.011 0.08;0.008 0.05" repeatCount="indefinite" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div className="festa-hero-glow" aria-hidden="true" />
      <div className="festa-hero-frames">
        {frames.map((src, i) => (
          <motion.button
            key={src}
            type="button"
            className={`festa-hero-frame festa-hero-frame--${i}`}
            onClick={() => onOpen(src)}
            initial={{ opacity: 0, y: 80, rotate: [-6, 0, 6][i] * 1.8 }}
            animate={{ opacity: 1, y: 0, rotate: [-6, 0, 6][i] }}
            transition={{ duration: 1.2, delay: 0.25 + [1, 0, 2][i] * 0.15, ease: [0.16, 1, 0.3, 1] }}
            aria-label={`${project.title} — ${i + 1}`}
          >
            <span className="festa-hero-frame-inner" style={{ '--depth': [26, 14, 34][i] }}>
              <Photo src={src} sizes="(max-width: 700px) 45vw, 26vw" alt="" loading="eager" fetchPriority={i === 1 ? 'high' : undefined} />
            </span>
          </motion.button>
        ))}
      </div>
      <Embers density={150} />
      <div className="festa-hero-title">
        <span className="festa-hero-kicker">{t.kicker}</span>
        <h1>
          <span>Festa</span>
          <span>Major</span>
        </h1>
        <span className="festa-hero-meta">
          Sitges · {project.year} · {images.length} {t.photos}
        </span>
      </div>
    </section>
  );
}

/* Afternoon → sunset → night of fire, sampled along the parade */
const SKY = ['#1d2733', '#3b2416', '#5a1f0c', '#2a0806', '#140303'];

export function Cercavila({ images, parade, onOpen }) {
  const { dict } = useLanguage();
  const t = dict.projectDetail.festa;
  const reduce = usePrefersReducedMotion();
  const wrapRef = useRef(null);
  const trackRef = useRef(null);
  const [dist, setDist] = useState(0);

  // The photographer's picks (project.festa.parade, by filename) in shooting order, so the fuse
  // reads afternoon → sunset → night; otherwise at most ~24 photos spread over the night.
  // The grid below has them all
  const picked = images.filter((src) => (parade ?? []).some((n) => src.includes(n)));
  const step = Math.max(1, Math.ceil(images.length / 24));
  const frames = picked.length ? picked : images.filter((_, i) => i % step === 0);

  useLayoutEffect(() => {
    const measure = () => {
      const track = trackRef.current;
      if (track) setDist(Math.max(0, track.scrollWidth - window.innerWidth));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (trackRef.current) ro.observe(trackRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [frames.length]);

  const { scrollYProgress } = useScroll({ target: wrapRef, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -dist]);
  const bg = useTransform(scrollYProgress, [0, 0.25, 0.45, 0.75, 1], SKY);
  const fuse = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);
  const glow = useTransform(scrollYProgress, [0, 0.4, 1], [0.15, 0.45, 0.9]);


  if (reduce) {
    // No pinning: a plain swipeable strip
    return (
      <section className="festa-cercavila festa-cercavila--static" style={{ background: SKY[3] }}>
        <header className="festa-section-head">
          <span>{t.paradeTag}</span>
          <h2>{t.paradeTitle}</h2>
        </header>
        <div className="festa-strip">
          {frames.map((src) => (
            <button key={src} type="button" className="festa-strip-item" onClick={() => onOpen(src)}>
              <Photo src={src} sizes="40vw" alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section ref={wrapRef} className="festa-cercavila" style={{ height: `calc(100vh + ${dist}px)` }}>
      <motion.div className="festa-cercavila-sticky" style={{ backgroundColor: bg }}>
        {/* Fixed gradient, only its opacity follows the scroll (no repaint per scroll frame) */}
        <motion.div className="festa-cercavila-glow" style={{ opacity: glow }} aria-hidden="true" />
        <header className="festa-section-head">
          <span>{t.paradeTag}</span>
          <h2>{t.paradeTitle}</h2>
        </header>
        <motion.div ref={trackRef} className="festa-track" style={{ x }}>
          {frames.map((src, i) => (
            <button
              key={src}
              type="button"
              className="festa-track-item"
              style={{ '--lift': `${[0, 28, -12, 18, -24, 8][i % 6]}px` }}
              onClick={() => onOpen(src)}
              aria-label={`${t.paradeTitle} ${i + 1}`}
            >
              <Photo src={src} sizes="(max-width: 700px) 60vw, 22vw" alt="" loading="lazy" />
            </button>
          ))}
        </motion.div>
        <div className="festa-fuse" aria-hidden="true">
          <div className="festa-fuse-line" />
          <motion.div className="festa-fuse-burnt" style={{ width: fuse }}>
            <span className="festa-fuse-spark" />
          </motion.div>
          <div className="festa-fuse-labels">
            {t.phases.map((p) => (
              <span key={p}>{p}</span>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}

export const FestaGrid = React.forwardRef(function FestaGrid({ images, title, onOpen, toolbar, tone }, ref) {
  const { dict } = useLanguage();
  const t = dict.projectDetail.festa;
  return (
    <section className="festa-grid-wrap">
      <header className="festa-section-head festa-section-head--grid">
        <span>{t.gridTag}</span>
        <h2>{t.gridTitle}</h2>
        <p>{t.gridDesc.replace('{count}', images.length)}</p>
      </header>
      {toolbar && <div className="festa-grid-toolbar">{toolbar}</div>}
      {/* data-photo lets the gallery ruler find each photo */}
      <motion.div
        key={tone ?? 'all'}
        ref={ref}
        className="festa-grid"
        initial={tone == null ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        {images.map((src, i) => (
          <div key={src} className="festa-grid-item" data-photo={i}>
            <ProgressiveImage
              src={src}
              alt={`${title} — ${i + 1}`}
              className="festa-grid-img"
              sizes="(max-width: 700px) 50vw, 25vw"
              onClick={() => onOpen(src)}
            />
          </div>
        ))}
      </motion.div>
    </section>
  );
});
