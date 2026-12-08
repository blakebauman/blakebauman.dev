import { describe, expect, it, vi } from 'vitest';
import type { Env } from '../../types';
import { handleMcpRequest } from '../mcp';
import { listTools } from '../tools';

const env = {} as Env;

const MODERN = '2026-07-28';

/** Only the fields these tests assert on. */
interface RpcEnvelope {
  result?: {
    protocolVersion?: string;
    supportedVersions?: string[];
    capabilities?: { tools?: { listChanged?: boolean } };
    serverInfo?: { name?: string };
    instructions?: string;
    tools?: Array<{
      name: string;
      description: string;
      inputSchema: { type?: string; required?: string[] };
      annotations?: { readOnlyHint?: boolean };
    }>;
    content?: Array<{ type: string; text: string }>;
    isError?: boolean;
    resultType?: string;
    ttlMs?: number;
    cacheScope?: string;
    _meta?: Record<string, { name?: string }>;
  };
  error?: { code: number; message: string; data?: { supported?: string[] } };
}

/**
 * The SDK answers a 2025-era request over SSE and a 2026-07-28 one as plain
 * JSON. Either way there is one JSON-RPC message in the body.
 */
async function readEnvelope(response: Response): Promise<RpcEnvelope | null> {
  const text = await response.text();
  if (!text) return null;
  if (response.headers.get('Content-Type')?.includes('text/event-stream')) {
    const data = text
      .split('\n')
      .find(line => line.startsWith('data: '))
      ?.slice('data: '.length);
    return data ? (JSON.parse(data) as RpcEnvelope) : null;
  }
  return JSON.parse(text) as RpcEnvelope;
}

async function post(body: unknown, headers: Record<string, string> = {}, bindings: Env = env) {
  const request = new Request('https://blakebauman.com/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const response = await handleMcpRequest(request, bindings);
  return { response, body: await readEnvelope(response) };
}

function call(id: number, method: string, params?: Record<string, unknown>) {
  return { jsonrpc: '2.0', id, method, ...(params ? { params } : {}) };
}

/** A 2025-era request: no envelope, as a client that did the handshake sends it. */
function legacy(id: number, method: string, params?: Record<string, unknown>, bindings?: Env) {
  return post(call(id, method, params), {}, bindings);
}

/** A 2026-07-28 request: no handshake, the revision travels with every call. */
function modern(id: number, method: string, params: Record<string, unknown> = {}, bindings?: Env) {
  const name: Record<string, string> =
    typeof params.name === 'string' ? { 'Mcp-Name': params.name } : {};
  return post(
    call(id, method, {
      ...params,
      _meta: {
        'io.modelcontextprotocol/protocolVersion': MODERN,
        'io.modelcontextprotocol/clientCapabilities': {},
        'io.modelcontextprotocol/clientInfo': { name: 'test', version: '0.0.0' },
      },
    }),
    { 'MCP-Protocol-Version': MODERN, 'Mcp-Method': method, ...name },
    bindings
  );
}

const INITIALIZE = {
  capabilities: {},
  clientInfo: { name: 'test', version: '0.0.0' },
};

describe('2025-era handshake', () => {
  it('advertises tools and tells a client how to read the record', async () => {
    const { body } = await legacy(1, 'initialize', {
      ...INITIALIZE,
      protocolVersion: '2025-06-18',
    });
    // A client pinned to an older revision is answered in it, not renegotiated.
    expect(body?.result?.protocolVersion).toBe('2025-06-18');
    expect(body?.result?.serverInfo?.name).toBe('blakebauman.com');
    // An external agent gets no system prompt from us, so the instructions are
    // the only place the record's boundaries can be stated up front.
    expect(body?.result?.instructions).toContain('does not cover anything else');
  });

  /**
   * The SDK advertises `listChanged: true` unless told otherwise. The record
   * ships with the Worker, so a client that believed it would hold a stream
   * open for a notification that cannot come.
   */
  it('does not claim the tool list can change', async () => {
    const { body } = await legacy(1, 'initialize', {
      ...INITIALIZE,
      protocolVersion: '2025-11-25',
    });
    expect(body?.result?.capabilities?.tools?.listChanged).toBe(false);
  });

  it('counter-offers a revision it speaks when the client asks for one it does not', async () => {
    const { body } = await legacy(1, 'initialize', {
      ...INITIALIZE,
      protocolVersion: '2024-01-01',
    });
    expect(body?.result?.protocolVersion).toMatch(/^2025-/);
  });

  it('acknowledges a notification without a body', async () => {
    const { response, body } = await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(response.status).toBe(202);
    expect(body).toBeNull();
  });

  it('answers ping', async () => {
    const { body } = await legacy(2, 'ping');
    expect(body?.result).toEqual({});
  });
});

describe('2026-07-28, no handshake', () => {
  it('answers server/discover with the revision, the instructions and its identity', async () => {
    const { body } = await modern(1, 'server/discover');
    expect(body?.result?.supportedVersions).toContain(MODERN);
    expect(body?.result?.instructions).toContain('does not cover anything else');
    expect(body?.result?.capabilities?.tools?.listChanged).toBe(false);
    expect(body?.result?._meta?.['io.modelcontextprotocol/serverInfo']?.name).toBe(
      'blakebauman.com'
    );
  });

  /**
   * The list is the same for every caller and changes only with a deploy, so
   * it is cacheable and shared. The SDK's default is `ttlMs: 0, private`, which
   * has every client refetch it before every call.
   */
  it('marks the tool list cacheable and public', async () => {
    const { body } = await modern(2, 'tools/list');
    expect(body?.result?.tools?.length).toBe(listTools().length);
    expect(body?.result?.ttlMs).toBeGreaterThan(0);
    expect(body?.result?.cacheScope).toBe('public');
  });

  it('runs a tool and marks the result complete', async () => {
    const { body } = await modern(3, 'tools/call', { name: 'list_experience', arguments: {} });
    expect(body?.result?.resultType).toBe('complete');
    expect(body?.result?.isError).toBe(false);
    expect(body?.result?.content?.[0]?.text.length).toBeGreaterThan(100);
  });

  it('names the revisions it speaks when asked for one it does not', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { response, body } = await post(
      call(4, 'tools/list', {
        _meta: {
          'io.modelcontextprotocol/protocolVersion': '2099-01-01',
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      }),
      { 'MCP-Protocol-Version': '2099-01-01', 'Mcp-Method': 'tools/list' }
    );
    warn.mockRestore();
    expect(response.status).toBe(400);
    expect(body?.error?.code).toBe(-32022);
    expect(body?.error?.data?.supported).toContain(MODERN);
  });
});

describe('tools/list', () => {
  it('returns every tool with a JSON Schema the client can validate against', async () => {
    const { body } = await legacy(3, 'tools/list');
    const tools = body?.result?.tools ?? [];
    // Registered from the same registry the page and llms.txt read, so what
    // the server serves and what the site advertises cannot disagree.
    expect(tools.map(t => t.name)).toEqual(listTools().map(t => t.name));
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.annotations?.readOnlyHint).toBe(true);
    }
    expect(tools.find(t => t.name === 'search_record')?.inputSchema.required).toEqual(['query']);
  });
});

