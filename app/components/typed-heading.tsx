import { useLayoutEffect, useRef } from 'react';

/**
 * A heading that types itself the first time a visitor reaches it.
 *
 * The typing is CSS: every character carries its own delay, and an attribute is
 * what makes the delays apply. Without it, or without JavaScript, the heading
 * is simply there, so nothing can strand a heading half typed.
 *
 * A page's title has to be typing at first paint, before React arrives, so
 * TYPED_INIT_SCRIPT puts `data-hello` on <html>. Every other heading, and a
 * title reached by a client-side link, takes `data-typing` on itself.
 *
 * Each page types once per browser, and never under reduced motion.
 */

const SEEN_KEY = 'bb-typed:';

/** Uneven by a fixed pattern, so it reads as typed and server and client agree. */
const RHYTHM = [0, 0.3, -0.18, 0.48, -0.26, 0.12, 0.4, -0.1];
const TITLE = { start: 250, key: 46, longest: 1400 };
/** Sections are read in passing, so they are quicker and never long. */
const SECTION = { start: 0, key: 30, longest: 700 };
const COMMA_PAUSE = 5;
/** How long the caret stays after the last character. */
const CARET_REST_MS = 1300;

interface Stroke {
  char: string;
  at: number;
  /** Until the next stroke, which is how long the caret sits here. */
  hold: number;
}

/** When each character of `text` lands, in milliseconds. */
export function typeOut(
  text: string,
  { start, key, longest }: typeof TITLE
): { strokes: Stroke[]; end: number } {
  const chars = [...text];
  const pace = Math.min(key, longest / chars.length);
  let at = start;
  const strokes = chars.map((char, index) => {
    const beat = 1 + (RHYTHM[index % RHYTHM.length] as number) + (char === ',' ? COMMA_PAUSE : 0);
    const stroke = { char, at: Math.round(at), hold: Math.round(pace * beat) };
    at = stroke.at + stroke.hold;
    return stroke;
  });
  return { strokes, end: at };
}

/** The heading typing now, if one is. */
export function typingHeading(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-hello] h1[data-typed], [data-typing]');
}

/**
 * How long a heading has been typing, in milliseconds; Infinity once every
 * letter has landed. Read off the last letter because a finished animation is
 * no longer reported, and the last is the only one still running throughout.
 */
export function typedFor(heading: HTMLElement): number {
  const keys = heading.querySelectorAll('.key');
  const time = keys[keys.length - 1]?.getAnimations?.()[0]?.currentTime;
  return typeof time === 'number' ? time : Number.POSITIVE_INFINITY;
}

/** Announces that a heading has started, for the field that follows its caret. */
export const TYPING_EVENT = 'bb-typing';

// Whether each page visited in this load was new to this browser.
const fresh = new Map<string, boolean>();
// Headings that have had their turn, so coming back to a page does not replay it.
const typed = new Set<string>();

/** A link into a section, or a question handed over in the URL, lands the
 *  reader somewhere the title is not, and does not count as a first visit. */
function isFresh(): boolean {
  const { pathname, hash, search } = window.location;
  const known = fresh.get(pathname);
  if (known !== undefined) return known;

  let result = document.documentElement.dataset.hello === 'on';
  try {
    if (
      !result &&
      !hash &&
      !search.includes('ask=') &&
      !localStorage.getItem(SEEN_KEY + pathname)
    ) {
      localStorage.setItem(SEEN_KEY + pathname, '1');
      result = true;
    }
  } catch {
    // Storage can be blocked. Without a memory of the visit, nothing types.
  }
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) result = false;
  fresh.set(pathname, result);
  return result;
}

function Keys({ strokes }: { strokes: Stroke[] }) {
  return strokes.map(({ char, at, hold }, index) => (
    <span
      // biome-ignore lint/suspicious/noArrayIndexKey: fixed text, characters never reorder
      key={index}
      className="key"
      style={{ '--at': `${at}ms`, '--hold': `${hold}ms` } as React.CSSProperties}
    >
      {char}
    </span>
  ));
}

interface TypedHeadingProps {
  as: 'h1' | 'h2';
  id?: string;
  children: string;
  /** The end of the text, held together on one line. */
  name?: string;
}

export function TypedHeading({ as: Tag, id, children, name }: TypedHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const text = name ? `${children} ${name}` : children;
  const isTitle = Tag === 'h1';
  const { strokes, end } = typeOut(text, isTitle ? TITLE : SECTION);
  const nameAt = name ? strokes.length - [...name].length : strokes.length;

  useLayoutEffect(() => {
    const heading = ref.current;
    const root = document.documentElement;
    const turn = `${window.location.pathname} ${text}`;
    if (!heading || typed.has(turn) || !isFresh()) return;

    const cleanup = new AbortController();
    const { signal } = cleanup;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      if (isTitle) delete root.dataset.hello;
      delete heading.dataset.typing;
      cleanup.abort();
    };
    const done = () => {
      typed.add(turn);
      finish();
    };

    const type = () => {
      const started = isTitle && root.dataset.hello === 'on';
      if (!started) heading.dataset.typing = '';
      const elapsed = started ? Math.min(end, typedFor(heading)) : 0;
      timer = setTimeout(done, end + CARET_REST_MS - elapsed);
      // Any sign of a reader who wants to get on with it ends the typing. A
      // section types because it was scrolled to, so there scrolling is not one.
      const signs = ['keydown', 'pointerdown', ...(isTitle ? ['wheel', 'touchmove'] : [])];
      for (const sign of signs) {
        window.addEventListener(sign, done, { passive: true, signal });
      }
      window.dispatchEvent(new Event(TYPING_EVENT));
    };

    let observer: IntersectionObserver | undefined;
    if (isTitle) {
      type();
    } else if (typeof IntersectionObserver !== 'undefined') {
      // The first report is where the heading already is. One on screen from the
      // start has been read, and taking it away to type it would be a flicker.
      let arrived = false;
      observer = new IntersectionObserver(entries => {
        const visible = entries.some(entry => entry.isIntersecting);
        if (visible) {
          observer?.disconnect();
          if (arrived) type();
        }
        arrived = true;
      });
      observer.observe(heading);
    }

    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      finish();
    };
  }, [end, isTitle, text]);

  return (
    // Named whole, so a screen reader hears a phrase, not letters.
    <Tag ref={ref} id={id} aria-label={text} data-typed="">
      <span aria-hidden="true">
        <Keys strokes={strokes.slice(0, nameAt)} />
        {name && (
          <span className="name">
            <Keys strokes={strokes.slice(nameAt)} />
          </span>
        )}
      </span>
    </Tag>
  );
}

/** Runs before first paint, for the page the visitor arrives on. */
export const TYPED_INIT_SCRIPT = `try{var k='${SEEN_KEY}'+location.pathname;if(!location.hash&&!location.search.includes('ask=')&&!localStorage.getItem(k)&&!matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.dataset.hello='on';localStorage.setItem(k,'1')}}catch(e){}`;
