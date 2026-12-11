"use client";

import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { mountBreathingPortrait } from '../../src/breathing-portrait.js';
import { normalize } from '../../src/configuration.js';

const EMPTY = Object.freeze({});

export const BreathingPortrait = forwardRef(function BreathingPortrait({
  options = EMPTY, onReady, onError, children, dangerouslySetInnerHTML, ...props
}, ref) {
  if (children != null || dangerouslySetInnerHTML != null) {
    throw new TypeError('Place page content beside the BreathingPortrait host.');
  }
  const host = useRef(null);
  const live = useRef(null);
  const applied = useRef(null);
  const latest = useRef(options);
  const callbacks = useRef({ onReady, onError });
  latest.current = options;
  callbacks.current = { onReady, onError };
  const handle = useRef(null);
  if (!handle.current) handle.current = Object.freeze({
    pause: () => live.current?.pause(),
    play: () => live.current?.play(),
    togglePause: () => live.current?.togglePause(),
    moveTo: (x, y) => live.current?.moveTo(x, y),
    release: () => live.current?.release(),
    getState: () => live.current?.getState(),
  });
  useImperativeHandle(ref, () => handle.current, []);

  useEffect(() => {
    const settings = latest.current;
    const controller = mountBreathingPortrait(host.current, settings);
    live.current = controller;
    applied.current = settings;
    controller.ready.then(() => {
      if (live.current === controller) callbacks.current.onReady?.(handle.current);
    }, error => {
      if (live.current === controller) callbacks.current.onError?.(error);
    });
    return () => {
      live.current = null;
      controller.destroy();
    };
  }, []);

  useEffect(() => {
    const controller = live.current;
    if (!controller || applied.current === options) return;
    applied.current = options;
    let current = true;
    controller.update(normalize(options)).catch(error => {
      if (current) callbacks.current.onError?.(error);
    });
    return () => { current = false; };
  }, [options]);

  return createElement('div', { ...props, ref: host, 'data-delivery-adapter': 'react' });
});

export default BreathingPortrait;
