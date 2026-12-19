import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bandBoxes, clearance, ringStrength } from '../lift-field';
import { TYPED_INIT_SCRIPT, TypedHeading, typeOut } from '../typed-heading';

const root = document.documentElement;

function arrive(path: string, { reducedMotion = false } = {}) {
  window.history.replaceState(null, '', path);
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }));
  // biome-ignore lint/security/noGlobalEval: this is the inline script, run as the page runs it
  // biome-ignore lint/complexity/noCommaOperator: indirect eval, so it runs in global scope
  (0, eval)(TYPED_INIT_SCRIPT);
  return root.dataset.hello;
}

beforeEach(() => {
  // This jsdom has no localStorage, matchMedia, or canvas.
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  delete root.dataset.hello;
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('when a page types', () => {
  it('types once for each page', () => {
    expect(arrive('/')).toBe('on');
    delete root.dataset.hello;
    expect(arrive('/')).toBeUndefined();
    expect(arrive('/work/felix')).toBe('on');
  });

  it.each(['/#ask', '/?ask=tell+me+about+felix'])('does not type at %s', path => {
    expect(arrive(path)).toBeUndefined();
    expect(arrive('/')).toBe('on');
  });

  it('never types under reduced motion', () => {
    expect(arrive('/', { reducedMotion: true })).toBeUndefined();
  });
});

describe('TypedHeading', () => {
  const title = () =>
    render(
      <TypedHeading as="h1" name="Blake Bauman">
        Hello, I’m
      </TypedHeading>
    );

  it('is one heading with its whole text, named for a screen reader', () => {
    title();
    const heading = screen.getByRole('heading', { level: 1, name: 'Hello, I’m Blake Bauman' });
    expect(heading.textContent).toBe('Hello, I’m Blake Bauman');
    expect(heading.querySelector('.name')?.textContent).toBe('Blake Bauman');
  });

  it('finishes as soon as the reader does anything', () => {
    arrive('/work/key');
    title();
    expect(root.dataset.hello).toBe('on');
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(root.dataset.hello).toBeUndefined();
  });

  it('finishes on its own, and does not replay on the way back', () => {
    vi.useFakeTimers();
    arrive('/work/timer');
    const { unmount } = title();
    act(() => vi.advanceTimersByTime(5000));
    expect(root.dataset.hello).toBeUndefined();
    unmount();
    title();
    expect(screen.getByRole('heading').dataset.typing).toBeUndefined();
  });

  describe('a section', () => {
    let report: (isIntersecting: boolean) => void;
    const section = (path: string) => {
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
            report = isIntersecting => callback([{ isIntersecting }]);
          }
          observe() {}
          disconnect() {}
        }
      );
      arrive(path);
      render(<TypedHeading as="h2">Record</TypedHeading>);
      return screen.getByRole('heading', { level: 2 });
    };

    it('types when scrolled to', () => {
      const heading = section('/work/scrolled');
      report(false);
      expect(heading.dataset.typing).toBeUndefined();
      report(true);
      expect(heading.dataset.typing).toBe('');
    });

    it('is left alone when already on screen', () => {
      const heading = section('/work/visible');
      report(true);
      expect(heading.dataset.typing).toBeUndefined();
    });
  });
});

describe('typeOut', () => {
  it.each(['Hello, I’m Blake Bauman', 'A much longer heading than any the site has, to be sure'])(
    'lands every character in order, inside two seconds: %s',
    text => {
      const { strokes, end } = typeOut(text, { start: 250, key: 46, longest: 1400 });
      for (const [i, stroke] of strokes.entries()) {
        expect(stroke.at + stroke.hold).toBe(strokes[i + 1]?.at ?? end);
        expect(stroke.hold).toBeGreaterThan(0);
      }
      expect(end).toBeLessThan(2200);
    }
  );
});

describe('the field', () => {
  it('keeps clear of text and is full strength away from it', () => {
    const box = [{ left: 100, top: 100, right: 200, bottom: 140 }];
    expect(clearance(150, 120, box)).toBe(0);
    expect(clearance(205, 120, box)).toBe(0);
    expect(clearance(220, 120, box)).toBeGreaterThan(0);
    expect(clearance(400, 120, box)).toBe(1);
  });

  it('files a box under every band it can affect', () => {
    const box = { left: 0, top: 60, right: 10, bottom: 140 };
    const at = bandBoxes([box]);
    for (const y of [35, 64, 100, 165]) expect(at(y)).toEqual([box]);
    expect(at(400)).toEqual([]);
  });

  it('lifts most on the ring', () => {
    expect(ringStrength(190, 190, 85)).toBe(1);
    expect(ringStrength(0, 190, 85)).toBeLessThan(0.01);
    expect(ringStrength(600, 190, 85)).toBeLessThan(0.01);
  });
});
