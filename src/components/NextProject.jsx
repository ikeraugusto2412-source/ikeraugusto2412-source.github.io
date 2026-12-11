import ElasticTitle from './demo/ElasticTitle';
import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { useLanguage } from '../context/LanguageContext';
import { sizedSrc } from '../lib/images';
import './NextProject.css';

/*
 * End of a gallery (after bunqlabs.com / daikifujita.com): the next project's cover grows from a
 * framed card to the full screen as you keep scrolling, and at the very end you are taken into
 * it. Tapping the cover goes there straight away.
 */
const ENTER_AT = 0.985;

export default function NextProject({ project }) {
  const { dict, localePath } = useLanguage();
  const t = dict.projectDetail;
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const ref = useRef(null);
  const [entering, setEntering] = useState(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  // Tile Rise (demo): the next cover assembles from tiles that rise and turn over as you scroll
  const tilesRef = useRef(null);
  const small = typeof window !== 'undefined' && window.innerWidth < 700;
  const COLS = small ? 6 : 10;
  const ROWS = small ? 9 : 6;
  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    tilesRef.current?.style.setProperty('--p', Math.min(1, p / 0.8).toFixed(4));
  });
  const titleY = useTransform(scrollYProgress, [0, 0.8], ['40%', '0%']);
  const bar = useTransform(scrollYProgress, [0.8, ENTER_AT], [0, 1]);

  const enter = () => {
    if (entering) return;
    setEntering(true);
    setTimeout(() => navigate(localePath(`/project/${project.id}`)), 650);
  };

  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    if (p >= ENTER_AT) enter();
  });

  return (
    <section ref={ref} className="next-project" aria-label={`${t.nextProject}: ${project.title}`}>
      <div className="next-project-sticky">
        <button
          type="button"
          className="next-project-media next-project-tiles"
          ref={tilesRef}
          onClick={enter}
          data-cursor-text="VIEW"
          aria-label={`${t.nextProject}: ${project.title}`}
          style={{ '--p': reduceMotion ? 1 : 0, '--cols': COLS, '--rows': ROWS, '--img': `url("${sizedSrc(project.coverImage, window.innerWidth * (window.devicePixelRatio || 1))}")`, '--pos': project.coverPosition || 'center' }}
        >
          {Array.from({ length: COLS * ROWS }, (_, i) => {
            const c = i % COLS;
            const r = Math.floor(i / COLS);
            return (
              <span
                key={i}
                className="tile"
                style={{
                  '--d': (((c + r) / (COLS + ROWS - 2)) * 0.6).toFixed(3),
                  backgroundPosition: `${(c / (COLS - 1)) * 100}% ${(r / (ROWS - 1)) * 100}%`,
                }}
              />
            );
          })}
          <span className="next-project-shade" />
        </button>
        <motion.div className="next-project-title" style={reduceMotion ? undefined : { y: titleY }} aria-hidden="true">
          <span>{t.nextProject}</span>
          <ElasticTitle as="strong" text={project.title} />
          {project.subtitle && <em>{project.subtitle}</em>}
        </motion.div>
        <div className="next-project-bar" aria-hidden="true">
          <motion.span style={{ scaleX: bar }} />
          <small>{t.nextHint}</small>
        </div>
        {entering && (
          <motion.div className="next-project-entering" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {t.nextEntering}
          </motion.div>
        )}
      </div>
    </section>
  );
}
