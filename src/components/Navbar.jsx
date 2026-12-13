import { motion, AnimatePresence, useMotionValue, animate } from 'framer-motion';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { splitLang } from '../lib/i18nPath';
import useSoundEnabled from '../audio/useSoundEnabled';
import { useLanguage } from '../context/LanguageContext';
import AppleSwitch from './AppleSwitch';
import { sileo } from 'sileo';
import DrawLine from './DrawLine';
import useScrollLock from '../hooks/useScrollLock';
import { pressable } from './motion/pressable';
import { EASE, EASE_EXIT, DUR } from './motion/tokens';
import useIntroReady from '../lib/introGate';
import './Navbar.css';

/* ── Live clock ── */
function useLiveClock() {
  const [time, setTime] = useState(() =>
    new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  useEffect(() => {
    const id = setInterval(() => {
      setTime(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

/*
 * Menu choreography. Open: backdrop first, then the four labels rise through their
 * masks 60 ms apart, the footer line settles last. Close: the same in reverse,
 * accelerating, in about two thirds of the time.
 */
const ITEMS = 4;

const overlayVariants = {
  hidden:  { opacity: 0 },
  visible: { opacity: 1, transition: { duration: DUR.quick, ease: EASE } },
  exit:    { opacity: 0, transition: { duration: 0.3, ease: EASE_EXIT, delay: 0.15 } },
};

/* ── Each item clips up from below ── */
const clipVariants = {
  hidden:  { y: '110%' },
  visible: (i) => ({
    y: '0%',
    transition: { duration: DUR.slow, ease: EASE, delay: 0.08 + i * 0.06 },
  }),
  exit: (i) => ({
    y: '110%',
    transition: { duration: 0.36, ease: EASE_EXIT, delay: (ITEMS - 1 - i) * 0.03 },
  }),
};

const footerVariants = {
  hidden:  { opacity: 0 },
  visible: { opacity: 1, transition: { duration: DUR.standard, ease: EASE, delay: 0.45 } },
  exit:    { opacity: 0, transition: { duration: 0.2, ease: EASE_EXIT } },
};

export default function Navbar() {
  const { language, setLanguage, localePath, dict } = useLanguage();
  const [soundOn, toggleSound] = useSoundEnabled();
  const soundLabel = soundOn ? dict.nav.soundMute : dict.nav.soundUnmute;
  const [menuOpen, setMenuOpen]     = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const clock    = useLiveClock();
  const navigate = useNavigate();
  const introReady = useIntroReady();

  const navItems = [
    { num: '01', label: dict.nav.home,    href: '/'        },
    { num: '02', label: dict.nav.work,    href: '/works'   },
    { num: '03', label: dict.nav.about,   href: '/about'   },
    { num: '04', label: dict.nav.exhibition ?? 'Exhibition', href: '/exhibition' },
    { num: '05', label: dict.nav.videos ?? 'Videos', href: '/archive' },
    { num: '06', label: dict.nav.contact, href: '/contact' },
  ];

  /* GMT offset: e.g. "GMT+2", "GMT-5", "GMT+5:30" */
  const tzLabel = (() => {
    const offset  = -new Date().getTimezoneOffset(); // minutes
    const sign    = offset >= 0 ? '+' : '-';
    const absH    = Math.floor(Math.abs(offset) / 60);
    const absM    = Math.abs(offset) % 60;
    return `GMT${sign}${absH}${absM ? `:${String(absM).padStart(2, '0')}` : ''}`;
  })();

  /* Refs for each nav item to measure vertical position */
  const itemRefs = useRef([]);

  /* Motion values for arrow Y position (percentage from top of viewport) */
  const arrowY = useMotionValue('50%');


  /* Lock page scroll while the overlay is open (released on close and on unmount) */
  useScrollLock(menuOpen);

  /* When hoveredIdx changes, move arrows to that item's vertical center */
  useEffect(() => {
    if (hoveredIdx === null) return;
    const el = itemRefs.current[hoveredIdx];
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const itemCenterY = rect.top + rect.height / 2;
    const pct = (itemCenterY / window.innerHeight) * 100;

    animate(arrowY, `${pct}%`, {
      duration: 0.45,
      ease: EASE,
    });
  }, [hoveredIdx, arrowY]);

  /* Navigate and close */
  const handleNavClick = (href) => {
    setMenuOpen(false);
    setHoveredIdx(null);
    setTimeout(() => {
      if (href.startsWith('/#')) {
        const id = href.slice(2);
        if (splitLang(window.location.pathname).path !== '/') {
          navigate(localePath('/'));
          setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 400);
        } else {
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
        }
      } else {
        navigate(localePath(href));
      }
    }, 100);
  };

  /* Arrow click → navigate to hovered item */
  const handleArrowClick = () => {
    if (hoveredIdx !== null) handleNavClick(navItems[hoveredIdx].href);
  };

  const showArrows = hoveredIdx !== null;

  return (
    <>
      {/* ── Top bar ── */}
      <motion.nav
        className="navbar"
        initial={{ opacity: 0 }}
        animate={{ opacity: introReady ? 1 : 0 }}
        transition={{ duration: DUR.slow, ease: EASE, delay: 0.3 }}
      >
        <div className="navbar-container">
          <motion.button className="brand" onClick={() => handleNavClick('/')} {...pressable}>
            <span className="logo-text">"Ik."</span>
          </motion.button>

          <div className="navbar-clock">
            <span className="clock-time">{clock}</span>
            <span className="clock-tz">({tzLabel})</span>
          </div>

          <div className="navbar-right">
            <motion.button className="nav-cta desktop-only has-draw-line" onClick={() => handleNavClick('/works')} {...pressable}>
              {dict.nav.viewWork}
              <DrawLine trigger="hover" duration={320} />
            </motion.button>

            {/* UI sounds on/off (desktop; phones get it in the menu footer) */}
            <button
              type="button"
              className={`nav-sound desktop-only ${soundOn ? 'is-on' : ''}`}
              data-sound="none"
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label={soundLabel}
              title={soundLabel}
            >
              <span className="nav-sound-bars" aria-hidden="true">
                <span /><span /><span /><span />
              </span>
            </button>

            {/* Apple iOS Switch (Medium · Apple Green) for Language */}
            <div className="navbar-apple-switch-wrap" role="group" aria-label={dict.nav.langGroup}>
              <button
                type="button"
                className={`nav-switch-lang-label ${language === 'es' ? 'is-active' : ''}`}
                data-sound="none"
                onClick={() => {
                  if (language !== 'es') {
                    setLanguage('es');
                    sileo.info({ title: 'Idioma cambiado', description: 'Navegando en Español' });
                  }
                }}
                title="Cambiar a Español"
              >
                ES
              </button>
              <AppleSwitch
                size="md"
                tone="neutral"
                checked={language === 'en'}
                onCheckedChange={(checked) => {
                  const next = checked ? 'en' : 'es';
                  setLanguage(next);
                  sileo.info({
                    title: next === 'en' ? 'Language changed' : 'Idioma cambiado',
                    description: next === 'en' ? 'Now browsing in English' : 'Navegando en Español',
                  });
                }}
                aria-label={dict.nav.langToggle}
              />
              <button
                type="button"
                className={`nav-switch-lang-label ${language === 'en' ? 'is-active' : ''}`}
                data-sound="none"
                onClick={() => {
                  if (language !== 'en') {
                    setLanguage('en');
                    sileo.info({ title: 'Language changed', description: 'Now browsing in English' });
                  }
                }}
                title="Switch to English"
              >
                EN
              </button>
            </div>

            <motion.button
              id="nav-menu-toggle"
              className={`menu-toggle ${menuOpen ? 'open' : ''}`}
              data-sound={menuOpen ? 'menu-close' : 'menu-open'}
              onClick={() => { setMenuOpen(p => !p); setHoveredIdx(null); }}
              aria-label={menuOpen ? dict.nav.close : dict.nav.menu}
              aria-expanded={menuOpen}
              {...pressable}
            >
              <span className="menu-toggle-label">{menuOpen ? dict.nav.close : dict.nav.menu}</span>
              <span className="menu-toggle-icon"><span /><span /><span /></span>
            </motion.button>
          </div>
        </div>
      </motion.nav>

      {/* ── Full-screen overlay ── */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="bignav-overlay"
            variants={overlayVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
          >
            <div className="bignav-glow" aria-hidden="true" />
            <div className="bignav-grain" aria-hidden="true" />

            {/* LEFT arrow ▶ — follows hovered item vertically */}
            <AnimatePresence>
              {showArrows && (
                <motion.button
                  key="arrow-left"
                  className="bignav-arrow bignav-arrow--left"
                  style={{ top: arrowY, translateY: '-50%' }}
                  initial={{ opacity: 0, x: -30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  onClick={handleArrowClick}
                  aria-label={dict.nav.arrowLabel}
                >
                  ▶
                </motion.button>
              )}
            </AnimatePresence>

            {/* RIGHT arrow ◀ — follows hovered item vertically */}
            <AnimatePresence>
              {showArrows && (
                <motion.button
                  key="arrow-right"
                  className="bignav-arrow bignav-arrow--right"
                  style={{ top: arrowY, translateY: '-50%' }}
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 30 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  onClick={handleArrowClick}
                  aria-label={dict.nav.arrowLabel}
                >
                  ◀
                </motion.button>
              )}
            </AnimatePresence>

            {/* Nav items — centered */}
            <nav className="bignav-inner">
              <ul
                className="bignav-list"
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {navItems.map(({ num, label, href }, i) => {
                  const isDimmed = hoveredIdx !== null && hoveredIdx !== i;

                  return (
                    <li
                      key={num}
                      className="bignav-item"
                      ref={el => { itemRefs.current[i] = el; }}
                    >
                      <div className="bignav-clip">
                        <motion.div
                          custom={i}
                          variants={clipVariants}
                          initial="hidden"
                          animate="visible"
                          exit="exit"
                        >
                          <button
                            className={`bignav-link ${isDimmed ? 'is-dimmed' : ''}`}
                            onMouseEnter={() => setHoveredIdx(i)}
                            onClick={() => handleNavClick(href)}
                          >
                            <span className="bignav-num">[{num}]</span>
                            <span className="bignav-label has-draw-line">
                              {label}
                              <DrawLine trigger="hover" duration={450} strokeWidth={2} />
                            </span>
                          </button>
                        </motion.div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </nav>

            {/* Footer */}
            <motion.div className="bignav-footer" variants={footerVariants}>
              <span>{dict.nav.location}</span>
              <button
                type="button"
                className={`bignav-sound ${soundOn ? 'is-on' : ''}`}
                data-sound="none"
                onClick={toggleSound}
                aria-pressed={soundOn}
                aria-label={soundLabel}
              >
                {dict.nav.soundLabel}: {soundOn ? 'ON' : 'OFF'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
