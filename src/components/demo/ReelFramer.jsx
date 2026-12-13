import React, { useRef, useState } from 'react';
import './ReelFramer.css';

/*
 * Demo framing editor for the reel (dev server only). Shows the photo in the middle of the film
 * with the part a frame keeps; drag that box to choose the crop, then save. Values go to
 * src/data/reelFraming.json through the dev server.
 */
const FRAME = 560 / 373; // frame width / height

export default function ReelFramer({ gallery, value, onChange, all }) {
  const [open, setOpen] = useState(false);
  const [ratio, setRatio] = useState(1.5);
  const [status, setStatus] = useState('');
  const boxRef = useRef(null);
  const [fx, fy] = value;

  // Size of the kept area inside the photo, as a share of its width and height
  const keepW = ratio > FRAME ? FRAME / ratio : 1;
  const keepH = ratio > FRAME ? 1 : ratio / FRAME;
  const left = (1 - keepW) * (fx / 100);
  const top = (1 - keepH) * (fy / 100);

  const moveTo = (e) => {
    const r = boxRef.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const nx = keepW < 1 ? ((px - keepW / 2) / (1 - keepW)) * 100 : 50;
    const ny = keepH < 1 ? ((py - keepH / 2) / (1 - keepH)) * 100 : 50;
    const clamp = (n) => Math.round(Math.max(0, Math.min(100, n)));
    onChange([clamp(nx), clamp(ny)]);
    setStatus('');
  };

  const save = async () => {
    setStatus('Guardando…');
    try {
      const res = await fetch('/__reel-framing', { method: 'POST', body: JSON.stringify(all) });
      setStatus(res.ok ? 'Guardado ✓' : 'No se pudo guardar');
    } catch {
      setStatus('No se pudo guardar');
    }
  };

  if (!open) {
    return (
      <button type="button" className="rf-toggle" onClick={() => setOpen(true)}>
        [ ENCUADRE ]
      </button>
    );
  }

  return (
    <div className="rf-panel" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <div className="rf-head">
        <strong>{gallery.title}</strong>
        <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar">✕</button>
      </div>
      <p className="rf-help">Arrastra el recuadro: lo que queda dentro es lo que se ve en el carrete.</p>
      <div
        className="rf-photo"
        ref={boxRef}
        style={{ aspectRatio: ratio }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          moveTo(e);
        }}
        onPointerMove={(e) => e.buttons === 1 && moveTo(e)}
      >
        <img
          src={encodeURI(gallery.image)}
          alt=""
          draggable={false}
          onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
        />
        <span
          className="rf-keep"
          style={{ left: `${left * 100}%`, top: `${top * 100}%`, width: `${keepW * 100}%`, height: `${keepH * 100}%` }}
        />
      </div>
      <div className="rf-foot">
        <span>
          X {fx}% · Y {fy}%
        </span>
        <button type="button" className="rf-save" onClick={save}>
          Guardar todo
        </button>
      </div>
      {status && <p className="rf-status">{status}</p>}
    </div>
  );
}
