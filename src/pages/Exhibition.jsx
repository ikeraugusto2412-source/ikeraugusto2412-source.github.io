import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import PageTransition from '../components/PageTransition';
import Footer from '../components/Footer';
import ElasticTitle from '../components/demo/ElasticTitle';
import { useLanguage } from '../context/LanguageContext';
import { projects } from '../data/projects';
import { HallwayGallery } from '../vendor/hallway-gallery/adapters/react/HallwayGallery.js';
import { configurationContract as hallContract } from '../vendor/hallway-gallery/src/configuration.js';
import '../vendor/hallway-gallery/src/styles.css';
import { BreathingPortrait } from '../vendor/breathing-portrait/adapters/react/BreathingPortrait.js';
import { configurationContract as portraitContract } from '../vendor/breathing-portrait/src/configuration.js';
import '../vendor/breathing-portrait/src/styles.css';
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

/* Tweakit Breathing Portrait (src/vendor/breathing-portrait, licensed for website use). Its field
   is position: fixed; the intro section is transformed, so the field fills the section only. */
function Portrait({ src, alt }) {
  const options = useMemo(
    () =>
      portraitContract.toRuntimeOptions(
        portraitContract.normalize({
          imageUrl: encodeURI(sizedSrc(src, 1280)),
          imageAlt: alt,
          focalX: 50,
          focalY: 62,
          tileWidth: 104,
          tileHeight: 104,
          gap: 4,
          seamColor: '#070707',
          mode: 'continuous',
          depth: 80,
          speed: 1.2,
        }),
      ),
    [src, alt],
  );
  return <BreathingPortrait className="expo-portrait" options={options} />;
}

export default function Exhibition() {
  const { language, localePath } = useLanguage();
  const navigate = useNavigate();
  const es = language === 'es';
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));
  const t = {
    tag: es ? '[ EXPOSICIÓN ]' : '[ EXHIBITION ]',
    title: es ? 'EXPOSICIÓN' : 'EXHIBITION',
    desc: es
      ? 'Las fotos que mejor me representan, colgadas como en una galería. Recorre el pasillo con la rueda o arrastrando; toca una foto para verla de cerca y entrar en su serie.'
      : 'The photographs that best represent me, hung as in a gallery. Walk the hallway with the wheel or by dragging; tap a photo to see it close up and open its series.',
  };

  // Tweakit Hallway Gallery (src/vendor/hallway-gallery, licensed for website use): framed prints,
  // no prices; the panel's button opens the photo's series instead of adding to a cart.
  const options = useMemo(
    () =>
      hallContract.toRuntimeOptions(
        hallContract.normalize({
          artworkCount: PICKS.length,
          imageUrls: PICKS.map(([, src]) => encodeURI(sizedSrc(src, 1280))),
          imageAlt: PICKS.map(([id]) => byId[id]?.title ?? ''),
          imageFit: 'natural',
          display: 'framed',
          frameColor: '#1c1b19',
          wallLabels: true,
          offerCanvas: false,
          offerWhiteCanvas: false,
          offerFramed: true,
          offerFloat: false,
        }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const artworks = PICKS.map(([id]) => {
    const p = byId[id];
    const cat = p && (typeof p.category === 'object' ? p.category[language] || p.category.en : p.category);
    return {
      title: p?.title ?? '',
      meta: [p?.location?.split(',')[0], p?.year].filter(Boolean).join(' · '),
      description: [cat, typeof p?.description === 'object' ? p.description[language] || p.description.en : p?.description].filter(Boolean),
    };
  });
  const shop = useMemo(
    () => ({
      labels: {
        add: es ? 'Ver la serie' : 'See the series',
        added: es ? 'Abriendo…' : 'Opening…',
        close: es ? 'Cerrar' : 'Close',
        view: es ? 'Ver' : 'View',
        gallery: es ? 'Pasillo de la exposición' : 'Exhibition hallway',
        finish: es ? 'Acabado' : 'Finish',
        finishes: { canvas: 'Canvas', 'white-canvas': 'White canvas', framed: es ? 'Enmarcada' : 'Framed', float: 'Float' },
      },
    }),
    [es],
  );

  return (
    <PageTransition>
      <div className="expo-page">
        <section className="expo-intro">
          <Portrait src={PORTRAIT} alt="Hugo Bravo" />
          <div className="expo-intro-copy">
            <span className="expo-tag">{t.tag}</span>
            <ElasticTitle as="h1" className="expo-title" text={t.title} delay={0.2} />
            <p>{t.desc}</p>
          </div>
        </section>

        <section className="hall-tweakit">
          <HallwayGallery
            options={options}
            shop={shop}
            artworks={artworks}
            style={{ height: '100svh' }}
            onAdd={(e) => {
              const id = PICKS[e?.detail?.index ?? e?.index]?.[0];
              if (id) setTimeout(() => navigate(localePath(`/project/${id}`)), 350);
            }}
          />
        </section>
        <Footer />
      </div>
    </PageTransition>
  );
}
