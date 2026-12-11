"use client";
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { mountHallwayGallery } from "../../src/hallway-gallery.js";

const EMPTY = Object.freeze({});
const NONE = Object.freeze([]);

// The runtime reads one <article data-artwork> per artwork from its host. React
// does not own these elements: the adapter writes them from the `artworks` prop.
function writeArticles(host, artworks) {
  const doc = host.ownerDocument;
  for (const artwork of artworks) {
    const article = doc.createElement("article");
    article.setAttribute("data-artwork", "");
    if (artwork?.price !== undefined && artwork.price !== null && Number.isFinite(Number(artwork.price))) {
      article.dataset.price = String(artwork.price);
    }
    const add = (tag, text, marker) => {
      if (typeof text !== "string" || !text) return;
      const node = doc.createElement(tag);
      node.textContent = text;
      if (marker) node.setAttribute(marker, "");
      article.append(node);
    };
    add("h2", artwork?.title);
    add("p", artwork?.meta, "data-artwork-meta");
    for (const paragraph of [].concat(artwork?.description ?? [])) add("p", paragraph);
    host.append(article);
  }
}

export const HallwayGallery = forwardRef(function HallwayGallery({
  options = EMPTY, shop = EMPTY, artworks = NONE,
  onReady, onError, onOpen, onClose, onChange, onAdd,
  style, children, dangerouslySetInnerHTML, ...props
}, ref) {
  if (children != null || dangerouslySetInnerHTML != null) {
    throw new TypeError("HallwayGallery draws its own hallway. Pass the words for each artwork in the artworks prop.");
  }
  const host = useRef(null);
  const live = useRef(null);
  const latest = useRef({ options, shop });
  const applied = useRef({ options, shop });
  const callbacks = useRef({});
  latest.current = { options, shop };
  callbacks.current = { onReady, onError, onOpen, onClose, onChange, onAdd };

  const handle = useRef(null);
  if (!handle.current) {
    handle.current = Object.freeze({
      getState: () => live.current?.getState(),
      walk: metres => live.current?.walk(metres),
      goTo: index => live.current?.goTo(index),
      open: index => live.current?.open(index),
      close: () => live.current?.close(),
      next: () => live.current?.next(),
      previous: () => live.current?.previous(),
      choose: change => live.current?.choose(change),
      setPaused: value => live.current?.setPaused(value),
      render: () => live.current?.render(),
      reset: () => live.current?.reset(),
    });
  }
  useImperativeHandle(ref, () => handle.current, []);

  useEffect(() => {
    const element = host.current;
    writeArticles(element, artworks);
    let controller;
    try {
      controller = mountHallwayGallery(element, latest.current.options, latest.current.shop);
    } catch (error) {
      for (const article of element.querySelectorAll(":scope > [data-artwork]")) article.remove();
      callbacks.current.onError?.(error);
      return undefined;
    }
    live.current = controller;
    applied.current = latest.current;
    let active = true;
    const relay = {
      "hallway-gallery:open": event => callbacks.current.onOpen?.(event.detail.index),
      "hallway-gallery:close": event => callbacks.current.onClose?.(event.detail.index),
      "hallway-gallery:change": event => callbacks.current.onChange?.(event.detail.index),
      "hallway-gallery:add": event => callbacks.current.onAdd?.(event.detail),
    };
    for (const [type, listener] of Object.entries(relay)) element.addEventListener(type, listener);
    controller.ready.then(() => {
      if (active) callbacks.current.onReady?.(handle.current);
    }, error => {
      if (active) callbacks.current.onError?.(error);
    });
    return () => {
      active = false;
      for (const [type, listener] of Object.entries(relay)) element.removeEventListener(type, listener);
      controller.destroy();
      for (const article of element.querySelectorAll(":scope > [data-artwork]")) article.remove();
      live.current = null;
    };
  }, [artworks]);

  useEffect(() => {
    const controller = live.current;
    if (!controller || (applied.current.options === options && applied.current.shop === shop)) return undefined;
    applied.current = { options, shop };
    let active = true;
    controller.update(options, shop).catch(error => {
      if (active) callbacks.current.onError?.(error);
    });
    return () => {
      active = false;
    };
  }, [options, shop]);

  return createElement("div", {
    ...props, ref: host, style: { height: "100svh", ...style }, "data-delivery-adapter": "react",
  });
});

export default HallwayGallery;
