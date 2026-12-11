import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import PageTransition from '../components/PageTransition';
import Footer from '../components/Footer';
import Photo from '../components/Photo';
import ElasticTitle from '../components/demo/ElasticTitle';
import { useLanguage } from '../context/LanguageContext';
import { projects } from '../data/projects';
import './Filmography.css';

/*
 * Filmography (demo): the video projects as VHS tapes on a curved shelf. The tape in front shows
 * its sleeve; the others turn away on the curve. Arrows, keys, a drag or a click on a side tape
 * brings it to the front; the front tape opens its project.
 */
const dur = (iso) => {
  const m = /PT(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || '');
  if (!m) return '';
  const s = Number(m[1] || 0) * 60 + Number(m[2] || 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function Filmography() {
  const { language, localePath } = useLanguage();
  const navigate = useNavigate();
  const tapes = projects.filter((p) => p.type === 'video');
  const [active, setActive] = useState(0);
  const es = language === 'es';
  const t = {
    tag: es ? '[ FILMOGRAFÍA ]' : '[ FILMOGRAPHY ]',
    title: es ? 'EN CINTA' : 'ON TAPE',
    desc: es ? 'Mis vídeos, como cintas de videoclub. Elige una y dale al play.' : 'My films, as video-store tapes. Pick one and press play.',
    play: es ? 'Ver' : 'Play',
    prev: es ? 'Cinta anterior' : 'Previous tape',
    next: es ? 'Cinta siguiente' : 'Next tape',
  };

  const go = useCallback((dir) => setActive((a) => (a + dir + tapes.length) % tapes.length), [tapes.length]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'Enter') navigate(localePath(`/project/${tapes[active].id}`));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, active, tapes, navigate, localePath]);

  const cur = tapes[active];
  const cat = (p) => (typeof p.category === 'object' ? p.category[language] || p.category.en : p.category);

  return (
    <PageTransition>
      <div className="vhs-page">
        <header className="vhs-head">
          <span className="vhs-tag">{t.tag}</span>
          <ElasticTitle as="h1" className="vhs-title" text={t.title} delay={0.15} />
          <p>{t.desc}</p>
        </header>

        <div className="vhs-shelf" aria-roledescription="carousel">
          <motion.div
            className="vhs-ring"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) go(1);
              else if (info.offset.x > 60) go(-1);
            }}
          >
            {tapes.map((p, i) => {
              let o = i - active;
              if (o > tapes.length / 2) o -= tapes.length;
              if (o < -tapes.length / 2) o += tapes.length;
              const front = o === 0;
              return (
                <motion.button
                  key={p.id}
                  type="button"
                  className={`vhs-tape ${front ? 'is-front' : ''}`}
                  animate={{
                    x: `${o * 78}%`,
                    z: front ? 60 : -220 - Math.abs(o) * 40,
                    rotateY: o * -38,
                    scale: front ? 1 : 0.82,
                    opacity: Math.abs(o) > 2 ? 0 : 1,
                  }}
                  transition={{ type: 'spring', stiffness: 160, damping: 22 }}
                  style={{ zIndex: 10 - Math.abs(o) }}
                  onClick={() => (front ? navigate(localePath(`/project/${p.id}`)) : setActive(i))}
                  aria-label={front ? `${t.play}: ${p.title}` : p.title}
                  data-cursor-text={front ? 'PLAY' : undefined}
                >
                  <span className="vhs-case">
                    <span className="vhs-spine" aria-hidden="true">
                      <span>{p.title}</span>
                      <small>{p.year}</small>
                    </span>
                    <span className="vhs-front">
                      <Photo src={p.reel?.poster ?? p.coverImage} sizes="320px" alt="" loading="eager" />
                      <span className="vhs-band" aria-hidden="true">
                        <b>VHS</b>
                        <i>HQ</i>
                      </span>
                      <span className="vhs-sleeve-title" aria-hidden="true">
                        <strong>{p.title}</strong>
                        <small>{p.subtitle}</small>
                      </span>
                      <span className="vhs-sticker" aria-hidden="true">
                        {dur(p.videoMeta?.duration)} · 4K
                      </span>
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </motion.div>
          <button type="button" className="vhs-arrow vhs-arrow--prev" onClick={() => go(-1)} aria-label={t.prev}>
            ‹
          </button>
          <button type="button" className="vhs-arrow vhs-arrow--next" onClick={() => go(1)} aria-label={t.next}>
            ›
          </button>
        </div>

        <motion.div key={cur.id} className="vhs-info" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <span className="vhs-info-num">
            {String(active + 1).padStart(2, '0')} / {String(tapes.length).padStart(2, '0')}
          </span>
          <h2>{cur.title}</h2>
          <p>
            {cat(cur)} · {cur.year} · {cur.format}
          </p>
          <button type="button" className="about-bio-cta vhs-play" onClick={() => navigate(localePath(`/project/${cur.id}`))}>
            ▶ {t.play}
          </button>
        </motion.div>
        <Footer />
      </div>
    </PageTransition>
  );
}
