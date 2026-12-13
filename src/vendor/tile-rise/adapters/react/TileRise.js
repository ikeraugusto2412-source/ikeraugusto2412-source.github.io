"use client";

import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { defaults, normalize } from '../../src/configuration.js';
import { mountTileRise } from '../../src/tile-rise.js';

export const TileRise = forwardRef(function TileRise({
  options = defaults, panel = false, onReady, onError, children, ...props
}, ref) {
  const host = useRef(null);
  const live = useRef(null);
  const latest = useRef(null);
  latest.current = { options, onReady, onError };
  const handle = useRef(null);
  if (!handle.current) handle.current = Object.freeze({ getState: () => live.current?.getState() });
  useImperativeHandle(ref, () => handle.current, []);
  useEffect(() => {
    const controller = mountTileRise(host.current, latest.current.options);
    live.current = controller;
    controller.ready.then(() => {
      if (live.current === controller) latest.current.onReady?.(handle.current);
    });
    return () => { live.current = null; controller.destroy(); };
  }, [panel]);
  useEffect(() => {
    const controller = live.current;
    controller.update(normalize(options)).catch(error => {
      if (live.current !== controller) return;
      if (latest.current.onError) latest.current.onError(error);
      else throw error;
    });
  }, [options, panel]);
  return createElement('div', { ...props, ref: host, 'data-delivery-adapter': 'react', 'data-tile-panel': panel ? '' : undefined }, children);
});

export default TileRise;
