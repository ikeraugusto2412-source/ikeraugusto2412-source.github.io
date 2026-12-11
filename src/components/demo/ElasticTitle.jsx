import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import usePrefersReducedMotion from '../../hooks/usePrefersReducedMotion';
import './demo.css';

/*
 * Elastic lettering: the letters drop in one at a time with a bounce, and the letters near the
 * pointer stretch downwards and spring back when it moves away.
 */
export default function ElasticTitle({ text, as = 'span', className = '', play = true, delay = 0 }) {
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
