import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../types';
import { requestAI } from '../request';

// Mock execution context
const mockCtx = {
  waitUntil: vi.fn(),
  passThroughOnException: vi.fn(),
  props: {},
  exports: {},
} as unknown as ExecutionContext;

// Mock environment - request.ts uses AI.run for both embeddings and LLM (not AI_EMBEDDINGS)
const mockEnv = {
  AI: {
    run: vi.fn(),
  },
  VECTORIZE: {
    query: vi.fn(),
  },
  CHAT_LOGS_DB: null, // Not testing logging in these tests
};

describe('requestAI', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Mock Vectorize query
    mockEnv.VECTORIZE.query.mockResolvedValue({
      matches: [
        {
          id: 'personal',
          score: 0.9,
          metadata: { type: 'personal', text: 'Test User - Software Engineer' },
        },
      ],
    });

    // AI.run is called twice: (1) embeddings with { text: [prompt] }, (2) LLM with { messages }
    mockEnv.AI.run.mockImplementation(
      (model: string, input: { text?: string[]; messages?: unknown[] }) => {
        if (input.text) {
          return Promise.resolve({ data: [[0.1, 0.2, 0.3]] });
        }
        return Promise.resolve({ response: 'Test response' });
      }
    );
  });

  it('should handle a basic query successfully', async () => {
    const request = new Request('http://test.com', {
      method: 'POST',
      body: JSON.stringify({ prompt: 'Tell me about your experience' }),
    });

    const response = await requestAI({
      request,
      context: { cloudflare: { env: mockEnv as unknown as Env, ctx: mockCtx } },
    });

    expect(response.status).toBe(200);
    const data = (await response.json()) as { choices: Array<{ message: { content: string } }> };
    expect(data.choices[0]?.message.content).toBe('Test response');
  });

  it('should handle empty embeddings by falling back to full resume', async () => {
    mockEnv.AI.run.mockImplementation(
      (_model: string, input: { text?: string[]; messages?: unknown[] }) => {
        if (input.text) {
          return Promise.resolve({ data: [] }); // No embeddings - triggers fallback to full resume
        }
        return Promise.resolve({ response: 'Test response' });
      }
    );

    const request = new Request('http://test.com', {
      method: 'POST',
      body: JSON.stringify({ prompt: 'Tell me about your experience' }),
    });

    const response = await requestAI({
      request,
      context: { cloudflare: { env: mockEnv as unknown as Env, ctx: mockCtx } },
    });

    // When embeddings.data[0] is falsy, code uses full resume and continues to LLM
    expect(response.status).toBe(200);
    const data = (await response.json()) as { choices: Array<{ message: { content: string } }> };
    expect(data.choices[0]?.message.content).toBe('Test response');
  });

  it('should handle Vectorize query failure with fallback to full resume', async () => {
    mockEnv.VECTORIZE.query.mockRejectedValue(new Error('Vectorize query failed'));

    const request = new Request('http://test.com', {
      method: 'POST',
      body: JSON.stringify({ prompt: 'Tell me about your experience' }),
    });

    const response = await requestAI({
      request,
      context: { cloudflare: { env: mockEnv as unknown as Env, ctx: mockCtx } },
    });

    // Vectorize failure is caught and falls back to full resume; LLM still responds
    expect(response.status).toBe(200);
    const data = (await response.json()) as { choices: Array<{ message: { content: string } }> };
    expect(data.choices[0]?.message.content).toBe('Test response');
  });

  it('should handle AI response generation failure', async () => {
    mockEnv.AI.run.mockRejectedValue(new Error('AI response generation failed'));

    const request = new Request('http://test.com', {
      method: 'POST',
      body: JSON.stringify({ prompt: 'Tell me about your experience' }),
    });

    const response = await requestAI({
      request,
      context: { cloudflare: { env: mockEnv as unknown as Env, ctx: mockCtx } },
    });

    expect(response.status).toBe(500);
    const data = (await response.json()) as { error: string };
    // The raw error text used to be returned verbatim, which leaked binding
    // and configuration detail. The caller now gets a fixed message plus a
    // request id that ties their report to the logged cause.
    expect(data.error).toBe('The assistant could not answer right now. Please try again.');
    expect(data).toHaveProperty('requestId');
  });
});

/**
 * The answering call must not be handed the loop's working transcript.
 *
 * That transcript replays each tool call as an assistant turn whose content is
 * JSON and each result as a fenced `tool` turn, and usually ends on one. The
 * answering call carries no `tools`, so the model cannot make a real call — but
 * it can still imitate the shape it is continuing. In production it did both:
 * once it answered a visitor with `{"name":"list_projects",…}`, and once with
 * the get_profile result copied out verbatim, fence and all, until max_tokens
 * cut it off. Reproduced against the live model at roughly one run in eight.
 */
describe('requestAI agent path', () => {
  it('answers from a transcript that contains no tool protocol', async () => {
    const answering: Array<Array<{ role: string; content: string }>> = [];
    let hop = 0;
    const run = vi.fn(async (_model: string, input: Record<string, unknown>) => {
      if (input.text) return { data: [[0.1, 0.2, 0.3]] };
      if (input.tools) {
        hop += 1;
        return hop === 1 ? { tool_calls: [{ name: 'get_profile', arguments: {} }] } : {};
      }
      answering.push(input.messages as Array<{ role: string; content: string }>);
      return { response: 'An answer.' };
    });
    const env = {
      AI: { run },
      VECTORIZE: { query: vi.fn().mockResolvedValue({ matches: [] }) },
      CHAT_LOGS_DB: null,
      CHAT_AGENT_ENABLED: 'true',
    } as unknown as Env;

    const prompt = 'tell me about his work in detail';
    const response = await requestAI({
      request: new Request('http://test.com', { method: 'POST', body: JSON.stringify({ prompt }) }),
      context: { cloudflare: { env, ctx: mockCtx } },
    });

    expect(response.status).toBe(200);
    expect(hop).toBeGreaterThan(0);
    expect(answering).toHaveLength(1);

    const messages = answering[0] ?? [];
    for (const message of messages) {
      expect(['system', 'user', 'assistant']).toContain(message.role);
      expect(message.content).not.toContain('<tool_result');
      if (message.role === 'assistant') expect(message.content.trimStart()).not.toMatch(/^\{/);
    }
    expect(messages.at(-1)).toEqual({ role: 'user', content: prompt });

    // What the tool returned still reaches the model, as fenced reference material.
    const system = messages[0]?.content ?? '';
    expect(system).toContain('<context>');
    expect(system).toContain('/mcp');
  });
});
