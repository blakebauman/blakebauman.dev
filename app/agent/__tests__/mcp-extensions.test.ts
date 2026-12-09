import { describe, expect, it } from 'vitest';
import { loader as llmsTxt } from '../../routes/llms.txt';
import type { Env } from '../../types';
import { PROJECTS_VIEW_URI } from '../apps/projects';
import { handleMcpRequest } from '../mcp';
import { skillSummaries } from '../skills';
import { callTool, listTools } from '../tools';

const env = {} as Env;
const MODERN = '2026-07-28';

interface SkillEntry {
  uri: string;
  frontmatter: { name: string; description: string };
  resources: Array<{ uri: string; digest: string; size: number }> | 'dynamic';
}

/** Only the fields these tests assert on. */
interface Envelope {
  result?: {
    capabilities?: { resources?: object; extensions?: Record<string, object> };
    skills?: SkillEntry[];
    skill?: SkillEntry;
    contents?: Array<{
      uri: string;
      mimeType?: string;
      text?: string;
      _meta?: { ui?: { csp?: object } };
    }>;
    tools?: Array<{ name: string; _meta?: { ui?: { resourceUri?: string } } }>;
    content?: Array<{ type: string; text: string }>;
    structuredContent?: {
      projects: Array<{ name: string; slug: string; maturity: string | null }>;
    };
    isError?: boolean;
    ttlMs?: number;
    cacheScope?: string;
  };
  error?: { code: number; message: string };
}

async function readEnvelope(response: Response): Promise<Envelope | null> {
  const text = await response.text();
  if (!text) return null;
  if (response.headers.get('Content-Type')?.includes('text/event-stream')) {
    const data = text
      .split('\n')
      .find(line => line.startsWith('data: '))
      ?.slice('data: '.length);
    return data ? (JSON.parse(data) as Envelope) : null;
  }
  return JSON.parse(text) as Envelope;
}

/** A 2026-07-28 request: no handshake, the revision travels with every call. */
async function modern(id: number, method: string, params: Record<string, unknown> = {}) {
  const target = typeof params.name === 'string' ? params.name : params.uri;
  const request = new Request('https://blakebauman.com/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': MODERN,
      'Mcp-Method': method,
      ...(typeof target === 'string' ? { 'Mcp-Name': target } : {}),
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id,
      method,
      params: {
        ...params,
        _meta: {
          'io.modelcontextprotocol/protocolVersion': MODERN,
          'io.modelcontextprotocol/clientCapabilities': {},
          'io.modelcontextprotocol/clientInfo': { name: 'test', version: '0.0.0' },
        },
      },
    }),
  });
  return readEnvelope(await handleMcpRequest(request, env));
}

async function listSkills(): Promise<SkillEntry[]> {
  return (await modern(1, 'skills/list'))?.result?.skills ?? [];
}

async function readResource(uri: string) {
  return (await modern(2, 'resources/read', { uri }))?.result?.contents?.[0];
}

describe('extension negotiation', () => {
  it('declares skills, apps and the resources both are served through', async () => {
    const capabilities = (await modern(1, 'server/discover'))?.result?.capabilities;
    expect(capabilities?.resources).toBeDefined();
    expect(capabilities?.extensions).toHaveProperty(['io.modelcontextprotocol/skills']);
    expect(capabilities?.extensions).toHaveProperty(['io.modelcontextprotocol/ui']);
  });
});