describe('tools/call', () => {
  it('returns text content', async () => {
    const { body } = await legacy(4, 'tools/call', { name: 'list_experience', arguments: {} });
    expect(body?.result?.isError).toBe(false);
    expect(body?.result?.content?.[0]?.type).toBe('text');
    expect(body?.result?.content?.[0]?.text.length).toBeGreaterThan(100);
  });

  /**
   * The distinction matters to a model. An unknown tool means it invented a
   * capability and should stop; a tool that ran and failed means it should try
   * different arguments. Collapsing both into a protocol error makes the second
   * case unrecoverable.
   */
  it('separates an invented tool from a tool that failed', async () => {
    const invented = await legacy(5, 'tools/call', { name: 'wire_money', arguments: {} });
    expect(invented.body?.error?.code).toBe(-32602);
    expect(invented.body?.result).toBeUndefined();

    const failed = await legacy(6, 'tools/call', {
      name: 'get_project',
      arguments: { name: 'nonexistent' },
    });
    expect(failed.body?.error).toBeUndefined();
    expect(failed.body?.result?.isError).toBe(true);
    expect(failed.body?.result?.content?.[0]?.text).toContain('Known projects:');
  });

  it('reports bad arguments as something the model can correct', async () => {
    const { body } = await legacy(7, 'tools/call', { name: 'get_project', arguments: {} });
    expect(body?.error).toBeUndefined();
    expect(body?.result?.isError).toBe(true);
    expect(body?.result?.content?.[0]?.text).toContain('name');
  });
});

