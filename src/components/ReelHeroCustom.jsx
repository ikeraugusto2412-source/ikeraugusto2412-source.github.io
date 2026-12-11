import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import useIntroReady from '../lib/introGate';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import { EASE, DUR, RISE } from './motion/tokens';
import Photo from './Photo';
import { GALLERIES } from './PlaybookHero';
import ElasticTitle from './demo/ElasticTitle';
import './ReelHero.css';

/*
 * Home as a roll of 35 mm film (replaces the playbook in this demo).
 * Every gallery is one frame on a continuous strip with sprocket holes, frame numbers and an
 * edge print. The frame in the middle is in colour, the rest in black and white. Wheel, drag
 * or swipe moves the film; the faster it moves the more the strip bends and ripples, then it
 * settles flat. Click a frame to open its gallery.
 */
const SETS = 3; // the roll is repeated three times so it can loop without an end

export default function ReelHeroCustom() {
  const { dict, language, localePath } = useLanguage();
  const navigate = useNavigate();
  const introReady = useIntroReady();
  const reduce = usePrefersReducedMotion();
  const reduceRef = useRef(reduce);
  useEffect(() => {
    reduceRef.current = reduce;
  }, [reduce]);

  const stageRef = useRef(null);
  const trackRef = useRef(null);
  const frameRefs = useRef([]);
  const st = useRef({ x: 0, target: 0, prev: 0, bend: 0, setW: 0, t: 0 });
  const drag = useRef({ on: false, moved: false, x: 0, y: 0 });
  const [center, setCenter] = useState(0);
  const centerRef = useRef(0);

  const frames = Array.from({ length: SETS }, () => GALLERIES).flat();
  const t = {
    title: language === 'es' ? 'EL CARRETE' : 'THE REEL',
    hint: dict.playbook.scrollHint,
    badge: dict.playbook.statusBadge,
    open: language === 'es' ? 'Abrir galería' : 'Open gallery',
  };

  useEffect(() => {
    const s = st.current;
    const measure = () => {
      if (!trackRef.current) return;
      s.setW = trackRef.current.scrollWidth / SETS;
      if (s.x === 0) {
        s.x = s.target = s.prev = -s.setW; // start on the middle copy
      }
    };
    measure();
    window.addEventListener('resize', measure);

    const stage = stageRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      const d = e.deltaY !== 0 ? e.deltaY : e.deltaX;
      s.target -= Math.sign(d) * Math.min(Math.abs(d), 90) * 1.5;
    };
    const onTouchStart = (e) => {
      drag.current = { on: true, moved: false, x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const onTouchMove = (e) => {
      const { clientX, clientY } = e.touches[0];
      const dx = drag.current.x - clientX;
      const dy = drag.current.y - clientY;
      drag.current.x = clientX;
      drag.current.y = clientY;
      const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      if (Math.abs(d) > 2) drag.current.moved = true;
      s.target -= d * 1.5;
    };
    const onUp = () => {
      drag.current.on = false;
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('touchstart', onTouchStart, { passive: true });
    stage.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('mouseup', onUp);

    let raf = 0;
    let last = performance.now();
    const loop = (now) => {
      const k = Math.min((now - last) / 16.67, 3);
      last = now;
      s.t += 0.05 * k;
      s.prev = s.x;
      s.x += (s.target - s.x) * (1 - Math.pow(1 - 0.08, k));
      const v = s.x - s.prev;
      // Bend follows speed with a little lag, and relaxes when the film stops
      const want = reduceRef.current ? 0 : Math.max(-1, Math.min(1, v / 28));
      s.bend += (want - s.bend) * 0.12 * k;

      if (s.setW > 0) {
        if (s.x < -s.setW * 2) {
          s.x += s.setW;
          s.target += s.setW;
          s.prev += s.setW;
        } else if (s.x > 0) {
          s.x -= s.setW;
          s.target -= s.setW;
          s.prev -= s.setW;
        }
      }
      if (trackRef.current) trackRef.current.style.transform = `translate3d(${s.x.toFixed(2)}px,0,0)`;

      // Per frame: distance from the middle of the screen drives colour and the bend
      const W = window.innerWidth;
      let best = 0;
      let bestD = Infinity;
      frameRefs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = (r.left + r.width / 2 - W / 2) / W; // -0.5 … 0.5 on screen
        const ad = Math.abs(d);
        if (ad < bestD) {
          bestD = ad;
          best = i;
        }
        if (ad > 1.2) return; // far off screen: nothing to paint
        const b = s.bend;
        const z = -Math.abs(b) * 420 * d * d;
        const ry = b * 24 * d;
        const ripple = Math.sin(d * 9 + s.t) * Math.abs(b) * 16;
        el.style.transform = `translate3d(0,${ripple.toFixed(1)}px,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg)`;
        el.style.setProperty('--colour', Math.max(0, 1 - ad * 5).toFixed(3)); // 1 in the middle, 0 a fifth away
      });
      if (best !== centerRef.current) {
        centerRef.current = best;
        setCenter(best);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('mouseup', onUp);
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('touchstart', onTouchStart);
      stage.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  const onMouseDown = (e) => {
    drag.current = { on: true, moved: false, x: e.clientX, y: e.clientY };
  };
  const onMouseMove = (e) => {
    if (!drag.current.on) return;
    const dx = e.clientX - drag.current.x;
    if (Math.abs(dx) > 4) drag.current.moved = true;
    drag.current.x = e.clientX;
    st.current.target += dx * 1.5;
  };
  const open = (item) => {
    if (!drag.current.moved && item.link) navigate(localePath(item.link));
  };

  const cur = frames[center] ?? GALLERIES[0];
  const curNum = (center % GALLERIES.length) + 1;

  return (
    <motion.div
      ref={stageRef}
      className="reel-stage"
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      initial="hidden"
      animate={introReady ? 'visible' : 'hidden'}
    >
      <motion.header
        className="reel-head"
        variants={{ hidden: { opacity: 0, y: RISE }, visible: { opacity: 1, y: 0, transition: { duration: DUR.slow, ease: EASE } } }}
      >
        <span className="reel-brand">IK®</span>
        <ElasticTitle as="h2" className="reel-title" text={t.title} play={introReady} delay={0.1} />
      </motion.header>

      <motion.div
        className="reel-viewport"
        variants={{ hidden: { opacity: 0, y: RISE * 2 }, visible: { opacity: 1, y: 0, transition: { duration: DUR.slow, delay: 0.2, ease: EASE } } }}
      >
        <div ref={trackRef} className="reel-track">
          {frames.map((item, i) => {
            const n = (i % GALLERIES.length) + 1;
            return (
              <button
                key={`${item.id}-${i}`}
                ref={(el) => (frameRefs.current[i] = el)}
                type="button"
                className={`reel-frame ${i === center ? 'is-center' : ''}`}
                onClick={() => open(item)}
                aria-label={`${item.title} — ${t.open}`}
                tabIndex={Math.floor(i / GALLERIES.length) === 1 ? 0 : -1}
                data-sound-hover
              >
                <span className="reel-edge reel-edge--top" aria-hidden="true">
                  <span className="reel-print">IK 400 · {String(n).padStart(2, '0')}</span>
                </span>
                <span className="reel-pic">
                  <Photo src={item.image} sizes="40vw" alt="" draggable="false" loading={i < GALLERIES.length * 2 ? 'eager' : 'lazy'} decoding="async" />
                </span>
                <span className="reel-edge reel-edge--bottom" aria-hidden="true">
                  <span className="reel-print">
                    {n}A <span className="reel-arrow">▸</span> {n + 1}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </motion.div>

      <motion.div
        className="reel-caption"
        variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { duration: DUR.standard, delay: 0.6, ease: EASE } } }}
        aria-live="polite"
      >
        <span className="reel-caption-num">{String(curNum).padStart(2, '0')}A</span>
        <span className="reel-caption-title">{cur.title}</span>
        <span className="reel-caption-field">
          {dict.playbook.galleries?.[cur.id]?.field || cur.field} · {dict.playbook.galleries?.[cur.id]?.count || cur.count}
        </span>
      </motion.div>

      <div className="reel-bar">
        <span>{t.badge}</span>
        <span>{t.hint}</span>
      </div>
    </motion.div>
  );
}
