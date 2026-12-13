import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMotionValueEvent, useScroll } from 'framer-motion';
import { useLanguage } from '../context/LanguageContext';
import { sizedSrc } from '../lib/images';
import TileRise from '../vendor/tile-rise/adapters/react/TileRise.js';
import '../vendor/tile-rise/src/styles.css';
import './NextProject.css';

/*
 * End of a gallery (demo): Tweakit Tile Rise (src/vendor/tile-rise, licensed for website use).
 * Two full screens: an end card, then the next project's cover. Scrolling past the boundary
 * turns hundreds of tiles over, and their backs assemble the cover. Keep scrolling to the end and
 * you are taken into the next project; tapping "Enter" goes there straight away.
 */
const ENTER_AT = 0.985;

export default function NextProject({ project }) {
  const { dict, language, localePath } = useLanguage();
  const t = dict.projectDetail;
  const es = language === 'es';
  const navigate = useNavigate();
  const ref = useRef(null);
  const [entering, setEntering] = useState(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  const enter = () => {
    if (entering) return;
    setEntering(true);
    setTimeout(() => navigate(localePath(`/project/${project.id}`)), 500);
  };
  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    if (p >= ENTER_AT) enter();
  });

  const cover = sizedSrc(project.coverImage, Math.min(2048, window.innerWidth * (window.devicePixelRatio || 1)));

  return (
    <div ref={ref} className="next-tiles" aria-label={`${t.nextProject}: ${project.title}`}>
      <TileRise options={{ tileSize: 30, travel: 26, stagger: 70, gloss: 60, shade: 80, jointColor: '#0a0a0a' }}>
        <section className="next-face next-face--end">
          <span className="next-face-kicker">{es ? 'Fin de la galería' : 'End of the gallery'}</span>
          <p className="next-face-big">{es ? 'Sigue bajando' : 'Keep scrolling'}</p>
          <span className="next-face-hint">
            {t.nextProject}: {project.title} ↓
          </span>
        </section>
        <section className="next-face next-face--cover">
          <img src={cover} alt="" style={{ objectPosition: project.coverPosition || 'center' }} />
          <span className="next-face-shade" />
          <div className="next-face-title">
            <span>{t.nextProject}</span>
            {/* plain elements only: Tile Rise turns a section into tiles only if it can copy it
                (no buttons, no running animations, no ::before/::after content) */}
            <strong>{project.title}</strong>
            {project.subtitle && <em>{project.subtitle}</em>}
            <a
              className="next-face-enter"
              href={localePath(`/project/${project.id}`)}
              onClick={(e) => {
                e.preventDefault();
                enter();
              }}
            >
              {es ? 'Entrar' : 'Enter'} →
            </a>
          </div>
        </section>
      </TileRise>
    </div>
  );
}
