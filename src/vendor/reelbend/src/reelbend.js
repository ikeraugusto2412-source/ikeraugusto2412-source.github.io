import { carouselKeyAllowed, carouselWheelPixels } from './carousel-input.js';
// Reelbend: a strip of film that carries a set of pictures across the host.
// The film is one bending surface. It unrolls from a roll when it first appears,
// bends harder the faster it moves, colours the picture in the middle and opens
// any picture as a large flat image.

import { normalize, selectedMedia } from "./configuration.js";
import { bounds, coil, inside, metrics, point, project, updateViewOrigin, windowOutline } from "./film-shape.js";
import { createRenderer } from "./renderer.js";

const PRINT_COLOUR = "#dcdcdc";
const PRINT_WIDTH = 1024;
// The print band is this share of the film height (see renderer.js).
const PRINT_BAND = 0.046;
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

const modulo = (value, divisor) => ((value % divisor) + divisor) % divisor;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const smooth = (from, to, value) => {
  const t = clamp((value - from) / (to - from || 1), 0, 1);
  return t * t * (3 - 2 * t);
};

export function mountReelbend(host, initial = {}) {
  if (!host || host.nodeType !== 1) throw new TypeError("A host element is required.");
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  const original = [...host.childNodes];
  const events = new AbortController();
  const { signal } = events;

  const root = doc.createElement("div");
  root.className = "reelbend";
  root.tabIndex = 0;
  root.setAttribute("role", "region");
  root.setAttribute("aria-description", "Scroll, drag or press the left and right arrow keys to move along the film. Press Enter to enlarge the picture in the middle and Escape to close it.");
  const canvas = doc.createElement("canvas");
  canvas.className = "reelbend__canvas";
  canvas.setAttribute("aria-hidden", "true");
  const list = doc.createElement("ul");
  list.className = "reelbend__list";
  const status = doc.createElement("p");
  status.className = "reelbend__status";
  status.setAttribute("role", "status");
  const viewer = doc.createElement("div");
  viewer.className = "reelbend__viewer";
  viewer.setAttribute("role", "dialog");
  viewer.setAttribute("aria-modal", "true");
  viewer.hidden = true;
  const picture = doc.createElement("img");
  picture.className = "reelbend__picture";
  picture.draggable = false;
  const closeButton = doc.createElement("button");
  closeButton.type = "button";
  closeButton.className = "reelbend__close";
  closeButton.setAttribute("aria-label", "Close picture");
  viewer.append(picture, closeButton);
  root.append(canvas, list, status, viewer);
  host.replaceChildren(root);

  const renderer = createRenderer(canvas, doc);
  const motion = win.matchMedia("(prefers-reduced-motion: reduce)");

  let options = normalize(initial);
  let items = [];
  let images = [];
  let sourceKey = "";
  let printKey = "";
  let generation = 0;
  let state = "loading";
  let ready = Promise.resolve();
  let cancelLoad = () => {};
  let destroyed = false;
  let reduced = motion.matches;
  let visible = false;
  let seen = false;
  let raf = 0;
  let last = 0;
  let frameCount = 0;
  let width = 1;
  let height = 1;
  let size = metrics(options, width, height);

  // Film position in frames: frame n sits in the middle when position is n.
  let position = 0;
  let target = 0;
  let velocity = 0;
  let energy = 0;
  let ripple = 0;
  let lastInput = 0;
  let settled = true;
  let announced = -1;

  let unrolled = 1;
  let unrolling = false;

  let pointer = null;
  let dragging = false;
  let hovered = null;
  let liftFrame = 0;
  let lift = 0;

  let openFrame = null;
  let viewerShown = false;
  let closing = null;
  let returnFocus = null;

  const shape = { flat: renderer?.type !== "webgl", width, height, pitch: 1, filmHeight: 1, camera: 1, wave: 0, energy: 0, phase: 0, ripple: 0, lift: 0, liftAt: 0, coil: null };

  unrolled = reduced || options.unroll === 0 || shape.flat ? 1 : 0;

  function count() {
    return Math.max(1, items.length);
  }

  function still() {
    return reduced || options.unroll === 0 || shape.flat;
  }

  function updateShape() {
    shape.width = width;
    shape.height = height;
    shape.offsetX = width * (options.positionX ?? 0) / 100;
    shape.offsetY = height * (options.positionY ?? 0) / 100;
    shape.pitch = size.pitch;
    shape.filmHeight = size.filmHeight;
    shape.camera = size.camera;
    shape.wave = options.wave / 100;
    shape.energy = energy;
    shape.ripple = ripple;
    shape.lift = lift;
    shape.liftAt = (liftFrame - position) * size.pitch;
    if (unrolled < 1) {
      const from = -width * 0.42;
      const to = width / 2 + size.pitch * 0.75;
      const eased = 1 - (1 - unrolled) ** 1.7;
      shape.coil = coil(from + (to - from) * eased, to, size.scale);
    } else {
      shape.coil = null;
    }
    updateViewOrigin(shape);
    return shape;
  }

  // The frames in or near view, each with its place along the film and how much colour it shows.
  function frames() {
    const middle = Math.round(position);
    const reach = Math.ceil((width / 2 + Math.abs(shape.offsetX)) / size.pitch) + 2;
    const colour = unrolled < 1 ? smooth(Math.max(0, 1 - 0.6 / Math.max(0.6, options.unroll)), 1, unrolled) : 1;
    const result = [];
    for (let frame = middle - reach - 2; frame <= middle + reach; frame += 1) {
      const x = (frame - position) * size.pitch;
      if (shape.coil && x - size.pitch / 2 > shape.coil.end) continue;
      const image = modulo(frame, count());
      const item = items[image];
      result.push({
        frame,
        x,
        image,
        colour: colour * (1 - smooth(0.12, 0.9, Math.abs(frame - position))),
        taken: viewerShown && openFrame === frame,
        focalX: (item?.focalX ?? 50) / 100,
        focalY: (item?.focalY ?? 50) / 100,
      });
    }
    return result;
  }

  function draw() {
    if (destroyed || !renderer) return;
    frameCount += 1;
    updateShape();
    renderer.draw({ shape, frames: frames(), filmColor: options.filmColor, corner: size.corner });
  }

  function printCanvas(paint) {
    const band = doc.createElement("canvas");
    band.width = PRINT_WIDTH;
    band.height = Math.max(8, Math.round((PRINT_WIDTH * size.filmHeight * PRINT_BAND) / size.pitch));
    const context = band.getContext("2d");
    if (!context) return band;
    context.fillStyle = PRINT_COLOUR;
    context.textBaseline = "middle";
    context.font = `700 ${Math.round(band.height * 0.92)}px ${FONT}`;
    if ("letterSpacing" in context) context.letterSpacing = `${Math.round(band.height * 0.06)}px`;
    paint(context, band.width, band.height);
    return band;
  }

  function arrow(context, x, bandHeight) {
    const half = bandHeight * 0.26;
    context.beginPath();
    context.moveTo(x, bandHeight / 2 - half);
    context.lineTo(x + half * 1.6, bandHeight / 2);
    context.lineTo(x, bandHeight / 2 + half);
    context.closePath();
    context.fill();
  }

  function makePrints() {
    const key = JSON.stringify([options.edgePrint, count(), Math.round((size.pitch / size.filmHeight) * 100)]);
    if (key === printKey || !renderer) return;
    printKey = key;
    const text = options.edgePrint.trim().toUpperCase();
    const initials = text.split(/\s+/).filter(word => /^[A-Z]/.test(word)).map(word => word[0]).join("").slice(0, 3);
    const top = printCanvas((context, bandWidth, bandHeight) => {
      if (!text) return;
      context.fillText(text, bandWidth * 0.07, bandHeight * 0.54);
      if (initials) context.fillText(`${initials}-${count()}`, bandWidth * 0.8, bandHeight * 0.54);
    });
    const bottoms = Array.from({ length: count() }, (_, index) => printCanvas((context, bandWidth, bandHeight) => {
      context.fillText(String(index + 1), bandWidth * 0.1, bandHeight * 0.54);
      arrow(context, bandWidth * 0.27, bandHeight);
      context.fillText(`${index + 1}A`, bandWidth * 0.44, bandHeight * 0.54);
      arrow(context, bandWidth * 0.63, bandHeight);
    }));
    renderer.setPrints(top, bottoms);
  }

  function measure() {
    if (destroyed) return;
    width = Math.max(1, root.clientWidth);
    height = Math.max(1, root.clientHeight);
    size = metrics(options, width, height);
    renderer?.resize(width, height, Math.min(2, win.devicePixelRatio || 1));
    makePrints();
    if (viewerShown) placePicture();
    draw();
  }

  function stop() {
    win.cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  function wake() {
    if (!raf && !destroyed && visible && !doc.hidden) raf = win.requestAnimationFrame(tick);
  }

  function announce() {
    const image = modulo(Math.round(position), count());
    if (image === announced || !items.length || state !== "ready") return;
    announced = image;
    status.textContent = `Picture ${image + 1} of ${items.length}: ${items[image].alt}`;
  }

  function tick(time) {
    raf = 0;
    if (destroyed || !visible || doc.hidden) return;
    const dt = last ? Math.min(64, time - last) : 16;
    last = time;
    const seconds = dt / 1000;

    if (unrolling) {
      unrolled = Math.min(1, unrolled + seconds / Math.max(0.1, options.unroll));
      if (unrolled === 1) unrolling = false;
    }

    if (!dragging && !settled && time - lastInput > 140) {
      target = Math.round(target);
      settled = true;
    }
    const before = position;
    if (reduced) {
      position = target;
    } else {
      position += (target - position) * (1 - Math.exp(-dt / (dragging ? 45 : 130)));
      if (Math.abs(target - position) < 0.0004) position = target;
    }
    velocity = (position - before) / seconds;

    let wanted = reduced ? 0 : Math.min(1.5, Math.abs(velocity) / 2.5) * (options.scrollBend / 50);
    if (unrolled < 1) wanted = Math.max(wanted, (1 - unrolled) * 0.9);
    wanted = Math.min(1.6, wanted);
    energy += (wanted - energy) * (1 - Math.exp(-dt / (wanted > energy ? 120 : 620)));
    if (energy < 0.002 && wanted === 0) energy = 0;
    ripple += velocity * seconds * 4 + (unrolled < 1 ? seconds * 5 : 0);

    const liftTarget = hovered === null || openFrame !== null ? 0 : 1;
    lift += (liftTarget - lift) * (reduced ? 1 : 1 - Math.exp(-dt / 140));
    if (Math.abs(liftTarget - lift) < 0.004) lift = liftTarget;

    draw();
    if (settled && position === target) announce();
    const moving = unrolling || position !== target || energy !== 0 || lift !== liftTarget || !settled;
    if (moving) raf = win.requestAnimationFrame(tick);
    else last = 0;
  }

  function touch() {
    lastInput = win.performance.now();
    settled = false;
    wake();
  }

  function busy() {
    return openFrame !== null || unrolled < 1 || state === "loading";
  }

  function goTo(frame) {
    if (destroyed || busy()) return;
    target = frame;
    settled = true;
    wake();
  }

  // The film frame under a point of the host, or null.
  function pick(clientX, clientY) {
    const box = root.getBoundingClientRect();
    const x = clientX - box.left;
    const y = clientY - box.top;
    updateShape();
    let selected = null, nearestZ = -Infinity;
    for (const frame of frames()) {
      if (!inside(windowOutline(shape, frame.x), x, y)) continue;
      if (!shape.view) return frame.frame;
      const z = point(shape, frame.x, 0, [0, 0, 0])[2];
      if (z < shape.camera && z > nearestZ) {
        selected = frame.frame;
        nearestZ = z;
      }
    }
    return selected;
  }

  function frameBox(frame) {
    updateShape();
    return bounds(windowOutline(shape, (frame - position) * size.pitch));
  }

  function setHover(frame) {
    hovered = frame;
    if (frame !== null) liftFrame = frame;
    wake();
  }

  function placePicture() {
    const aspect = options.frameWidth / options.frameHeight;
    const pictureWidth = Math.min(width * 0.86, height * 0.84 * aspect);
    const pictureHeight = pictureWidth / aspect;
    const box = { left: (width - pictureWidth) / 2, top: (height - pictureHeight) / 2, width: pictureWidth, height: pictureHeight };
    picture.style.left = `${box.left}px`;
    picture.style.top = `${box.top}px`;
    picture.style.width = `${box.width}px`;
    picture.style.height = `${box.height}px`;
    picture.style.borderRadius = `${(options.corners * pictureWidth) / options.frameWidth}px`;
    return box;
  }

  // Transform that lays the large picture back over its frame on the film.
  function fromFrame(frame, box) {
    const from = frameBox(frame);
    return `translate(${from.left - box.left}px, ${from.top - box.top}px) scale(${from.width / box.width}, ${from.height / box.height})`;
  }

  function open(frame = Math.round(position)) {
    if (destroyed || busy() || !items.length) return;
    const item = items[modulo(frame, count())];
    openFrame = frame;
    returnFocus = doc.activeElement;
    picture.src = item.src;
    picture.alt = item.alt;
    picture.style.objectPosition = `${item.focalX}% ${item.focalY}%`;
    viewer.setAttribute("aria-label", item.alt || "Picture");
    viewer.hidden = false;
    const box = placePicture();
    viewerShown = true;
    root.classList.add("is-open");
    if (picture.animate) {
      const frames = reduced
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: fromFrame(frame, box) }, { transform: "none" }];
      picture.animate(frames, { duration: reduced ? 200 : 700, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    }
    closeButton.focus({ preventScroll: true });
    draw();
    wake();
  }

  function finishClose() {
    closing = null;
    viewer.hidden = true;
    viewerShown = false;
    openFrame = null;
    root.classList.remove("is-open", "is-closing");
    picture.removeAttribute("src");
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    draw();
  }

  function close(immediate = false) {
    if (openFrame === null || closing) return;
    root.classList.add("is-closing");
    if (immediate || !picture.animate) {
      finishClose();
      return;
    }
    const box = placePicture();
    const frames = reduced
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ transform: "none" }, { transform: fromFrame(openFrame, box) }];
    closing = picture.animate(frames, { duration: reduced ? 160 : 520, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" });
    closing.finished.then(() => {
      closing?.cancel();
      if (!destroyed) finishClose();
    }, () => {});
  }

  function replay() {
    if (destroyed) return;
    close(true);
    position = Math.round(target);
    target = position;
    settled = true;
    if (still()) {
      unrolled = 1;
      unrolling = false;
      draw();
      return;
    }
    unrolled = 0;
    unrolling = seen && state !== "loading";
    draw();
    wake();
  }

  function fillList() {
    list.replaceChildren(...items.map((item, index) => {
      const entry = doc.createElement("li");
      entry.textContent = `Picture ${index + 1}: ${item.alt}`;
      return entry;
    }));
  }

  function load() {
    const next = selectedMedia(options);
    const key = JSON.stringify(next);
    if (key === sourceKey) return ready;
    cancelLoad();
    sourceKey = key;
    const token = ++generation;
    const first = state === "loading" && !items.length;
    items = next;
    state = "loading";
    announced = -1;
    status.textContent = "";
    status.classList.remove("reelbend__status--error");
    fillList();
    const loading = items.map(() => new win.Image());
    let cancel = () => {};
    ready = new Promise((resolve, reject) => {
      let finished = false;
      let pending = loading.length;
      let failed = false;
      const finish = error => {
        if (finished) return;
        finished = true;
        win.clearTimeout(timer);
        loading.forEach(image => {
          image.onload = null;
          image.onerror = null;
        });
        if (destroyed || token !== generation) {
          resolve();
          return;
        }
        images = loading.map(image => (image.complete && image.naturalWidth ? image : null));
        try {
          renderer?.setImages(images);
        } catch {
          images = images.map(() => null);
          error = new Error("A picture could not be drawn. Images from another site need to allow cross-origin use.");
        }
        printKey = "";
        makePrints();
        state = error ? "error" : "ready";
        if (error) {
          sourceKey = "";
          status.textContent = "A picture could not load. Check its address and try again.";
          status.classList.add("reelbend__status--error");
        }
        if (first && !still()) {
          unrolled = 0;
          unrolling = seen;
        }
        draw();
        wake();
        if (error) reject(error);
        else resolve();
      };
      const timer = win.setTimeout(() => finish(new Error("Image loading timed out.")), 10000);
      cancel = () => {
        finished = true;
        win.clearTimeout(timer);
        loading.forEach(image => {
          image.onload = null;
          image.onerror = null;
        });
        resolve();
      };
      loading.forEach((image, index) => {
        const done = error => {
          failed ||= error;
          pending -= 1;
          if (pending === 0) finish(failed ? new Error("A picture could not load.") : null);
        };
        image.onload = () => done(false);
        image.onerror = () => done(true);
        const source = items[index].src;
        if (/^https?:/i.test(source) && new URL(source, doc.baseURI).origin !== win.location.origin) image.crossOrigin = "anonymous";
        image.src = source;
      });
    });
    cancelLoad = cancel;
    ready.catch(() => {});
    return ready;
  }

  root.addEventListener("wheel", event => {
    if (busy()) return;
    const pixels = carouselWheelPixels(event, root, options);
    if (!pixels) return;
    event.preventDefault();
    target += (pixels * 0.9) / size.pitch;
    touch();
  }, { passive: false, signal });

  root.addEventListener("pointerdown", event => {
    if (pointer || event.isPrimary === false || event.button !== 0 || viewerShown || busy()) return;
    pointer = { id: event.pointerId, type: event.pointerType, moved: false, startX: event.clientX, startY: event.clientY, x: event.clientX, time: event.timeStamp, speed: 0 };
  }, { signal });

  root.addEventListener("pointermove", event => {
    if (pointer && event.pointerId === pointer.id) {
      const moved = event.clientX - pointer.x;
      if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 6) pointer.moved = true;
      if (pointer.type === "mouse" && !options.mouseDrag) return;
      if (!dragging && Math.abs(event.clientX - pointer.startX) > 6) {
        dragging = true;
        root.classList.add("is-dragging");
        root.setPointerCapture?.(event.pointerId);
        setHover(null);
      }
      if (dragging) {
        const elapsed = Math.max(1, event.timeStamp - pointer.time);
        pointer.speed = pointer.speed * 0.6 + (moved / elapsed) * 0.4;
        target -= moved / size.pitch;
        touch();
      }
      pointer.x = event.clientX;
      pointer.time = event.timeStamp;
      return;
    }
    if (event.pointerType === "mouse" && !busy()) setHover(pick(event.clientX, event.clientY));
  }, { signal });

  function release(event, cancelled) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const wasDragging = dragging;
    const { speed, moved } = pointer;
    pointer = null;
    dragging = false;
    root.classList.remove("is-dragging");
    if (wasDragging) {
      // A flick carries the film a little further before it settles on a picture.
      if (!cancelled && !reduced) target -= (speed * 180) / size.pitch;
      touch();
      return;
    }
    if (cancelled || moved) return;
    const frame = pick(event.clientX, event.clientY);
    // ik-com.com: announce the picked picture first; a listener can cancel the enlarged view
    // (e.g. to open that picture's gallery instead)
    if (frame !== null) {
      const picked = new CustomEvent("reelbend:pick", { bubbles: true, cancelable: true, detail: { picture: modulo(frame, count()) } });
      if (root.dispatchEvent(picked)) open(frame);
    }
  }
  root.addEventListener("pointerup", event => release(event, false), { signal });
  root.addEventListener("lostpointercapture", event => release(event, true), { signal });
  root.addEventListener("pointercancel", event => release(event, true), { signal });
  root.addEventListener("pointerleave", event => {
    if (!dragging && pointer) release(event, true);
    if (!pointer) setHover(null);
  }, { signal });

  root.addEventListener("keydown", event => {
    if (viewerShown) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "Tab") {
        event.preventDefault();
        closeButton.focus({ preventScroll: true });
      }
      return;
    }
    if (event.target !== root || busy()) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      if (!carouselKeyAllowed(event, root, options)) return;
      event.preventDefault();
      goTo(Math.round(target) + (event.key === "ArrowRight" ? 1 : -1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      open(Math.round(target));
    } else if (event.key === " ") {
      // Space acts on release, like a button; holding it must not scroll the page.
      event.preventDefault();
    }
  }, { signal });

  root.addEventListener("keyup", event => {
    if (event.key === " " && event.target === root && !viewerShown && !busy()) open(Math.round(target));
  }, { signal });

  viewer.addEventListener("click", event => {
    if (event.target !== picture) close();
  }, { signal });

  motion.addEventListener("change", () => {
    reduced = motion.matches;
    if (reduced) {
      unrolled = 1;
      unrolling = false;
      energy = 0;
    }
    draw();
    wake();
  }, { signal });
  doc.addEventListener("visibilitychange", () => {
    if (doc.hidden) stop();
    else wake();
  }, { signal });

  const resize = new win.ResizeObserver(measure);
  resize.observe(root);
  const intersection = new win.IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (!visible) {
      stop();
      return;
    }
    if (!seen) {
      seen = true;
      if (unrolled < 1 && state !== "loading") unrolling = true;
    }
    wake();
  });
  intersection.observe(root);

  root.setAttribute("aria-label", options.ariaLabel);
  measure();
  load();

  return {
    get ready() {
      return ready;
    },
    canRotate: () => !destroyed && renderer?.available === true,
    setViewRotation(rotation) {
      if (destroyed) return;
      if (rotation?.editing) {
        if (openFrame !== null) {
          closing?.cancel();
          finishClose();
        }
        unrolled = 1;
        unrolling = false;
      }
      shape.view = rotation ? {
        cosYaw: Math.cos(rotation.yaw), sinYaw: Math.sin(rotation.yaw),
        cosPitch: Math.cos(rotation.pitch), sinPitch: Math.sin(rotation.pitch),
        zoom: rotation.zoom ?? 1, origin: [0, 0, 0],
      } : null;
      draw();
    },
    update(partial = {}) {
      if (destroyed) return Promise.reject(new Error("Reelbend has been destroyed."));
      options = normalize({ ...options, ...partial });
      if (pointer?.type === "mouse" && !options.mouseDrag && dragging) {
        const id = pointer.id;
        release({ pointerId: id }, true);
        if (root.hasPointerCapture(id)) root.releasePointerCapture(id);
      }
      root.setAttribute("aria-label", options.ariaLabel);
      if (still() && unrolled < 1) {
        unrolled = 1;
        unrolling = false;
      }
      const previous = sourceKey;
      load();
      if (sourceKey === previous) measure();
      return ready;
    },
    replay,
    next() {
      goTo(Math.round(target) + 1);
    },
    previous() {
      goTo(Math.round(target) - 1);
    },
    // Bring picture `index` (from 0) to the middle by the shortest way round.
    goTo(index) {
      const total = count();
      const current = Math.round(target);
      let step = modulo(Math.round(Number(index) || 0) - current, total);
      if (step > total / 2) step -= total;
      goTo(current + step);
    },
    open(index) {
      if (index === undefined) {
        open();
        return;
      }
      const total = count();
      const current = Math.round(position);
      let step = modulo(Math.round(Number(index) || 0) - current, total);
      if (step > total / 2) step -= total;
      open(current + step);
    },
    close() {
      close();
    },
    getState() {
      updateShape();
      const centre = [0, 0, 0];
      return {
        options: structuredClone(options),
        status: state,
        renderer: renderer?.type ?? "none",
        width,
        height,
        pitch: size.pitch,
        filmHeight: size.filmHeight,
        position,
        target,
        velocity,
        bend: energy,
        unrolled,
        unrolling,
        dragging,
        hovered: hovered === null ? null : modulo(hovered, count()),
        lift,
        open: openFrame === null ? null : modulo(openFrame, count()),
        reducedMotion: reduced,
        running: Boolean(raf),
        visible,
        frameCount,
        frames: frames().map(frame => ({
          picture: frame.image,
          colour: frame.colour,
          centre: project(shape, point(shape, frame.x, 0, centre), [0, 0]),
          box: bounds(windowOutline(shape, frame.x)),
        })),
        destroyed,
      };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      generation += 1;
      cancelLoad();
      stop();
      closing?.cancel();
      events.abort();
      resize.disconnect();
      intersection.disconnect();
      renderer?.destroy();
      host.replaceChildren(...original);
      items = [];
      images = [];
      state = "destroyed";
    },
  };
}
