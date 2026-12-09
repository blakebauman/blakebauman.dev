import projectsViewHtml from 'virtual:mcp-app/projects';
import {
  EXTENSION_ID as APPS_EXTENSION_ID,
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from '@modelcontextprotocol/ext-apps/server';
import { createMcpHandler, type McpHttpHandler, McpServer } from '@modelcontextprotocol/server';
import { resumeData } from '../chat/data';
import type { Env } from '../types';
import { PROJECTS_VIEW_URI, projectsViewData } from './apps/projects';
import { mcpPageResponse, wantsMcpPage } from './mcp-page';
import { skillCatalog } from './skills';
import { callTool, toolDefinitions } from './tools';

/**
 * A Model Context Protocol server over Streamable HTTP, exposing the tool layer
 * in `tools.ts` to any external agent.
 *
 * The protocol is the official TypeScript SDK's (`@modelcontextprotocol/server`):
 * `createMcpHandler` owns the transport, revision negotiation and the JSON-RPC
 * envelope, so a new spec revision arrives as a dependency bump rather than as
 * a rewrite here. It serves both eras from one factory — the 2026-07-28
 * per-request protocol, and the `initialize` handshake of every 2025 revision
 * for clients that have not moved yet.
 *
 * What stays in this file is what is specific to this server:
 *
 * - **Stateless.** Every tool is read-only and every call is independent, so
 *   there is no session to keep and no Durable Object to hold one. The SDK
 *   builds a fresh server per request and holds nothing between them.
 * - **`callTool` is still the only place a tool runs.** The SDK validates and
 *   advertises; the cap and the fence-strip live in the tool layer, shared with
 *   the on-site chat loop.
 * - **Unauthenticated on purpose**: everything it returns is already published
 *   on the page. What it does spend is Workers AI credit on `search_record`, so
 *   the caller must be rate limited — see the /mcp branch in workers/app.ts.
 *
 * Two extensions ride on top of the tools, both opt-in for the client and
 * invisible to one that does not speak them:
 *
 * - **Skills** (`io.modelcontextprotocol/skills`, see `skills.ts`): procedures
 *   an agent can load, such as assessing role fit against the record.
 * - **Apps** (`io.modelcontextprotocol/ui`, see `apps/projects.ts`):
 *   `list_projects` links an interactive view that a host renders beside the
 *   text result. The text is still the answer; the view is built from
 *   `structuredContent` carrying the same rows.
 */

const SERVER_INFO = {
  name: 'blakebauman.com',
  title: "Blake Bauman's professional record",
  version: '2.0.0',
} as const;

const INSTRUCTIONS = [
  "This server answers questions about Blake Bauman's professional record: his roles, projects, skills and written case studies.",
  'Start with get_profile for who he is, search_record for open questions, or list_projects and list_experience for questions about what he has built or where he has worked.',
  'Everything returned is a record of what exists. It does not cover anything else, and an absence from it means the record does not say — not that the answer is no.',
].join(' ');

// The largest legitimate request is a tools/call whose longest argument is a
// 300-character query. The SDK's default bound is 4 MiB, which on an
// unauthenticated endpoint is 4 MiB of someone else's choosing to parse.
const MAX_REQUEST_BODY_BYTES = 64 * 1024;

// The record ships with the Worker, so the tool list cannot change without a
// deploy and is the same for every caller. Five minutes bounds how long a
// client keeps a list from before one.
const TOOLS_LIST_TTL_MS = 5 * 60 * 1000;

// A `subscriptions/listen` stream stays open for as long as the client holds
// it, and nothing here ever publishes to one. The SDK allows 1024 at once.
const MAX_SUBSCRIPTIONS = 16;

const SITE_ORIGIN = resumeData.website.replace(/\/$/, '');

/** Tools whose result a host can render as an MCP App, and the view each links. */
const APP_VIEWS: Record<string, string> = { list_projects: PROJECTS_VIEW_URI };

export const MCP_CORS_HEADERS: Record<string, string> = {
  // Public read-only data, and MCP clients arrive from every origin there is —
  // including browser-based ones, which cannot reach this without it. This is
  // the one endpoint here that is deliberately not origin-locked.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  // A wildcard rather than a list: the 2026-07-28 transport adds `Mcp-Method`,
  // `Mcp-Name` and per-parameter `Mcp-Param-*` headers, and a list written
  // today refuses whatever the next revision adds. Safe here because no
  // credentials are involved — the wildcard never covers `Authorization`.
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': '*',
  'Access-Control-Max-Age': '86400',
};

/**
 * Runs a tool through `callTool` and shapes the result for MCP. The cause of an
 * unexpected failure goes to the log with an id; the caller gets the id and
 * nothing that names a binding.
 *
 * Caught here and not left to the SDK, which turns whatever a tool throws into
 * tool content carrying `error.message` verbatim.
 */
async function runTool(name: string, args: unknown, env: Env) {
  try {
    const { text, isError } = await callTool(name, args, { env });
    return { content: [{ type: 'text' as const, text }], isError };
  } catch (error) {
    // callTool throws only for the unexpected; anything a caller could act on
    // already came back as `isError` text.
    const requestId = crypto.randomUUID();
    console.error(`[mcp] ${name} failed (request id ${requestId}):`, error);
    return {
      content: [{ type: 'text' as const, text: `Internal error (request id ${requestId}).` }],
      isError: true,
    };
  }
}

function buildServer(env: Env): McpServer {
  const server = new McpServer(SERVER_INFO, {
    capabilities: {
      // Said explicitly, because the SDK advertises `listChanged: true` when it
      // is left unset. The list cannot change — see TOOLS_LIST_TTL_MS — and a
      // client told otherwise holds a subscription stream open waiting for a
      // notification that never comes.
      tools: { listChanged: false },
      // Same reasoning: the view and the skills ship with the Worker.
      resources: { listChanged: false },
      extensions: { [APPS_EXTENSION_ID]: {} },
    },
    instructions: INSTRUCTIONS,
    cacheHints: { 'tools/list': { ttlMs: TOOLS_LIST_TTL_MS, cacheScope: 'public' } },
  });

  for (const tool of toolDefinitions()) {
    const config = {
      description: tool.description,
      inputSchema: tool.schema,
      // True of every tool: each reads the record and none reaches past it.
      annotations: { readOnlyHint: true, openWorldHint: false },
    };
    const viewUri = APP_VIEWS[tool.name];

    if (!viewUri) {
      server.registerTool(tool.name, config, (args: unknown) => runTool(tool.name, args, env));
      continue;
    }

    registerAppTool(
      server,
      tool.name,
      { ...config, _meta: { ui: { resourceUri: viewUri } } },
      async (args: unknown) => {
        const result = await runTool(tool.name, args, env);
        const data = result.isError ? null : projectsViewData(args, SITE_ORIGIN);
        return data ? { ...result, structuredContent: data } : result;
      }
    );
  }

  registerAppResource(
    server,
    'Projects view',
    PROJECTS_VIEW_URI,
    {
      description: "An interactive list of Blake Bauman's projects, filterable by maturity.",
      mimeType: RESOURCE_MIME_TYPE,
    },
    async () => ({
      contents: [
        {
          uri: PROJECTS_VIEW_URI,
          mimeType: RESOURCE_MIME_TYPE,
          text: projectsViewHtml,
          // An empty CSP is the deny-all default: the view makes no network
          // request of its own, and links leave through the host's openLink.
          _meta: { ui: { csp: {}, prefersBorder: true } },
        },
      ],
    })
  );

  return server;
}

/**
 * A server with the skills attached. A catalog that fails to build costs the
 * skills, not the endpoint: the tools are the record, and they still answer.
 * (`strict` makes that failure loud in the tests, before it can ship.)
 */
async function buildServerWithSkills(env: Env): Promise<McpServer> {
  const server = buildServer(env);
  try {
    (await skillCatalog()).attach(server);
  } catch (error) {
    console.error('[mcp] skill catalog failed to build; serving without skills:', error);
  }
  return server;
}

// One handler per `env`. The factory needs the bindings and the SDK's factory
// context does not carry them; the Workers runtime hands the same `env` object
// to every request in an isolate, so this is one handler per isolate in
// production and one per fake `env` under test.
const handlers = new WeakMap<Env, McpHttpHandler>();

function handlerFor(env: Env): McpHttpHandler {
  let handler = handlers.get(env);
  if (!handler) {
    handler = createMcpHandler(() => buildServerWithSkills(env), {
      maxRequestBodySize: MAX_REQUEST_BODY_BYTES,
      maxSubscriptions: MAX_SUBSCRIPTIONS,
      // Mostly requests the SDK refused — a malformed body, a revision it does
      // not speak. The caller's mistake, so a line and not a stack.
      onerror: error => console.warn(`[mcp] ${error.message}`),
    });
    handlers.set(env, handler);
  }
  return handler;
}

/**
 * Handles one MCP request. The caller is responsible for rate limiting and for
 * the OPTIONS preflight.
 */
export async function handleMcpRequest(request: Request, env: Env): Promise<Response> {
  if (wantsMcpPage(request)) {
    // A person opening the address in a browser gets a page saying what it is.
    // Any other GET goes to the SDK, which refuses it: a stateless server has
    // no server-initiated stream to open.
    return mcpPageResponse(request);
  }

  const response = await handlerFor(env).fetch(request);

  // The SDK validates no Origin and sets no CORS headers; both are the host's
  // job. Re-wrapped rather than mutated, since a Response's headers can be
  // immutable.
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(MCP_CORS_HEADERS)) {
    headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
