"use client";
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { mountReelbend } from "../../src/reelbend.js";

const EMPTY = Object.freeze({});

export const Reelbend = forwardRef(function Reelbend({ options = EMPTY, onReady, onError, style, children, dangerouslySetInnerHTML, ...props }, ref) {
  if (children != null || dangerouslySetInnerHTML != null) {
    throw new TypeError("Reelbend renders its own film strip. Place page content in a sibling element instead of React-owned host content.");
  }
  const host = useRef(null);
  const live = useRef(null);
  const latest = useRef(options);
  const callbacks = useRef({ onReady, onError });
  const handle = useRef(null);
  latest.current = options;
  callbacks.current = { onReady, onError };
  if (handle.current === null) {
    handle.current = Object.freeze({
      getState: () => live.current?.getState(),
      replay: () => live.current?.replay(),
      next: () => live.current?.next(),
      previous: () => live.current?.previous(),
      goTo: index => live.current?.goTo(index),
      open: index => live.current?.open(index),
      close: () => live.current?.close(),
    });
  }
  useImperativeHandle(ref, () => handle.current, []);

  useEffect(() => {
    let controller;
    try {
      controller = mountReelbend(host.current, latest.current);
    } catch (error) {
      callbacks.current.onError?.(error);
      return undefined;
    }
    live.current = controller;
    let active = true;
    controller.ready.then(() => {
      if (active) callbacks.current.onReady?.(handle.current);
    }, error => {
      if (active) callbacks.current.onError?.(error);
    });
    return () => {
      active = false;
      controller.destroy();
      live.current = null;
    };
  }, []);

  useEffect(() => {
    const controller = live.current;
    if (!controller) return undefined;
    let active = true;
    controller.update(options).catch(error => {
      if (active) callbacks.current.onError?.(error);
    });
    return () => {
      active = false;
    };
  }, [options]);

  return createElement("div", { ...props, ref: host, style: { height: 640, ...style }, "data-delivery-adapter": "react" });
});

export default Reelbend;