describe('transport', () => {
  it('refuses a GET that asks for an event stream it does not serve', async () => {
    const request = new Request('https://blakebauman.com/mcp', {
      headers: { Accept: 'text/event-stream' },
    });
    const response = await handleMcpRequest(request, env);
    expect(response.status).toBe(405);
  });

  it('answers a browser GET with a page naming the endpoint and every tool', async () => {
    const request = new Request('https://blakebauman.com/mcp', {
      headers: { Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
    });
    const response = await handleMcpRequest(request, env);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('text/html');
    expect(response.headers.get('Vary')).toBe('Accept');
    const html = await response.text();
    expect(html).toContain('https://blakebauman.com/mcp');
    for (const tool of listTools()) {
      expect(html).toContain(`<code>${tool.name}</code>`);
    }
  });

  it('rejects malformed JSON', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { response, body } = await post('{oops');
    warn.mockRestore();
    expect(response.status).toBe(400);
    expect(body?.error?.code).toBe(-32700);
  });

  it('rejects a body that is not JSON-RPC', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { response, body } = await post({ hello: 'world' });
    warn.mockRestore();
    expect(response.status).toBe(400);
    expect(body?.error?.code).toBe(-32600);
  });

  /**
   * Unauthenticated, so the bound is the only thing between a caller and the
   * parser. The largest honest request is well under a kilobyte.
   */
  it('refuses an oversized body before parsing it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { response } = await post(call(1, 'ping', { padding: 'a'.repeat(70_000) }));
    warn.mockRestore();
    expect(response.status).toBe(413);
  });

  it('reports an unknown method', async () => {
    const { body } = await legacy(8, 'resources/list');
    expect(body?.error?.code).toBe(-32601);
  });

  /**
   * The SDK sets no CORS headers. A browser-based client needs them on every
   * response, the refusals included: without them a 405 reads as a network
   * failure and the client never sees why.
   */
  it('is reachable cross-origin on answers and refusals alike', async () => {
    const answered = await legacy(9, 'ping');
    expect(answered.response.headers.get('Access-Control-Allow-Origin')).toBe('*');

    const refused = await handleMcpRequest(
      new Request('https://blakebauman.com/mcp', { headers: { Accept: 'text/event-stream' } }),
      env
    );
    expect(refused.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });
});

describe('failure disclosure', () => {
  // Fails after the query returns, past the tool's own catch — the path that
  // reaches the handler's error branch rather than degrading.
  const malformed = {
    AI: { run: async () => ({ data: [[0.1, 0.2]] }) },
    VECTORIZE: {
      query: async () => ({
        get matches(): never {
          throw new Error('resume-index-768 is corrupt on account abc123');
        },
      }),
    },
  } as unknown as Env;

  /**
   * Same discipline as every other handler here: the caller gets a traceable id
   * and nothing that describes which binding is misconfigured. The SDK's own
   * behaviour is to return a thrown error's message as tool content, so this is
   * the test that fails if the catch in mcp.ts is ever removed.
   */
  it.each([
    ['2025-era', legacy],
    ['2026-07-28', modern],
  ])('does not leak the cause of an internal error (%s)', async (_era, send) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { body } = await send(
      10,
      'tools/call',
      { name: 'search_record', arguments: { query: 'anything' } },
      malformed
    );

    const answer = JSON.stringify(body);
    expect(answer).not.toContain('resume-index-768');
    expect(answer).not.toContain('abc123');
    expect(body?.result?.isError).toBe(true);
    expect(body?.result?.content?.[0]?.text).toMatch(/request id/);
    // The cause still reaches the log, under the id the caller was given.
    expect(String(logged.mock.calls[0]?.[0])).toMatch(/request id/);
    logged.mockRestore();
  });

  /**
   * A failed binding is not an internal error. It comes back as tool content so
   * the model can pick another tool and carry on, and it still names no binding.
   */
  it('degrades a failed binding into recoverable content', async () => {
    const broken = {
      AI: {
        run: async () => {
          throw new Error('VECTORIZE index resume-index-768 is not bound to account abc123');
        },
      },
      VECTORIZE: { query: async () => ({ matches: [], count: 0 }) },
    } as unknown as Env;

    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { body } = await legacy(
      11,
      'tools/call',
      { name: 'search_record', arguments: { query: 'anything' } },
      broken
    );
    logged.mockRestore();

    expect(body?.error).toBeUndefined();
    expect(body?.result?.isError).toBe(true);
    const text = body?.result?.content?.[0]?.text ?? '';
    expect(text).toContain('list_projects');
    expect(text).not.toContain('resume-index-768');
    expect(text).not.toContain('abc123');
  });
});
