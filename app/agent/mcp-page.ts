import { resumeData } from '../chat/data';
import { skillSummaries } from './skills';
import { listTools } from './tools';

/**
 * The page a person gets when they open /mcp in a browser.
 *
 * The endpoint speaks JSON-RPC over POST, so a browser GET used to land on a
 * bare 405. The footer links the endpoint, which makes that the first thing a
 * curious reader saw. This page says what the address is and how to connect a
 * client to it.
 *
 * Self-contained on purpose: no stylesheet, script or font request, so it
 * depends on nothing the build fingerprints. The colours are the page's own
 * tokens copied from app.css; re-copy them after a palette change.
 */

const SHEET = '#f8f9fa';
const ARTIFACT = '#212529';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Tool descriptions are written for a model and run to several sentences of
 * routing advice. The first sentence is the part that says what the tool is.
 */
function firstSentence(text: string): string {
  const end = text.search(/[.:](\s|$)/);
  return end === -1 ? text : `${text.slice(0, end)}.`;
}

/**
 * True when the caller is a browser asking for a document. An MCP client that
 * probes GET for a server-initiated stream sends `text/event-stream` and no
 * `text/html`; it must keep getting the 405 the transport specifies.
 */
export function wantsMcpPage(request: Request): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  return (request.headers.get('Accept') ?? '').includes('text/html');
}

export function mcpPageResponse(request: Request): Response {
  // The published address, not the request's: behind a proxy or a local run
  // the request URL is not the one a reader should copy.
  const endpoint = `${resumeData.website.replace(/\/$/, '')}/mcp`;
  const tools = listTools()
    .map(
      tool =>
        `<li><code>${escapeHtml(tool.name)}</code><span>${escapeHtml(firstSentence(tool.description))}</span></li>`
    )
    .join('\n        ');
  const skills = skillSummaries()
    .map(
      skill =>
        `<li><code>${escapeHtml(skill.name)}</code><span>${escapeHtml(firstSentence(skill.description))}</span></li>`
    )
    .join('\n        ');
  const config = JSON.stringify(
    { mcpServers: { 'blake-bauman': { type: 'http', url: endpoint } } },
    null,
    2
  );

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <meta name="theme-color" content="${SHEET}" />
    <title>MCP server · Blake Bauman</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: ${SHEET};
        color: ${ARTIFACT};
        font: 400 17px/1.55 "Inter Tight", system-ui, -apple-system, "Segoe UI", sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      main { max-width: 680px; margin: 0 auto; padding: clamp(40px, 10vh, 96px) 24px 72px; }
      h1 { font-size: clamp(30px, 5vw, 44px); font-weight: 500; line-height: 1.1; letter-spacing: -0.02em; margin: 0 0 16px; text-wrap: balance; }
      h2 { font-size: 20px; font-weight: 500; margin: 48px 0 12px; }
      p { margin: 0 0 14px; max-width: 62ch; text-wrap: pretty; }
      code, pre { font: 400 13px/1.6 "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace; }
      pre {
        margin: 0 0 14px;
        padding: 14px 16px;
        overflow-x: auto;
        background: ${ARTIFACT};
        color: ${SHEET};
      }
      ul { list-style: none; margin: 0; padding: 0; border-top: 1px solid color-mix(in srgb, ${ARTIFACT} 18%, ${SHEET}); }
      li {
        display: grid;
        grid-template-columns: 150px 1fr;
        gap: 4px 20px;
        padding: 12px 0;
        border-bottom: 1px solid color-mix(in srgb, ${ARTIFACT} 18%, ${SHEET});
      }
      li code { padding-top: 3px; }
      a { color: inherit; text-decoration-thickness: 1px; text-underline-offset: 3px; }
      a:hover { text-decoration-thickness: 3px; }
      a:focus-visible { outline: 2px solid ${ARTIFACT}; outline-offset: 3px; }
      nav { margin-top: 48px; display: flex; flex-wrap: wrap; gap: 8px 24px; }
      @media (max-width: 520px) { li { grid-template-columns: 1fr; } }
    </style>
  </head>
  <body>
    <main>
      <h1>This address is an MCP server</h1>
      <p>
        It lets an AI agent read Blake Bauman's professional record directly: roles, projects,
        skills and written case studies. It speaks the Model Context Protocol over HTTP POST, so
        there is nothing to browse here. Add it to a client instead.
      </p>

      <h2>Connect a client</h2>
      <p>The server is public and read-only. It needs no key and no sign-in.</p>
      <pre>${escapeHtml(endpoint)}</pre>
      <p>In Claude Code:</p>
      <pre>claude mcp add --transport http blake-bauman ${escapeHtml(endpoint)}</pre>
      <p>In a client configured with JSON:</p>
      <pre>${escapeHtml(config)}</pre>

      <h2>Tools</h2>
      <ul>
        ${tools}
      </ul>

      <h2>Skills</h2>
      <p>
        Procedures an agent can load, saying which tools to call for a task and how to report what
        they return. Clients that support MCP skills list them with <code>skills/list</code>.
      </p>
      <ul>
        ${skills}
      </ul>

      <h2>App</h2>
      <p>
        In clients that support MCP Apps, <code>list_projects</code> also opens an interactive
        project list you can filter by maturity and ask about.
      </p>

      <nav>
        <a href="/">Read the record as a page</a>
        <a href="/llms.txt">Read llms.txt</a>
      </nav>
    </main>
  </body>
</html>
`;

  return new Response(request.method === 'HEAD' ? null : html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      // The same URL answers a browser and an MCP client differently.
      Vary: 'Accept',
      'X-Robots-Tag': 'noindex',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}