describe('skills', () => {
  it('lists every skill with its frontmatter and a digest for every file', async () => {
    const body = await modern(1, 'skills/list');
    const skills = body?.result?.skills ?? [];
    expect(skills.map(s => s.frontmatter.name).sort()).toEqual(['meeting-brief', 'role-fit']);
    for (const skill of skills) {
      expect(skill.uri).toBe(`skill://${skill.frontmatter.name}/SKILL.md`);
      expect(skill.frontmatter.description.length).toBeGreaterThan(40);
      expect(Array.isArray(skill.resources)).toBe(true);
      for (const file of skill.resources as Exclude<SkillEntry['resources'], 'dynamic'>) {
        expect(file.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
      }
    }
    // Ships with the Worker, so cacheable and shared, like the tool list.
    expect(body?.result?.ttlMs).toBeGreaterThan(0);
    expect(body?.result?.cacheScope).toBe('public');
  });

  it('loads one skill by URI, and refuses one it does not serve', async () => {
    const found = await modern(1, 'skills/get', { uri: 'skill://role-fit/SKILL.md' });
    expect(found?.result?.skill?.frontmatter.name).toBe('role-fit');

    const missing = await modern(2, 'skills/get', { uri: 'skill://nope/SKILL.md' });
    expect(missing?.error?.code).toBe(-32602);
  });

  it('serves a supporting file as markdown', async () => {
    const file = await readResource('skill://role-fit/references/evidence-rules.md');
    expect(file?.mimeType).toBe('text/markdown');
    expect(file?.text).toContain('silence is not a no');
  });

  /** A link the host cannot resolve is a step the agent is told to take and cannot. */
  it('links only to files the skill actually ships', async () => {
    for (const skill of await listSkills()) {
      const root = skill.uri.replace(/SKILL\.md$/, '');
      const shipped = new Set(
        (skill.resources as Exclude<SkillEntry['resources'], 'dynamic'>).map(r => r.uri)
      );
      const text = (await readResource(skill.uri))?.text ?? '';
      for (const [, target] of text.matchAll(/\]\(([^)#]+)\)/g)) {
        if (/^[a-z]+:/.test(target ?? '')) continue;
        expect(shipped, `${skill.uri} links ${target}`).toContain(`${root}${target}`);
      }
    }
  });

  /** The same rule llms.txt keeps: never advertise a tool the server does not have. */
  it('names only tools the server has', async () => {
    const tools = new Set(listTools().map(t => t.name));
    for (const skill of await listSkills()) {
      for (const file of skill.resources as Exclude<SkillEntry['resources'], 'dynamic'>) {
        const text = (await readResource(file.uri))?.text ?? '';
        for (const [, name] of text.matchAll(/`([a-z]+_[a-z_]+)`/g)) {
          expect(tools, `${file.uri} names ${name}`).toContain(name);
        }
      }
    }
  });
});

describe('apps', () => {
  it('links the projects view from list_projects and from nothing else', async () => {
    const tools = (await modern(1, 'tools/list'))?.result?.tools ?? [];
    const linked = tools.filter(t => t._meta?.ui?.resourceUri);
    expect(linked.map(t => t.name)).toEqual(['list_projects']);
    expect(linked[0]?._meta?.ui?.resourceUri).toBe(PROJECTS_VIEW_URI);
  });

  it('serves the view as one self-contained MCP App document', async () => {
    const view = await readResource(PROJECTS_VIEW_URI);
    expect(view?.mimeType).toBe('text/html;profile=mcp-app');
    expect(view?.text).toMatch(/^<!doctype html>/i);
    expect(view?.text).toContain('<script type="module">');
    // The sandbox's CSP refuses anything external, so nothing may be fetched.
    expect(view?.text).not.toMatch(/<script[^>]+src=|<link[^>]+href=/i);
    expect(view?._meta?.ui?.csp).toEqual({});
  });

  /**
   * The text is what the model reads; the view renders structuredContent. If
   * they disagree, the person and the model are looking at different lists.
   */
  it('gives the view exactly the projects the text lists, in order', async () => {
    const body = await modern(1, 'tools/call', {
      name: 'list_projects',
      arguments: { maturity: 'production' },
    });
    const text = body?.result?.content?.[0]?.text ?? '';
    const projects = body?.result?.structuredContent?.projects ?? [];
    const slugsInText = [...text.matchAll(/^- .+? \[([^\]]+)\]/gm)].map(m => m[1]);

    expect(body?.result?.isError).toBe(false);
    expect(projects.length).toBeGreaterThan(0);
    expect(projects.map(p => p.slug)).toEqual(slugsInText);
    expect(projects.every(p => p.maturity === 'production')).toBe(true);
  });

  it('sends no structuredContent for a call that failed', async () => {
    const body = await modern(1, 'tools/call', {
      name: 'list_projects',
      arguments: { maturity: 'shipped' },
    });
    expect(body?.result?.isError).toBe(true);
    expect(body?.result?.structuredContent).toBeUndefined();
  });
});

describe('discovery', () => {
  /** The surfaces read frontmatter synchronously; the catalog is what is served. */
  it('advertises exactly the skills the catalog serves', async () => {
    const served = (await listSkills()).map(s => ({
      name: s.frontmatter.name,
      description: s.frontmatter.description,
      uri: s.uri,
    }));
    expect(skillSummaries()).toEqual(served);
  });

  it('names every skill and the app in llms.txt', async () => {
    const text = await llmsTxt().text();
    for (const skill of skillSummaries()) expect(text).toContain(skill.uri);
    expect(text).toContain('io.modelcontextprotocol/ui');
  });

  it('names every skill on the page a browser gets at /mcp', async () => {
    const page = await handleMcpRequest(
      new Request('https://blakebauman.com/mcp', { headers: { Accept: 'text/html' } }),
      env
    );
    const html = await page.text();
    for (const skill of skillSummaries()) expect(html).toContain(`<code>${skill.name}</code>`);
  });

  it('tells the on-site assistant the skills exist', async () => {
    const { text } = await callTool('get_profile', {});
    for (const skill of skillSummaries()) expect(text).toContain(skill.name);
  });
});
