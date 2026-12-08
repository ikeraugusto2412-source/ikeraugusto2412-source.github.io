import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLanguage } from '../context/LanguageContext';
import ProgressiveImage from './ProgressiveImage';
import './FootballArchive.css';

/*
 * Club football gallery: the best frames first, then the match archive — one album per match.
 * Opening a photo calls onOpen(src, list) so the lightbox steps through that same list
 * (the best-of, or one match).
 *
 *   matches: [{ id, date: 'YYYY-MM' | season: '2025–26', title: { en, es }, photos: [...] }]
 */
const ease = [0.16, 1, 0.3, 1];

function TwoColumns({ images, alt, onOpen }) {
  return (
    <div className="project-gallery-columns football-columns">
      {[0, 1].map((col) => (
        <div key={col} className="gallery-col">
          {images.map((img, pos) => pos % 2 === col && (
            <div key={img} className="gallery-item-wrapper" style={{ order: pos }}>
              <ProgressiveImage
                src={img}
                alt={`${alt} ${pos + 1}`}
                className="gallery-item"
                sizes="(max-width: 640px) 100vw, 50vw"
                onClick={() => onOpen(img, images)}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function FootballArchive({ highlights = [], matches = [], clubName, byTeam = false, onOpen }) {
  const { dict, language } = useLanguage();
  const t = dict.projectDetail.football;
  const [matchId, setMatchId] = useState(null);
  const archiveRef = useRef(null);
  const match = matches.find((m) => m.id === matchId) ?? null;
  // Albums are matches, or (byTeam) one album per team of the club
  const [one, many] = byTeam ? [t.team, t.teams] : [t.match, t.matches];

  const monthYear = (ym) =>
    new Intl.DateTimeFormat(language === 'es' ? 'es-ES' : 'en-GB', { month: 'long', year: 'numeric' }).format(new Date(`${ym}-01T12:00:00`));
  const titleOf = (m) => m.title[language] ?? m.title.en;
  // A match shows its month; a whole-season team album shows the season
  const whenOf = (m) => (m.season ? `${t.season} ${m.season}` : monthYear(m.date));

  // Keep the archive's top in view when switching club or opening/closing an album
  const focusArchive = () => {
    const el = archiveRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const openMatch = (id) => {
    setMatchId(id);
    focusArchive();
  };
  const closeMatch = () => {
    setMatchId(null);
    focusArchive();
  };

  return (
    <div className="football-archive">
      <header className="video-stills-header football-head">
        <span className="video-stills-tag">{t.bestTag}</span>
        <h2>{t.bestTitle}</h2>
        <p>{t.bestDesc}</p>
      </header>
      <TwoColumns images={highlights} alt={t.bestTitle} onOpen={onOpen} />

      <section ref={archiveRef} className="football-matches" aria-labelledby="football-archive-title">
        <header className="video-stills-header football-head">
          <span className="video-stills-tag">{t.archiveTag}</span>
          <h2 id="football-archive-title">{byTeam ? t.archiveTitleTeams : t.archiveTitle}</h2>
          <p>{t.archiveDesc.replace('{matches}', `${matches.length} ${matches.length === 1 ? one : many}`)}</p>
        </header>

        <AnimatePresence mode="wait" initial={false}>
          {match ? (
            <motion.div
              key={match.id}
              className="football-album"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.4, ease }}
            >
              <div className="football-album-bar">
                <button type="button" className="football-back" onClick={closeMatch}>
                  ← {byTeam ? t.backTeams : t.back}
                </button>
                <div className="football-album-title">
                  <h3>{titleOf(match)}</h3>
                  <span>
                    {clubName} · {whenOf(match)} · {match.photos.length} {t.photos}
                  </span>
                </div>
              </div>
              <TwoColumns images={match.photos} alt={`${clubName} — ${titleOf(match)}`} onOpen={onOpen} />
            </motion.div>
          ) : (
            <motion.ul
              key="cards"
              className="football-cards"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.4, ease }}
            >
              {matches.map((m) => (
                <li key={m.id}>
                  <button type="button" className="football-card" onClick={() => openMatch(m.id)} aria-label={`${t.open}: ${titleOf(m)}`}>
                    <span className="football-card-img">
                      <ProgressiveImage src={m.photos[0]} alt="" sizes="(max-width: 640px) 100vw, 33vw" />
                    </span>
                    <span className="football-card-meta">
                      <span className="football-card-date">{whenOf(m)}</span>
                      <strong>{titleOf(m)}</strong>
                      <span className="football-card-count">
                        {m.photos.length} {t.photos} <span aria-hidden="true">→</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}
