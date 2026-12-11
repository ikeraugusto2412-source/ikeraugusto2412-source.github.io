import React, { useEffect, useRef } from 'react';

/*
 * "Quadtree focus" for cover images: while the pointer is over a cover, the picture turns into
 * big blocks, finer blocks around the pointer, and is sharp right under it — like an autofocus
 * point you move around. It fades back to the plain photo when the pointer leaves.
 *
 * Usage: useFocusHover(ref) on an element that contains one <img> (object-fit: cover).
 */
export default function useFocusHover(ref, enabled = true) {
  useEffect(() => {
    const host = ref.current;
    if (!host || !enabled || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const canvas = document.createElement('canvas');
    canvas.className = 'focus-canvas';
    host.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const coarse = document.createElement('canvas');
    const mid = document.createElement('canvas');
    let img = null;
    let W = 0;
    let H = 0;
    let raf = 0;
    const p = { x: 0, y: 0 };

    // object-fit: cover source rectangle
    const cover = (iw, ih) => {
      const s = Math.max(W / iw, H / ih);
      const sw = W / s;
      const sh = H / s;
      return [(iw - sw) / 2, (ih - sh) / 2, sw, sh];
    };
    const pixelate = (c, block) => {
      const cw = Math.max(1, Math.round(W / block));
      const ch = Math.max(1, Math.round(H / block));
      c.width = cw;
      c.height = ch;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = true;
      x.drawImage(img, ...cover(img.naturalWidth, img.naturalHeight), 0, 0, cw, ch);
    };
    const prepare = () => {
      const r = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = Math.round(r.width * dpr);
      H = Math.round(r.height * dpr);
      canvas.width = W;
      canvas.height = H;
      pixelate(coarse, 34 * dpr);
      pixelate(mid, 11 * dpr);
    };
    const draw = () => {
      raf = 0;
      if (!img) return;
      const dpr = W / host.getBoundingClientRect().width;
      const x = p.x * dpr;
      const y = p.y * dpr;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(coarse, 0, 0, W, H);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 170 * dpr, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(mid, 0, 0, W, H);
      ctx.restore();
      // the sharp spot: let the real photo show through
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 78 * dpr, 0, Math.PI * 2);
      ctx.clip();
      ctx.clearRect(0, 0, W, H);
      ctx.restore();
      // a thin focus ring
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      ctx.arc(x, y, 78 * dpr, 0, Math.PI * 2);
      ctx.stroke();
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const enter = (e) => {
      const el = host.querySelector('img');
      if (!el) return;
      const src = el.currentSrc || el.src;
      const load = () => {
        prepare();
        move(e);
        canvas.classList.add('is-on');
      };
      if (img && img.src === src) load();
      else {
        img = new Image();
        img.onload = load;
        img.src = src;
      }
    };
    const move = (e) => {
      const r = host.getBoundingClientRect();
      p.x = e.clientX - r.left;
      p.y = e.clientY - r.top;
      schedule();
    };
    const leave = () => canvas.classList.remove('is-on');

    host.addEventListener('pointerenter', enter);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      host.removeEventListener('pointerenter', enter);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
      canvas.remove();
    };
  }, [ref, enabled]);
}

/* A cover wrapper with the focus effect */
export function FocusMedia({ className, children }) {
  const ref = useRef(null);
  useFocusHover(ref);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
