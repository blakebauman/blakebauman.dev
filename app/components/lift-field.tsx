import { useEffect, useRef } from 'react';
import { TYPING_EVENT, typedFor, typingHeading } from './typed-heading';

/**
 * The page's dot grid, lifting off the sheet around the cursor.
 *
 * One canvas behind every page. Each particle's home is a point of the grid the
 * body already paints, so at rest there is nothing here to see. Near the
 * pointer, dots rise into a ring of short ink dashes turning around it, and when
 * the pointer stops they drop back and the loop ends: nothing moves unless the
 * reader does. While a heading types, the field follows its caret instead.
 *
 * Text is never drawn over. Every line of it is measured, and the dashes fade
 * out around it.
 */

/** The ring's radius as a share of the viewport's width, between two sizes. */
const RING_SHARE = 0.11;
const RING_MIN = 130;
const RING_MAX = 330;
/** How far a dot travels at the crest, outward and around, as shares of the radius. */
const LIFT = 0.2;
const SWIRL = 0.26;
/** Stillness after which the field settles. */
const REST_MS = 900;
/** Clear space around text, and the distance over which dashes fade into it. */
const TEXT_MARGIN = 8;
const TEXT_FADE = 22;
/** When a title finishes: a ring that runs out from its last letter. */
const RELEASE_MS = 1100;
const RELEASE_REACH = 1100;
/** A very wide screen at 2x is drawn coarser: the dots are 2px squares. */
const MAX_PIXELS = 9e6;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** 0 inside a box's margin, rising to 1 clear of every box. */
export function clearance(x: number, y: number, boxes: readonly Box[]): number {
  let nearest = TEXT_MARGIN + TEXT_FADE;
  for (const box of boxes) {
    const dx = Math.max(box.left - x, 0, x - box.right);
    const dy = Math.max(box.top - y, 0, y - box.bottom);
    nearest = Math.min(nearest, Math.hypot(dx, dy));
  }
  return Math.max(0, (nearest - TEXT_MARGIN) / TEXT_FADE);
}

/** How strongly a ring of `radius` lifts a dot `distance` from its centre. */
export function ringStrength(distance: number, radius: number, width: number): number {
  const offset = (distance - radius) / width;
  return Math.exp(-offset * offset);
}

const BAND = 64;
const NONE: readonly Box[] = [];

/** Boxes filed by horizontal band, so a dot is checked against its neighbours only. */
export function bandBoxes(boxes: readonly Box[]): (y: number) => readonly Box[] {
  const reach = TEXT_MARGIN + TEXT_FADE;
  const bands = new Map<number, Box[]>();
  for (const box of boxes) {
    const last = Math.floor((box.bottom + reach) / BAND);
    for (let band = Math.floor((box.top - reach) / BAND); band <= last; band += 1) {
      const filed = bands.get(band);
      if (filed) filed.push(box);
      else bands.set(band, [box]);
    }
  }
  return y => bands.get(Math.floor(y / BAND)) ?? NONE;
}

// Containers with a ground of their own, cleared whole.
const SOLID = '.bb-chat-frame, .bb-figure-scroll, .bb-code, .bb-top';

/** Where the page's text sits, line by line, in page coordinates. */
function textBoxes(): Box[] {
  const boxes: Box[] = [];
  const add = (rect: DOMRect) => {
    if (rect.width < 2 || rect.height < 2) return;
    boxes.push({
      left: rect.left + window.scrollX,
      top: rect.top + window.scrollY,
      right: rect.right + window.scrollX,
      bottom: rect.bottom + window.scrollY,
    });
  };

  // A typed heading is a node a letter, so its line is measured through the span
  // that holds them all.
  for (const el of document.querySelectorAll(`${SOLID}, [data-typed] > span, .bb-rule`)) {
    // The bar stays with the viewport, and has a ground of its own.
    if (!el.matches('.bb-top')) for (const rect of el.getClientRects()) add(rect);
  }

  const range = document.createRange();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, node =>
    !node.nodeValue?.trim() || node.parentElement?.closest(`${SOLID}, [data-typed], script, style`)
      ? NodeFilter.FILTER_REJECT
      : NodeFilter.FILTER_ACCEPT
  );
  while (walker.nextNode()) {
    range.selectNodeContents(walker.currentNode);
    for (const rect of range.getClientRects()) add(rect);
  }
  return boxes;
}

