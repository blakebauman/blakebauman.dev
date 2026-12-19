import interTightWoff2 from '@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2?url';
import jetbrainsMonoWoff2 from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from 'react-router';
import type { Route } from './+types/root';
import resumeData from './chat/resume.json';
import { GRID_INIT_SCRIPT } from './components/grid';
import { LiftField } from './components/lift-field';
import { TYPED_INIT_SCRIPT } from './components/typed-heading';
import './app.css';

// Inter Tight is self-hosted and carries the whole type system, so its latin roman
// is preloaded on every page. The italic is preloaded by the home route alone,
// the one page that sets it above the fold. JetBrains Mono's latin is preloaded
// too: it is the metadata voice, in the masthead and the grid toggle on every
// page, and left to the CSS it was the one request chained HTML → CSS → font.
// Vite bundles every woff2 into the build output, served same-origin.
export const links: Route.LinksFunction = () => [
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
  // Starts downloading with the HTML rather than after the CSS is parsed. Font preloads require
  // crossOrigin even same-origin.
  {
    rel: 'preload',
    href: interTightWoff2,
    as: 'font',
    type: 'font/woff2',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'preload',
    href: jetbrainsMonoWoff2,
    as: 'font',
    type: 'font/woff2',
    crossOrigin: 'anonymous',
  },
  { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    // The scripts below set data attributes here before React arrives.
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* One committed look regardless of scheme, so one theme-color. */}
        <meta name="theme-color" content="#f8f9fa" />
        <script dangerouslySetInnerHTML={{ __html: GRID_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TYPED_INIT_SCRIPT }} />
        {/*
          Title, description, canonical, Open Graph and JSON-LD are per route
          (app/lib/seo.ts). Declaring them here as well emitted every one of
          them twice, with the home URL as every page's canonical.
        */}

        {/* Performance-focused meta tags */}
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content={resumeData.name} />

        <Meta />
        <Links />
      </head>
      <body className="antialiased">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <>
      <LiftField />
      <Outlet />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = 'Error';
  let details = 'Something went wrong on this page.';
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : `Error ${error.status}`;
    details =
      error.status === 404 ? 'That page is not part of the record.' : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <div className="bb-shell">
      <header className="bb-top">
        <div className="bb-wrap bb-top-in">
          <a className="bb-top-name" href="/">
            {resumeData.name}
          </a>
        </div>
      </header>

      <main className="bb-wrap" style={{ paddingBlock: 'clamp(64px, 14vh, 150px)' }}>
        <p className="t-meta">{message}</p>
        <h1 className="t-display" style={{ marginTop: 18, maxWidth: '14ch' }}>
          {details}
        </h1>
        {stack && (
          <pre
            className="bb-code"
            style={{
              marginTop: 32,
              padding: 18,
              overflowX: 'auto',
              font: '400 12.5px/1.65 var(--font-mono)',
            }}
          >
            <code>{stack}</code>
          </pre>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 40 }}>
          <a className="btn" href="/">
            Back to the record
          </a>
          <a
            className="btn-ghost"
            href={`mailto:${resumeData.email}?subject=Error%20on%20blakebauman.com`}
          >
            Report this
          </a>
        </div>
      </main>

      <footer className="bb-wrap bb-stamps" style={{ marginTop: 'auto' }}>
        <div className="bb-stamps-row">
          <span>Set in Inter Tight</span>
          <span>
            © {new Date().getFullYear()} {resumeData.name}
          </span>
        </div>
      </footer>
    </div>
  );
}
