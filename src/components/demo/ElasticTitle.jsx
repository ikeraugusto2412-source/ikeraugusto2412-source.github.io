import React, { useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion';
import ElasticLettering from '../../vendor/elastic-lettering/adapters/react/ElasticLettering.js';
import '../../vendor/elastic-lettering/src/styles.css';
import './demo.css';

// Uppercase titles (in Barlow every character works, accents included)
const DRAWABLE = /^[^a-záéíóúüñ]+$/;

/*
 * Uppercase titles use Tweakit's Elastic Lettering (src/vendor/elastic-lettering, licensed for
 * website use; accented capitals added): tall geometric letters that bounce in and stretch
 * under the pointer. Mixed-case titles (e.g. the italic "Augusto.") keep the version below.
 */
function TweakitTitle({ text, as, className, play, delay, align }) {
  const Tag = as;
  // The site's own typeface (Barlow) instead of Tweakit's geometric alphabet
  const options = useMemo(() => ({ font: 'barlow', text, ink: '#ffffff', width: 2400, height: 1000, stretch: 1, bounce: 0.65, stagger: 90 }), [text]);
  return (
    <Tag className={`elastic-title elastic-title--tweakit elastic-title--${align} ${className}`} data-el-align={align}>
      <span className="elastic-title-sr">{text}</span>
      {play && (
        // Room for the text at the heading's size (Barlow capitals ≈ 0.7em each, letter-spaced by the
        // runtime); the letters keep their proportions inside it
        <span className="elastic-title-box" style={{ width: `${(text.length * 0.78).toFixed(2)}em` }} aria-hidden="true">
          <ElasticLettering options={options} style={{ width: '100%', height: '100%' }} />
        </span>
      )}
    </Tag>
  );
}

/*
 * Elastic lettering: the letters drop in one at a time with a bounce, and the letters near the
 * pointer stretch downwards and spring back when it moves away.
 */
export default function ElasticTitle({ text, as = 'span', className = '', play = true, delay = 0, align = 'start' }) {
  if (DRAWABLE.test(String(text))) return <TweakitTitle text={String(text)} as={as} className={className} play={play} delay={delay} align={align} />;
  return <NativeTitle text={text} as={as} className={className} play={play} delay={delay} />;
}

function NativeTitle({ text, as, className, play, delay }) {
  const reduce = usePrefersReducedMotion();
  const ref = useRef(null);
  const Tag = motion[as] ?? motion.span;
  const letters = [...String(text)];

  const onMove = (e) => {
    if (reduce || !ref.current) return;
    ref.current.querySelectorAll('.elastic-letter').forEach((el) => {
      const r = el.getBoundingClientRect();
      const d = Math.abs(e.clientX - (r.left + r.width / 2));
      const pull = Math.max(0, 1 - d / Math.max(90, r.width * 1.6));
      el.style.setProperty('--stretch', (1 + pull * 0.42).toFixed(3));
    });
  };
  const onLeave = () => {
    ref.current?.querySelectorAll('.elastic-letter').forEach((el) => el.style.setProperty('--stretch', '1'));
  };

  return (
    <Tag ref={ref} className={`elastic-title ${className}`} aria-label={text} onPointerMove={onMove} onPointerLeave={onLeave}>
      {letters.map((ch, i) => (
        <motion.span
          key={i}
          className="elastic-letter"
          aria-hidden="true"
          initial={reduce ? false : { y: '-0.9em', opacity: 0 }}
          animate={play ? { y: 0, opacity: 1 } : undefined}
          transition={{ type: 'spring', stiffness: 520, damping: 14, mass: 0.9, delay: delay + i * 0.06 }}
        >
          <span className="elastic-letter-inner">{ch === ' ' ? ' ' : ch}</span>
        </motion.span>
      ))}
    </Tag>
  );
}
