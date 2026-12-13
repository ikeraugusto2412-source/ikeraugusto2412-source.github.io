import React, { useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import PageTransition from '../components/PageTransition';
import { useLanguage } from '../context/LanguageContext';
import useScrollLock from '../hooks/useScrollLock';
import { projects } from '../data/projects';
import { sizedSrc } from '../lib/images';
import './Archive.css';

/*
 * Archive (demo): the galleries as VHS tapes on a curved shelf that recedes into depth.
 * The centre tape turns to show its cover; clicking it grows a sheet of paper out of the cover
 * into a detail page whose poster bleeds in like ink. Spines and covers are drawn in CSS from the
 * gallery covers. Shelf order is chronological; years are approximate (placeholders).
 */
const SHELF = [
  // id, position on the timeline (year), cover photo
  ['the-weeknd', 2023.55, '/assets/the-weeknd/webp/fotoportada1.webp'],
  ['new-york', 2024.6, '/assets/ny/portada.webp'],
  ['london', 2025.25, '/assets/london/webp/foto portada 2.webp'],
  ['fm-sitges-2025', 2025.62, '/assets/fm-sitges-2025/R6M22469.webp'],
  ['norway', 2026.05, '/assets/Noruega/webp/_6M25407.webp'],
  ['huck-knife-pro', 2026.13, '/assets/salomon/webp/portada.webp'],
  ['hyrox-barcelona', 2026.22, '/assets/hyrox-barcelona/cover.webp'],
  ['vie-nuit', 2026.3, '/assets/vie-nuit/cover.webp'],
  ['hugo-bravo', 2026.4, '/assets/hugo-bravo/webp/foto portada 1.webp'],
  ['tour-de-france', 2026.52, '/assets/tour-de-france/webp/portada1.webp'],
];
const START = 3; // opens on Festa Major
const COPIES = 3;
const YEAR0 = 2023;
const YEAR1 = 2027;
const MONTHS = (YEAR1 - YEAR0) * 12;
// Worn cardboard tones for the spines: [background, ink]
const TONES = [
  ['#1c1b19', '#efe8da'],
  ['#e8e0cf', '#141414'],
  ['#25389c', '#efe8da'],
  ['#b5402b', '#f4eee3'],
  ['#d6c7a4', '#141414'],
  ['#2e2c28', '#e3b84c'],
];
// Ink blots of the detail poster: cx, cy, delay (ms)
const BLOTS = [
  [150, 330, 0],
  [340, 600, 120],
  [250, 120, 220],
  [90, 760, 300],
  [400, 250, 360],
  [260, 860, 420],
  [230, 470, 180],
];
const P = 1400; // CSS perspective of the shelf
const EASE = 'cubic-bezier(.2,.8,.2,1)';

const mod = (a, n) => ((a % n) + n) % n;
const smooth = (x) => x * x * (3 - 2 * x);

export default function Archive() {
  useScrollLock(true);
  const { language, localePath, t } = useLanguage();
  const navigate = useNavigate();
  const tx = t('vhs');

  const films = useMemo(() => {
    const byId = Object.fromEntries(projects.map((p) => [p.id, p]));
    return SHELF.map(([id, year, cover]) => {
      const p = byId[id] ?? {};
      return {
        id,
        year,
        cover: encodeURI(sizedSrc(cover, 1280)),
        pos: p.coverPosition || 'center',
        title: (p.title ?? id).toUpperCase(),
        sub: (p.subtitle ?? '').toUpperCase(),
        category: (p.category?.[language] ?? '').toUpperCase(),
        desc: p.description?.[language] ?? '',
        place: p.location ?? '',
        yearLabel: p.year ?? '',
        video: p.type === 'video',
        link: `/project/${id}`,
      };
    });
  }, [language]);

  const N = films.length;
  const M = N * COPIES;

  const rootRef = useRef(null);
  const probeRef = useRef(null);
  const shelfRef = useRef(null);
  const tapeEls = useRef([]);
  const ringRef = useRef(null);
  const dotRef = useRef(null);
  const capRefs = useRef({});
  const detailRef = useRef(null);
  const dRefs = useRef({});
  const posterRef = useRef(null);
  const blotRefs = useRef([]);
  const closeRef = useRef(null);
  const current = useRef(null);
  const api = useRef({});
  const motion = useRef({ s: START + N, T: START + N });

  useEffect(() => {
    const root = rootRef.current;
    const shelf = shelfRef.current;
    const detail = detailRef.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const st = motion.current;
    const HALF = M / 2;
    const lift = new Float32Array(M);
    const caps = capRefs.current;

    let H = 0, ws = 0, d = 0, gap = 0, U = 1, W = 0, cyPx = 0;
    let XS = [0];
    const measure = () => {
      H = probeRef.current.getBoundingClientRect().height;
      ws = (H * 142) / 840;
      d = (H * 474) / 900;
      gap = H * 0.035;
      W = window.innerWidth;
      U = H * (W < 768 ? 1.05 : 1.3);
      XS = [];
      let acc = 0;
      for (let u = 0; u <= 3 * U; u += 2) {
        XS.push(acc);
        acc += 2 / (1 + Math.pow(u / U, 1.6));
      }
      const r = shelf.getBoundingClientRect();
      cyPx = r.top + r.height / 2;
      root.style.setProperty('--hpx', `${H}px`);
      root.style.setProperty('--ws', `${ws}px`);
      root.style.setProperty('--d', `${d}px`);
    };
    measure();

    const xsc = (u) => Math.sign(u) * XS[Math.min(XS.length - 1, Math.floor(Math.abs(u) / 2))];
    const rel = (v, s) => {
      let r = mod(v - s, M);
      if (r >= HALF) r -= M;
      return r;
    };
    const B = (r) => (Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * 0.5);
    const F = (r) => r * (ws + gap) + (d - ws + 1.4 * gap) * B(r);
    const scl = (u) => 1 / (1 + Math.pow(Math.abs(u) / U, 1.6));

    // Caption: each line slides through its mask
    const swap = (mask, text, dir) => {
      if (!mask) return;
      const olds = [...mask.children];
      const span = document.createElement('span');
      span.className = 'vhs-line';
      span.textContent = text;
      mask.appendChild(span);
      if (reduced || !dir) {
        olds.forEach((o) => o.remove());
        return;
      }
      const opts = { duration: 650, easing: EASE, fill: 'both' };
      span.animate([{ transform: `translateY(${dir * 105}%)` }, { transform: 'translateY(0)' }], opts);
      olds.forEach((o) => {
        const now = getComputedStyle(o).transform;
        const a = o.animate(
          [{ transform: now === 'none' ? 'translateY(0)' : now }, { transform: `translateY(${-dir * 105}%)` }],
          opts,
        );
        a.onfinish = () => o.remove();
      });
    };
    let active = -1;
    const caption = (dir) => {
      const f = films[active];
      const c = caps;
      swap(c.title, f.title, dir);
      swap(c.sub, f.sub, dir);
      swap(c.year, `${f.yearLabel} — ${f.category}`, dir);
    };

    // Detail sheet
    let open = false;
    let inkStart = null;
    const coverRect = () => tapeEls.current[mod(Math.round(st.T), M)]?.querySelector('.vhs-cv')?.getBoundingClientRect();
    const inset = (r) =>
      r
        ? `inset(${r.top}px ${W - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round 3px)`
        : 'inset(50% 50% 50% 50% round 3px)';
    const openDetail = () => {
      if (open) return;
      st.T = Math.round(st.T);
      const f = films[mod(st.T, N)];
      current.current = f;
      const D = dRefs.current;
      D.sub.textContent = f.sub;
      D.title.textContent = f.title;
      D.meta.textContent = [f.yearLabel, f.category, f.place].filter(Boolean).join(' / ');
      D.desc.textContent = f.desc;
      D.cta.textContent = f.video ? tx.seeVideo : tx.seeSeries;
      posterRef.current.setAttribute('href', f.cover);
      blotRefs.current.forEach((c) => c?.setAttribute('r', '0'));
      const from = inset(coverRect());
      detail.hidden = false;
      open = true;
      detail.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      detail.animate([{ clipPath: from }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], {
        duration: reduced ? 1 : 1050,
        easing: 'cubic-bezier(.76,0,.18,1)',
        fill: 'both',
      });
      detail.querySelectorAll('.vhs-d-line').forEach((l, i) =>
        l.animate([{ transform: 'translateY(110%)' }, { transform: 'translateY(0)' }], {
          duration: reduced ? 1 : 900,
          delay: reduced ? 0 : 620 + i * 75,
          easing: EASE,
          fill: 'both',
        }),
      );
      inkStart = performance.now() - (reduced ? 5000 : 0);
      closeRef.current?.focus({ preventScroll: true });
    };
    const closeDetail = () => {
      if (!open || detail.dataset.closing) return;
      detail.dataset.closing = '1';
      const a = detail.animate([{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: inset(coverRect()) }], {
        duration: reduced ? 1 : 850,
        easing: 'cubic-bezier(.76,0,.18,1)',
        fill: 'both',
      });
      a.onfinish = () => {
        detail.hidden = true;
        detail.getAnimations({ subtree: true }).forEach((x) => x.cancel());
        delete detail.dataset.closing;
        open = false;
        inkStart = null;
      };
    };

    const step = (n) => {
      if (open) return;
      st.T = Math.round(st.T) + n;
    };
    const goToFilm = (i) => {
      const cur = Math.round(st.T);
      let delta = mod(i - mod(cur, N), N);
      if (delta > N / 2) delta -= N;
      st.T = cur + delta;
    };
    api.current = { step, openDetail, closeDetail, goToFilm };

    // Pointer: drag the shelf, tap a tape, hover lifts it
    let mx = W / 2;
    let my = cyPx;
    let hoverV = -1;
    let drag = null;
    let dragging = false;
    // 3D faces aren't reliably hit-tested, so find the tape under the pointer from the faces'
    // projected boxes (frontmost wins)
    const tapeAt = (x, y) => {
      let best = null;
      let bestZ = -Infinity;
      tapeEls.current.forEach((el) => {
        if (!el || el.style.visibility === 'hidden') return;
        const z = Number(el.style.zIndex) || 0;
        if (z <= bestZ) return;
        const face = Math.abs(rel(Number(el.dataset.v), st.s)) < 0.5 ? '.vhs-cv' : '.vhs-sp';
        const r = el.querySelector(face)?.getBoundingClientRect();
        if (r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
          best = el;
          bestZ = z;
        }
      });
      return best;
    };
    const onDown = (e) => {
      if (open || e.button !== 0) return;
      drag = { x: e.clientX, T0: st.T, id: e.pointerId, moved: false };
    };
    const onMove = (e) => {
      mx = e.clientX;
      my = e.clientY;
      const tape = !drag && shelf.contains(e.target) ? tapeAt(mx, my) : null;
      hoverV = tape ? Number(tape.dataset.v) : -1;
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) {
        drag.moved = true;
        dragging = true;
        root.classList.add('is-dragging');
      }
      if (drag.moved) st.T = drag.T0 - dx / (ws + gap);
    };
    const onUp = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const was = drag;
      drag = null;
      dragging = false;
      root.classList.remove('is-dragging');
      if (was.moved) {
        st.T = Math.round(st.T);
        return;
      }
      const tape = tapeAt(e.clientX, e.clientY);
      if (!tape) return;
      const r = rel(Number(tape.dataset.v), st.T);
      if (Math.abs(r) < 0.5) openDetail();
      else st.T = Math.round(st.T + r);
    };
    let snap = 0;
    const onWheel = (e) => {
      if (open) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      st.T += (delta / (ws + gap)) * 0.5;
      clearTimeout(snap);
      snap = setTimeout(() => {
        st.T = Math.round(st.T);
      }, 160);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') closeDetail();
      if (open) return;
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Enter' && !e.target.closest?.('a,button')) openDetail();
    };
    shelf.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', measure);

    // One frame loop for everything
    let tiltX = 0;
    let tiltY = 0;
    let dotYear = films[mod(Math.round(st.s), N)].year;
    let last = performance.now();
    let raf = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const k = dragging ? 18 : 5.2;
      st.s = reduced ? st.T : st.s + (st.T - st.s) * (1 - Math.exp(-k * dt));
      if (Math.abs(st.T - st.s) < 1e-4) st.s = st.T;
      if (Math.abs(st.s) > 4 * M) {
        const shift = Math.round(st.s / M) * M;
        st.s -= shift;
        st.T -= shift;
        if (drag) drag.T0 -= shift;
      }

      const act = mod(Math.round(st.s), N);
      if (act !== active) {
        const dir = active === -1 ? 0 : Math.sign(st.T - st.s) || 1;
        active = act;
        caption(dir);
      }

      const settled = Math.abs(st.T - st.s) < 0.3 && !open;
      const onCover = settled && Math.abs(mx - W / 2) < 0.55 * d && Math.abs(my - cyPx) < 0.55 * H;
      root.classList.toggle('is-on-cover', onCover);
      const ty = onCover ? ((mx - W / 2) / (0.55 * d)) * 8 : ((mx - W / 2) / W) * 4;
      const tX = onCover ? (-(my - cyPx) / (H / 2)) * 5 : 0;
      const te = reduced ? 1 : 1 - Math.exp(-7 * dt);
      tiltY += (ty - tiltY) * te;
      tiltX += (tX - tiltX) * te;

      const le = reduced ? 1 : 1 - Math.exp(-12 * dt);
      for (let v = 0; v < M; v++) {
        const el = tapeEls.current[v];
        if (!el) continue;
        const r = rel(v, st.s);
        const u = F(r);
        if (Math.abs(u) > U * 1.95) {
          el.style.visibility = 'hidden';
          continue;
        }
        el.style.visibility = '';
        const o = smooth(Math.max(0, 1 - Math.abs(r)));
        const want = v === hoverV && Math.abs(r) > 0.5 && !dragging ? 1 : 0;
        lift[v] += (want - lift[v]) * le;
        const sc = scl(u);
        const kk = 1 / sc;
        const z = P * (1 - kk) + o * H * 0.1;
        const x = xsc(u) * kk;
        const y = (H * 0.5 * (1 - sc) * 0.42 + o * H * 0.012 - lift[v] * H * 0.05) * kk;
        const ry = Math.sign(u) * Math.min(1, Math.abs(u) / U) * 26 * (1 - o) - 90 * o + tiltY * o;
        el.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${tiltX * o}deg) rotateY(${ry}deg)`;
        el.style.zIndex = String(Math.max(1, Math.round(6000 + z)));
        el.style.setProperty('--sh-sp', String(Math.min(0.6, o * 0.55 + (1 - sc) * 0.32)));
        el.style.setProperty('--sh-cv', String((1 - o) * 0.82));
      }

      const ring = ringRef.current;
      if (ring) {
        const rs = open ? 0 : smooth(Math.max(0, 1 - Math.abs(st.T - st.s) * 3));
        ring.style.left = `${W / 2 - d / 2 - 6}px`;
        ring.style.top = `${cyPx + 0.36 * H}px`;
        ring.style.transform = `translate(-50%,-50%) scale(${rs})`;
      }

      const f0 = Math.floor(st.s);
      const fr = st.s - f0;
      const a = films[mod(f0, N)].year;
      const b = films[mod(f0 + 1, N)].year;
      const yr = b < a ? (fr < 0.5 ? a : b) : a + (b - a) * fr;
      dotYear = Math.abs(yr - dotYear) > 0.7 || reduced ? yr : dotYear + (yr - dotYear) * (1 - Math.exp(-14 * dt));
      if (dotRef.current) dotRef.current.style.left = `${((dotYear - YEAR0) / (YEAR1 - YEAR0)) * 100}%`;

      if (inkStart !== null) {
        const tt = now - inkStart;
        blotRefs.current.forEach((c, i) => {
          const p = Math.min(1, Math.max(0, (tt - 520 - BLOTS[i][2]) / 1250));
          c?.setAttribute('r', String(720 * (1 - Math.pow(1 - p, 3))));
        });
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(snap);
      shelf.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', measure);
      Object.values(caps).forEach((m) => m && (m.textContent = ''));
    };
  }, [films, N, M, tx]);

  const onTimeline = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const year = YEAR0 + ((e.clientX - r.left) / r.width) * (YEAR1 - YEAR0);
    let best = 0;
    films.forEach((f, i) => {
      if (Math.abs(f.year - year) < Math.abs(films[best].year - year)) best = i;
    });
    api.current.goToFilm?.(best);
  };

  const ticks = Array.from({ length: MONTHS + 1 }, (_, i) => i);

  return (
    <PageTransition>
      <main className="vhs-page" ref={rootRef}>
        <h1 className="vhs-sr">{tx.srTitle}</h1>
        <span className="vhs-probe" ref={probeRef} aria-hidden="true" />
        <div className="vhs-grain" aria-hidden="true" />
        <div className="vhs-kanji vhs-kanji--l" aria-hidden="true">写真</div>
        <div className="vhs-kanji vhs-kanji--r" aria-hidden="true">の記憶</div>
        <div className="vhs-floor" aria-hidden="true" />

        <section className="vhs-shelf" ref={shelfRef} aria-label={tx.srTitle}>
          <div className="vhs-stage">
            {Array.from({ length: M }, (_, v) => {
              const f = films[v % N];
              const [bg, fg] = TONES[(v % N) % TONES.length];
              const pic = { backgroundImage: `url("${f.cover}")`, backgroundPosition: f.pos };
              return (
                <div
                  className="vhs-tape"
                  key={v}
                  data-v={v}
                  ref={(el) => {
                    tapeEls.current[v] = el;
                  }}
                >
                  <div className="vhs-face vhs-sp" style={{ '--bg': bg, '--fg': fg }}>
                    <span className="vhs-sp-pic" style={pic} />
                    <span className="vhs-sp-title" style={{ '--len': Math.max(8, f.title.length) }}>{f.title}</span>
                    <span className="vhs-sp-name">IKER AUGUSTO</span>
                    <span className="vhs-sp-badge">VHS</span>
                  </div>
                  <div className="vhs-face vhs-cv">
                    <span className="vhs-cv-by">{tx.by}</span>
                    <span className="vhs-cv-title">{f.title}</span>
                    <span className="vhs-cv-pic" style={pic} />
                    <span className="vhs-cv-foot">
                      <b>VHS</b>
                      <i>{f.yearLabel}</i>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <button
          type="button"
          className="vhs-ring"
          ref={ringRef}
          aria-label={tx.play}
          onClick={() => api.current.openDetail?.()}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 1.5 L10.5 6 L3 10.5 Z" />
          </svg>
        </button>

        <div className="vhs-caption" aria-live="polite">
          <span className="vhs-mask vhs-mask--title" ref={(el) => (capRefs.current.title = el)} />
          <span className="vhs-mask vhs-mask--sub" ref={(el) => (capRefs.current.sub = el)} />
          <span className="vhs-rule" />
          <span className="vhs-mask vhs-mask--year" ref={(el) => (capRefs.current.year = el)} />
        </div>
        <button type="button" className="vhs-arrow vhs-arrow--prev" aria-label={tx.prev} onClick={() => api.current.step?.(-1)}>
          <svg viewBox="0 0 24 12" aria-hidden="true">
            <path d="M6 1L1 6l5 5M1 6h23" />
          </svg>
        </button>
        <button type="button" className="vhs-arrow vhs-arrow--next" aria-label={tx.next} onClick={() => api.current.step?.(1)}>
          <svg viewBox="0 0 24 12" aria-hidden="true">
            <path d="M18 1l5 5-5 5M23 6H0" />
          </svg>
        </button>

        <div className="vhs-timeline" role="slider" aria-label={tx.timeline} aria-valuemin={YEAR0} aria-valuemax={YEAR1} tabIndex={-1} onClick={onTimeline}>
          <span className="vhs-tl-line" />
          {ticks.map((i) => {
            const major = i % 12 === 0;
            return (
              <span key={i} className={`vhs-tick${major ? ' vhs-tick--major' : i % 3 === 0 ? ' vhs-tick--q' : ''}`} style={{ left: `${(i / MONTHS) * 100}%` }}>
                {major && <em>{YEAR0 + i / 12}</em>}
              </span>
            );
          })}
          <span className="vhs-tl-dot" ref={dotRef} />
        </div>
        <p className="vhs-hint">{tx.hint}</p>

        <div className="vhs-detail" ref={detailRef} hidden role="dialog" aria-modal="true" aria-label={tx.srTitle}>
          <button type="button" className="vhs-close vhs-box" ref={closeRef} onClick={() => api.current.closeDetail?.()}>
            {tx.close} / 閉じる
          </button>
          <div className="vhs-d-text">
            <span className="vhs-d-mask"><span className="vhs-d-line vhs-d-sub" ref={(el) => (dRefs.current.sub = el)} /></span>
            <span className="vhs-d-mask"><span className="vhs-d-line vhs-d-title" ref={(el) => (dRefs.current.title = el)} /></span>
            <span className="vhs-d-mask"><span className="vhs-d-line vhs-d-meta" ref={(el) => (dRefs.current.meta = el)} /></span>
            <span className="vhs-d-mask"><span className="vhs-d-line vhs-d-desc" ref={(el) => (dRefs.current.desc = el)} /></span>
            <span className="vhs-d-mask"><span className="vhs-d-line vhs-d-credit">{tx.credit} 作品</span></span>
            <span className="vhs-d-mask">
              <button
                type="button"
                className="vhs-d-line vhs-d-cta"
                ref={(el) => (dRefs.current.cta = el)}
                onClick={() => current.current && navigate(localePath(current.current.link))}
              />
            </span>
          </div>
          <svg className="vhs-poster" viewBox="0 0 474 900" aria-hidden="true">
            <defs>
              <filter id="vhs-ink" x="-20%" y="-20%" width="140%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="3" seed="7" />
                <feDisplacementMap in="SourceGraphic" scale="120" xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <mask id="vhs-ink-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="474" height="900">
                <g filter="url(#vhs-ink)" fill="#fff">
                  {BLOTS.map(([cx, cy], i) => (
                    <circle key={i} cx={cx} cy={cy} r="0" ref={(el) => (blotRefs.current[i] = el)} />
                  ))}
                </g>
              </mask>
              <clipPath id="vhs-poster-clip">
                <rect width="474" height="900" />
              </clipPath>
            </defs>
            <g clipPath="url(#vhs-poster-clip)">
              <image ref={posterRef} width="474" height="900" preserveAspectRatio="xMidYMid slice" mask="url(#vhs-ink-mask)" />
            </g>
          </svg>
        </div>
      </main>
    </PageTransition>
  );
}
