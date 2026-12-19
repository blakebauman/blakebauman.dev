import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const parsed = vi.hoisted(() => ({ contents: [] as string[] }));
vi.mock('../markdown-lite', () => ({
  MarkdownLite: ({ content }: { content: string }) => {
    parsed.contents.push(content);
    return <p>{content}</p>;
  },
}));

import Chatbot from '../chatbot';

/** A response whose frames arrive when the test says so. */
function controlledResponse() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  const encoder = new TextEncoder();
  const settle = () => new Promise(resolve => setTimeout(resolve, 40));
  return {
    response: {
      ok: true,
      headers: new Headers({ 'content-type': 'text/event-stream' }),
      body,
    },
    send: (...payloads: unknown[]) =>
      act(async () => {
        for (const payload of payloads) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        }
        await settle();
      }),
    end: () =>
      act(async () => {
        controller.close();
        await settle();
      }),
  };
}

async function ask() {
  const wire = controlledResponse();
  global.fetch = vi.fn().mockResolvedValue(wire.response);
  render(<Chatbot greeting="Hello there" />);
  const input = await screen.findByRole('textbox');
  fireEvent.change(input, { target: { value: 'tell me about felix' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  return wire;
}

describe('a streaming answer', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('shows the steps and a thinking state before the first token', async () => {
    const wire = await ask();
    await wire.send({
      type: 'steps',
      steps: [{ tool: 'get_project', args: { name: 'felix' }, ok: true }],
    });
    expect(screen.getByText('Looked up felix')).toBeInTheDocument();
    expect(screen.getByText('Thinking')).toBeInTheDocument();

    await wire.send({ content: 'Felix is' });
    expect(screen.queryByText('Thinking')).not.toBeInTheDocument();
    await wire.end();
    expect(screen.getByText('Felix is')).toBeInTheDocument();
  });

  it('paints a burst of tokens together and leaves other turns alone', async () => {
    const wire = await ask();
    await wire.send({ content: 'x' });
    parsed.contents = [];
    for (let i = 0; i < 3; i += 1) {
      await wire.send(...Array.from({ length: 50 }, () => ({ content: 'x' })));
    }
    expect(parsed.contents.length).toBeLessThan(15);
    expect(parsed.contents).not.toContain('Hello there');
    await wire.end();
    expect(screen.getByText('x'.repeat(151))).toBeInTheDocument();
  });

  it('writes session storage when the answer ends, not for every token', async () => {
    const wire = await ask();
    await wire.send({ content: 't' });
    const setItem = vi.spyOn(window.sessionStorage, 'setItem');
    for (let i = 0; i < 5; i += 1) await wire.send({ content: `${i}` });
    expect(setItem).not.toHaveBeenCalled();
    await wire.end();
    expect(sessionStorage.getItem('blakebauman_chat_history')).toContain('t01234');
    setItem.mockRestore();
  });

  it('follows the answer only until the reader scrolls away', async () => {
    const wire = await ask();
    const log = screen.getByRole('log');
    Object.defineProperty(log, 'scrollHeight', { configurable: true, value: 1000 });
    Object.defineProperty(log, 'clientHeight', { configurable: true, value: 200 });

    await wire.send({ content: 'one' });
    expect(log.scrollTop).toBe(1000);

    log.scrollTop = 100;
    fireEvent.scroll(log);
    await wire.send({ content: ' two' });
    expect(log.scrollTop).toBe(100);
    await wire.end();
  });
});