export function LiftField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cleanup = new AbortController();
    const { signal } = cleanup;

    let width = 0;
    let height = 0;
    let ratio = 1;
    let ring = RING_MIN;
    let gap = 22;
    let boxesAt: ReturnType<typeof bandBoxes> | null = null;

    const pointer = { x: 0, y: 0, easedX: 0, easedY: 0, energy: 0, movedAt: -REST_MS };
    let following: HTMLElement | null = null;
    let release: { x: number; y: number; at: number } | null = null;
    let frame = 0;
    let last = 0;

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      ring = Math.min(RING_MAX, Math.max(RING_MIN, width * RING_SHARE));
      ratio = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.max(1, Math.sqrt(MAX_PIXELS / (width * height || 1)))
      );
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const styles = getComputedStyle(canvas);
      ctx.fillStyle = styles.color;
      gap = Number.parseFloat(styles.getPropertyValue('--dot-gap')) || gap;
    };

    /** Point the field somewhere, in viewport coordinates. */
    const aim = (x: number, y: number, now: number) => {
      if (pointer.energy < 0.02) {
        // Coming back from rest it rises where it is wanted, rather than flying
        // in from where it last was.
        pointer.easedX = x;
        pointer.easedY = y;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.movedAt = now;
    };

    const followCaret = (heading: HTMLElement, now: number) => {
      const time = typedFor(heading);
      const keys = [...heading.querySelectorAll<HTMLElement>('.key')];
      const landed = keys.filter(
        key => Number.parseFloat(key.style.getPropertyValue('--at')) <= time
      );
      const rect = landed.at(-1)?.getBoundingClientRect();
      if (rect) aim(rect.right, rect.top + rect.height / 2, now);

      const cutShort = typingHeading() !== heading;
      if (cutShort || landed.length === keys.length) {
        following = null;
        pointer.movedAt = now - REST_MS;
        // A title that finished lets go; one cut short by the reader stops.
        if (!cutShort && rect && heading.matches('h1')) {
          release = { x: pointer.x, y: pointer.y, at: now };
        }
      }
    };

    const draw = (x: number, y: number, angle: number, strength: number) => {
      // Sizes vary by a fixed hash, so the ring has grain rather than rows.
      const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const grain = 0.35 + 0.65 * (hash - Math.floor(hash));
      const push = ring * LIFT * strength;
      const turn = ring * SWIRL * strength;
      const ux = Math.cos(angle);
      const uy = Math.sin(angle);
      const ox = ux * push - uy * turn;
      const oy = uy * push + ux * turn;
      // Measured where the dash lands, not where its dot lives: a risen dot is far
      // enough from home to be over a different line.
      const room = clearance(x + ox, y + oy, boxesAt?.(y + oy) ?? NONE);
      if (room === 0) return;
      // A square grain, stretching into a dash along its own path as it rises.
      const long = 2 + strength * 13 * grain;
      const thick = 1.5 + strength * 2 * grain;
      const reach = Math.hypot(ox, oy) || 1;
      const cos = (ox / reach) * ratio;
      const sin = (oy / reach) * ratio;
      ctx.globalAlpha = Math.min(1, strength * 1.15) * room * (0.4 + 0.6 * grain);
      ctx.setTransform(cos, sin, -sin, cos, (x + ox) * ratio, (y - window.scrollY + oy) * ratio);
      ctx.fillRect(-long / 2, -thick / 2, long, thick);
    };

    /** Draws one ring, given in viewport coordinates. */
    const drawRing = (cx: number, cy: number, radius: number, band: number, energy: number) => {
      const reach = radius + band * 2.2;
      const step = gap / 2;
      const scroll = window.scrollY;
      // The grid is the page's, so it scrolls with it.
      const first = (from: number) => Math.ceil((from - gap / 2) / step) * step + gap / 2;
      const top = Math.max(0, cy - reach) + scroll;
      const bottom = Math.min(height, cy + reach) + scroll;
      const right = Math.min(width, cx + reach);
      for (let y = first(top); y < bottom; y += step) {
        for (let x = first(Math.max(0, cx - reach)); x < right; x += step) {
          const dx = x - cx;
          const dy = y - scroll - cy;
          const strength = ringStrength(Math.hypot(dx, dy), radius, band) * energy;
          if (strength < 0.02) continue;
          draw(x, y, Math.atan2(dy, dx), strength);
        }
      }
    };

    const tick = (now: number) => {
      frame = 0;
      boxesAt ??= bandBoxes(textBoxes());
      if (following) followCaret(following, now);

      const beats = Math.min(Math.max(now - last, 0), 48) / 16.7;
      last = now;
      const awake = now - pointer.movedAt < REST_MS;
      pointer.energy += ((awake ? 1 : 0) - pointer.energy) * (1 - 0.92 ** beats);
      const trail = 1 - 0.86 ** beats;
      pointer.easedX += (pointer.x - pointer.easedX) * trail;
      pointer.easedY += (pointer.y - pointer.easedY) * trail;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const radius = ring * (1 + Math.sin(now / 620) * 0.1);
      if (pointer.energy > 0.02) {
        drawRing(pointer.easedX, pointer.easedY, radius, ring * 0.45, pointer.energy);
      }
      if (release) {
        const age = (now - release.at) / RELEASE_MS;
        if (age < 1) {
          const out = 1 - (1 - age) ** 3;
          drawRing(release.x, release.y, ring + out * RELEASE_REACH, ring * 0.55, 1 - age);
        } else {
          release = null;
        }
      }

      if (awake || following || release || pointer.energy > 0.02) wake();
    };

    const wake = () => {
      if (frame || document.hidden || reduced.matches) return;
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!frame) last = performance.now();
      wake();
    };

    const onMove = (event: PointerEvent) => {
      // A finger scrolls; only a hovering pointer is pointing at anything.
      if (event.pointerType === 'touch' || following) return;
      aim(event.clientX, event.clientY, performance.now());
      start();
    };

    const onTyping = () => {
      // The reader's own pointer comes first.
      const heading = typingHeading();
      if (!heading || performance.now() - pointer.movedAt < REST_MS) return;
      following = heading;
      start();
    };

    resize();
    // Text is measured again, when next needed, after anything moves it: a new
    // page, a late font, an answer arriving in the chat.
    const observer = new ResizeObserver(() => {
      boxesAt = null;
    });
    observer.observe(document.body);
    window.addEventListener(
      'resize',
      () => {
        resize();
        boxesAt = null;
      },
      { signal }
    );
    document.fonts?.ready.then(() => {
      boxesAt = null;
    });
    window.addEventListener('pointermove', onMove, { passive: true, signal });
    window.addEventListener(
      TYPING_EVENT,
      () => {
        boxesAt = null;
        onTyping();
      },
      { signal }
    );
    document.addEventListener('visibilitychange', start, { signal });
    onTyping();

    return () => {
      cleanup.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="bb-lift print:hidden" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
