import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform, useMotionValueEvent } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import PageTransition from '../components/PageTransition';
import Footer from '../components/Footer';
import ElasticTitle from '../components/demo/ElasticTitle';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import { useLanguage } from '../context/LanguageContext';
import { projects } from '../data/projects';
import imageMeta from '../data/imageMeta.json';
import { sizedSrc } from '../lib/images';
import './Exhibition.css';

/*
 * Exhibition (demo).
 *  1. Breathing portrait: one portrait spread over an angled wall of tiles that float and tilt.
 *  2. The hallway: a white gallery corridor in 3D with the photos hung on both walls; scrolling
 *     walks you down it. Click a photo to open its gallery.
 * The selection is a placeholder until the photographer picks the 15–20 photos.
 */
const PORTRAIT = '/assets/hugo-bravo/webp/foto portada 1.webp';
const PICKS = [
  ['new-york', '/assets/ny/portada.webp'],
  ['fm-sitges-2025', '/assets/fm-sitges-2025/R6M22469.webp'],
  ['london', '/assets/london/webp/foto portada 2.webp'],
  ['norway', '/assets/Noruega/webp/_6M25407.webp'],
  ['the-weeknd', '/assets/the-weeknd/webp/fotoportada1.webp'],
  ['huck-knife-pro', '/assets/salomon/webp/portada.webp'],
  ['fm-sitges-2025', '/assets/fm-sitges-2025/R6M22753.webp'],
  ['tour-de-france', '/assets/tour-de-france/webp/portada1.webp'],
  ['hyrox-barcelona', '/assets/hyrox-barcelona/cover.webp'],
  ['new-york', '/assets/ny/12.webp'],
  ['fm-sitges-2025', '/assets/fm-sitges-2025/R6M23186.webp'],
  ['hugo-bravo', '/assets/hugo-bravo/webp/foto portada 2.webp'],
];

function BreathingPortrait({ src }) {
  const reduce = usePrefersReducedMotion();
  const COLS = 8;
  const ROWS = 11;
  const url = `url("${encodeURI(sizedSrc(src, 1280))}")`;
  return (
    <div className={`breathe ${reduce ? 'is-still' : ''}`} aria-hidden="true">
      <div className="breathe-wall" style={{ '--cols': COLS, '--rows': ROWS }}>
        {Array.from({ length: COLS * ROWS }, (_, i) => {
          const c = i % COLS;
          const r = Math.floor(i / COLS);
          return (
            <span
              key={i}
              className="breathe-tile"
              style={{
                backgroundImage: url,
                backgroundPosition: `${(c / (COLS - 1)) * 100}% ${(r / (ROWS - 1)) * 100}%`,
                animationDelay: `${(-((c * 0.37 + r * 0.61) % 1) * 6).toFixed(2)}s`,
                '--tilt': `${(((c * 7 + r * 3) % 5) - 2) * 1.6}deg`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function Exhibition() {
  const { language, localePath } = useLanguage();
  const navigate = useNavigate();
  const es = language === 'es';
  const hallRef = useRef(null);
  const worldRef = useRef(null);
  const [vw, setVw] = useState(1440);

  useLayoutEffect(() => {
    const r = () => setVw(window.innerWidth);
    r();
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);

  // Corridor geometry (px). Narrow screens get a narrower, lower corridor.
  const CW = vw < 700 ? 520 : 1100;
  const CH = vw < 700 ? 560 : 640;
  const GAP = vw < 700 ? 520 : 640;
  const L = GAP * (PICKS.length / 2 + 1.5);
  const { scrollYProgress } = useScroll({ target: hallRef, offset: ['start start', 'end end'] });
  const camZ = useTransform(scrollYProgress, [0, 1], [0, L - GAP * 0.9]);
  const sway = useTransform(scrollYProgress, (p) => Math.sin(p * Math.PI * 3) * 3);
  useMotionValueEvent(camZ, 'change', () => {});

  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));
  const t = {
    tag: es ? '[ EXPOSICIÓN ]' : '[ EXHIBITION ]',
    title: es ? 'EXPOSICIÓN' : 'EXHIBITION',
    desc: es
      ? 'Las fotos que mejor me representan, colgadas como en una galería. Baja para recorrer el pasillo; toca una foto para ver su serie.'
      : 'The photographs that best represent me, hung as in a gallery. Scroll to walk the hallway; tap a photo to see its series.',
    end: es ? 'Fin de la exposición' : 'End of the exhibition',
    all: es ? 'Ver todo el trabajo' : 'See all the work',
  };

  return (
    <PageTransition>
      <div className="expo-page">
        <section className="expo-intro">
          <BreathingPortrait src={PORTRAIT} />
          <div className="expo-intro-copy">
            <span className="expo-tag">{t.tag}</span>
            <ElasticTitle as="h1" className="expo-title" text={t.title} delay={0.2} />
            <p>{t.desc}</p>
          </div>
        </section>

        <section ref={hallRef} className="hall" style={{ height: `${PICKS.length * 55 + 120}vh` }}>
          <div className="hall-sticky">
            <motion.div className="hall-world" ref={worldRef} style={{ z: camZ, rotateY: sway, '--cw': `${CW}px`, '--ch': `${CH}px`, '--len': `${L}px` }}>
              <div className="hall-wall hall-wall--left" />
              <div className="hall-wall hall-wall--right" />
              <div className="hall-floor" />
              <div className="hall-ceiling" />
              <div className="hall-end" style={{ transform: `translate3d(-50%, -50%, ${-L}px)` }}>
                <span>{t.end}</span>
                <button type="button" className="about-bio-cta" onClick={() => navigate(localePath('/works'))}>
                  {t.all} →
                </button>
              </div>
              {PICKS.map(([id, src], i) => {
                const meta = imageMeta[src];
                const ratio = meta ? meta[0] / meta[1] : 1.5;
                const h = (vw < 700 ? 230 : 300) * (ratio < 1 ? 1.15 : 1);
                const w = Math.min(h * ratio, vw < 700 ? 300 : 440);
                const side = i % 2 === 0 ? -1 : 1;
                const z = -(GAP * 0.9 + Math.floor(i / 2) * GAP + (side > 0 ? GAP * 0.45 : 0));
                const p = byId[id];
                return (
                  <button
                    key={src}
                    type="button"
                    className="hall-art"
                    style={{
                      width: w,
                      height: h,
                      transform: `translate3d(${side * (CW / 2 - 4) - w / 2}px, ${-h / 2 - 20}px, ${z}px) rotateY(${side * -90}deg)`,
                    }}
                    onClick={() => p && navigate(localePath(`/project/${id}`))}
                    aria-label={p?.title}
                  >
                    <img src={encodeURI(sizedSrc(src, 1280))} alt="" loading="lazy" draggable="false" />
                    <span className="hall-plate">
                      <b>{p?.title}</b>
                      <small>
                        {p?.location?.split(',')[0]} · {p?.year}
                      </small>
                    </span>
                  </button>
                );
              })}
            </motion.div>
          </div>
        </section>
        <Footer />
      </div>
    </PageTransition>
  );
}
