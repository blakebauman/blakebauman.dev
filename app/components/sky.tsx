import { useEffect, useState } from 'react';
import { Dither } from '@/components/ui/dither';

/**
 * The band of dither behind the top of a page: one of fourteen dithered desert
 * scenes, and a different one on every load.
 *
 * Each load of the site starts one scene further along, so refreshing walks
 * through all fourteen in order; the place is kept in localStorage. That is a
 * browser fact, so the server renders the band empty and the scene appears
 * once it has loaded. Nothing changes while the page is open.
 *
 * Each scene exists at three grids: 1200 by 600 cells in `public/scenes/`,
 * 2400 by 1200 in `wide/` for screens from 1600px, and 3840 by 1920 in
 * `ultra/` for screens past 2400px. All three come from the dither script in
 * the felix repository, run over the same photographs with its wide grid set
 * to that size.
 *
 * The footer (`foot`) draws a scene too, half the list further along, so the
 * two ends of a page never show the same place.
 */
export const SCENES = [
  'painted-desert',
  'cathedral-rock',
  'san-francisco-peaks',
  'sedona-red-rock',
  'monsoon',
  'jerome-hillside',
  'sedona-snow',
  'desert-twilight',
  'sabino-sunrise',
  'prickly-pear',
  'sonoran-noon',
  'saguaro-dusk',
  'saguaro-night-sky',
  'saguaro-stars',
] as const;

const STORE_KEY = 'bb-sky';

/** This load's scene: one on from the last load's. Read once per load. */
let start: number | null = null;
function startScene() {
  if (start !== null) return start;
  let last = -1;
  try {
    last = Number.parseInt(window.localStorage.getItem(STORE_KEY) ?? '', 10);
  } catch {
    // Storage can be blocked; every load then shows the first scene.
  }
  start = ((Number.isFinite(last) ? last : -1) + 1) % SCENES.length;
  try {
    window.localStorage.setItem(STORE_KEY, String(start));
  } catch {
    // Same: nothing to remember it in.
  }
  return start;
}

/** How far along the list each placement starts from the top one. */
const OFFSETS = { short: 0, foot: 7 } as const;

export function Sky({ variant }: { variant?: keyof typeof OFFSETS }) {
  // Empty on the server and on the first client render, which must match it.
  const [scene, setScene] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const offset = variant ? OFFSETS[variant] : 0;
    setScene(SCENES[(startScene() + offset) % SCENES.length] ?? SCENES[0]);
  }, [variant]);

  // The top of a page draws its scene live: Magic UI's Dither samples the
  // scene's luminance and sets a Bayer dot wherever it is dark. Two stops,
  // ink then clear, so dark ground takes ink and the sky stays the sheet; the
  // image is still, so nothing moves. The footer keeps its pre-dithered file.
  if (variant !== 'foot') {
    return (
      <div className={variant ? `bb-sky live ${variant}` : 'bb-sky live'} aria-hidden="true">
        {scene && (
          <Dither
            src={`/scenes/wide/${scene}.png`}
            colors={['var(--ink)', 'transparent']}
            dotSize={2}
            intensity={1}
            speed={0}
          />
        )}
      </div>
    );
  }

  return (
    <div className={variant ? `bb-sky ${variant}` : 'bb-sky'} aria-hidden="true">
      {scene && (
        <picture>
          {/* A wide screen gets a finer rendering, which app.css draws one cell
              to a CSS pixel. Keep these widths equal to its media queries'. */}
          <source media="(min-width: 2401px)" srcSet={`/scenes/ultra/${scene}.png`} />
          <source media="(min-width: 1600px)" srcSet={`/scenes/wide/${scene}.png`} />
          <img
            // A cached scene can finish before React attaches `onLoad`.
            ref={img => {
              if (img?.complete && img.naturalWidth > 0) setLoaded(true);
            }}
            src={`/scenes/${scene}.png`}
            alt=""
            decoding="async"
            // Only the top of the page is in view on arrival.
            loading={variant === 'foot' ? 'lazy' : undefined}
            onLoad={() => setLoaded(true)}
            className={loaded ? 'on' : undefined}
          />
        </picture>
      )}
    </div>
  );
}
