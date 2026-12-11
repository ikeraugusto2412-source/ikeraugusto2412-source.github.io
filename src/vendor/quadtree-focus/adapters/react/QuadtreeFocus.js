"use client";
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { mountQuadtreeFocus } from '../../src/quadtree-focus.js';

const EMPTY = Object.freeze({});

export const QuadtreeFocus = forwardRef(function QuadtreeFocus({
  options = EMPTY, onReady, onError, style, children, dangerouslySetInnerHTML, ...props
}, ref) {
  if (children != null || dangerouslySetInnerHTML != null) {
    throw new TypeError('Place page content in a sibling layer above QuadtreeFocus.');
  }
  const host = useRef(null);
  const live = useRef(null);
  const latest = useRef(options);
  const callbacks = useRef({ onReady, onError });
  const handle = useRef(null);
  latest.current = options;
  callbacks.current = { onReady, onError };
  if (!handle.current) handle.current = Object.freeze({
    getState: () => live.current?.getState(),
    moveTo: (x, y) => live.current?.moveTo(x, y),
    release: () => live.current?.release(),
    pause: () => live.current?.pause(),
    play: () => live.current?.play(),
    togglePause: () => live.current?.togglePause(),
    reset: () => live.current?.reset(),
  });
  useImperativeHandle(ref, () => handle.current, []);
  useEffect(() => {
    let controller;
    let active = true;
    try {
      controller = mountQuadtreeFocus(host.current, latest.current);
      live.current = controller;
      controller.ready.then(() => {
        if (active) callbacks.current.onReady?.(handle.current);
      }, error => {
        if (active) callbacks.current.onError?.(error);
      });
    } catch (error) {
      if (callbacks.current.onError) callbacks.current.onError(error);
      else throw error;
    }
    return () => {
      active = false;
      controller?.destroy();
      if (live.current === controller) live.current = null;
    };
  }, []);
  useEffect(() => {
    let active = true;
    live.current?.update(options).catch(error => {
      if (active) callbacks.current.onError?.(error);
    });
    return () => { active = false; };
  }, [options]);
  return createElement('div', {
    ...props, ref: host, style: { height: 720, ...style }, 'data-delivery-adapter': 'react',
  });
});

export default QuadtreeFocus;
