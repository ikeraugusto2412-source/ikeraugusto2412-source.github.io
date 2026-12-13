import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import useIntroReady from '../lib/introGate';
import { EASE, DUR } from './motion/tokens';
import { GALLERIES } from './PlaybookHero';
import { Reelbend } from '../vendor/reelbend/adapters/react/Reelbend.js';
import { configurationContract } from '../vendor/reelbend/src/configuration.js';
import '../vendor/reelbend/src/styles.css';
import framing from '../data/reelFraming.json';
import ReelFramer from './demo/ReelFramer';
import './ReelHero.css';

/*
 * Home as a roll of 35 mm film (demo, replaces the playbook), with Tweakit's Reelbend runtime
 * (src/vendor/reelbend, licensed for website use). Each gallery cover is one frame: the film
 * unrolls, bends with speed, and the frame in the middle turns to colour. Below it, the gallery
 * in the middle and a button into it. Clicking a frame enlarges the picture.
 */
export default function ReelHero() {
  const { dict, language, localePath } = useLanguage();
  const navigate = useNavigate();
  const introReady = useIntroReady();
  const filmRef = useRef(null);
  const [center, setCenter] = useState(0);
  const es = language === 'es';
  // Crop point of each photo (% from left / top), set with the framing editor
  const [crop, setCrop] = useState(framing);
  const at = (g) => crop[g.id] ?? [50, 45];

  const options = useMemo(() => {
    const n = Math.min(GALLERIES.length, 12);
    return configurationContract.toRuntimeOptions(
      configurationContract.normalize({
        imageCount: n,
        frameWidth: 560,
        frameHeight: 373,
        corners: 4,
        wave: 45,
        scrollBend: 75,
        unroll: 1.8,
        filmColor: '#161616',
        edgePrint: 'IK 400 · IK-COM.COM',
        wheel: true,
        keyboard: true,
        mouseDrag: true,
        imageUrls: GALLERIES.slice(0, n).map((g) => encodeURI(g.image)),
        imageAlt: GALLERIES.slice(0, n).map((g) => g.title),
        focalX: GALLERIES.slice(0, n).map((g) => at(g)[0]),
        focalY: GALLERIES.slice(0, n).map((g) => at(g)[1]),
        ariaLabel: es ? 'Carrete con las galerías' : 'Film strip of the galleries',
      }),
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [es, crop]);

  // Which gallery sits in the middle: the frame with the most colour
  useEffect(() => {
    const id = setInterval(() => {
      const st = filmRef.current?.getState?.();
      const frames = st?.frames;
      if (!frames?.length) return;
      const best = frames.reduce((a, b) => ((b.colour ?? b.color ?? 0) > (a.colour ?? a.color ?? 0) ? b : a));
      const idx = best.picture ?? best.index ?? best.image;
      if (Number.isInteger(idx)) setCenter(idx % GALLERIES.length);
    }, 180);
    return () => clearInterval(id);
  }, []);

  // A tap on a frame opens that gallery (instead of enlarging the picture)
  const stageRef = useRef(null);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const onPick = (e) => {
      const g = GALLERIES[e.detail?.picture];
      if (!g) return;
      e.preventDefault();
      navigate(localePath(g.link));
    };
    el.addEventListener('reelbend:pick', onPick);
    return () => el.removeEventListener('reelbend:pick', onPick);
  }, [navigate, localePath]);

  const cur = GALLERIES[center] ?? GALLERIES[0];
  const g = dict.playbook.galleries?.[cur.id];

  return (
    <motion.div ref={stageRef} className="reel-stage reel-stage--tweakit" initial="hidden" animate={introReady ? 'visible' : 'hidden'}>

      <div className="reel-film">
        {introReady && <Reelbend ref={filmRef} options={options} style={{ height: '100%' }} />}
      </div>

      <motion.div
        className="reel-caption"
        variants={{ hidden: { opacity: 0 }, visible: { opacity: 1, transition: { duration: DUR.standard, delay: 0.8, ease: EASE } } }}
        aria-live="polite"
      >
        <span className="reel-caption-num">{String(center + 1).padStart(2, '0')}A</span>
        <span className="reel-caption-title">{cur.title}</span>
        <span className="reel-caption-field">
          {g?.field || cur.field} · {g?.count || cur.count}
        </span>
        <button type="button" className="about-bio-cta reel-open" onClick={() => navigate(localePath(cur.link))}>
          {es ? 'Abrir galería' : 'Open gallery'} →
        </button>
      </motion.div>

      {import.meta.env.DEV && (
        <ReelFramer gallery={cur} value={at(cur)} onChange={(v) => setCrop((c) => ({ ...c, [cur.id]: v }))} all={crop} />
      )}

      <div className="reel-bar">
        <span>{dict.playbook.statusBadge}</span>
        <span>{dict.playbook.scrollHint}</span>
      </div>
    </motion.div>
  );
}
