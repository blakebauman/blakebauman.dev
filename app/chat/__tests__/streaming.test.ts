import { describe, expect, it, vi } from 'vitest';
import type { ContextSource } from '../context';
import { sseAnswerResponse, sseMessageResponse } from '../streaming';

/** An answer that needed no preparation, which is all these cases are about. */
const streamAnswer = (
  stream: ReadableStream,
  onComplete: (answer: string) => void,
  resolveSources: (answer: string) => ContextSource[] = () => []
) => sseAnswerResponse(async () => ({ stream, onComplete, resolveSources }));

async function readFrames(response: Response): Promise<string[]> {
  const text = await response.text();
  return text
    .split('\n\n')
    .filter(frame => frame.startsWith('data: '))
    .map(frame => frame.replace(/^data: /, '').trim())
    .filter(Boolean);
}

function upstream(chunks: string[]): ReadableStream {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

describe('sseMessageResponse', () => {
  it('escapes the payload as JSON', async () => {
    // The frame used to be built by interpolating into a JSON string literal,
    // which worked only because the single message ever passed in happened to
    // contain no quote, backslash, or newline.
    const message = 'He said "no" \\ then\nleft';
    const frames = await readFrames(sseMessageResponse(message));

    expect(JSON.parse(frames[0] as string)).toEqual({ content: message });
    expect(frames[1]).toBe('[DONE]');
  });
});

describe('a prepared answer', () => {
  it('translates upstream response frames into content frames', async () => {
    const stream = upstream([
      'data: {"response":"Hello"}\n\n',
      'data: {"response":" world"}\n\n',
      'data: [DONE]\n\n',
    ]);

    const onComplete = vi.fn();
    const frames = await readFrames(streamAnswer(stream, onComplete));

    expect(frames.filter(f => f !== '[DONE]').map(f => JSON.parse(f).content)).toEqual([
      'Hello',
      ' world',
    ]);
    expect(onComplete).toHaveBeenCalledWith('Hello world');
  });

  it('keeps a numeric token, including zero, and emits it as a string', async () => {
    // Workers AI types `response` as a string and does not always send one: a
    // token of pure digits arrives as a number. Captured from production as a
    // frame reading {"content": 2}. The old truthiness check then deleted the
    // number 0 outright, which on this record turns "40/40" into "4/4" and
    // "v1.14.0" into "v1.14." while still reading as fluent prose.
    const stream = upstream([
      'data: {"response":"fold passes "}\n\n',
      'data: {"response":4}\n\n',
      'data: {"response":0}\n\n',
      'data: {"response":"/40"}\n\n',
      'data: [DONE]\n\n',
    ]);

    const onComplete = vi.fn();
    const frames = await readFrames(streamAnswer(stream, onComplete));
    const contents = frames.filter(f => f !== '[DONE]').map(f => JSON.parse(f).content);

    expect(contents).toEqual(['fold passes ', '4', '0', '/40']);
    // Every one a string: the browser concatenates these, and a number that
    // survives to `+=` is a type the UI never agreed to render.
    expect(contents.every(c => typeof c === 'string')).toBe(true);
    expect(onComplete).toHaveBeenCalledWith('fold passes 40/40');
  });

  it('keeps the space in front of a numeric token', async () => {
    // Captured from the live model: each frame carries the token twice, and
    // only `choices[0].delta.content` is faithful. `response` coerces " 2022"
    // to the number 2022, losing the space, so production answers read
    // "since2022" and "from2019". Digits mid-word ("2, and") were never hit,
    // which is why only some years ran together.
    const frame = (content: string, response: unknown) =>
      `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content } }], response })}\n\n`;
    const stream = upstream([
      frame(' this role since', ' this role since'),
      frame(' 2022', 2022),
      frame(' to 202', ' to 202'),
      frame('2.', '2.'),
      'data: [DONE]\n\n',
    ]);

    const onComplete = vi.fn();
    const frames = await readFrames(streamAnswer(stream, onComplete));
    const contents = frames.filter(f => f !== '[DONE]').map(f => JSON.parse(f).content);

    expect(contents).toEqual([' this role since', ' 2022', ' to 202', '2.']);
    expect(onComplete).toHaveBeenCalledWith(' this role since 2022 to 2022.');
  });

  it('drops a structured token rather than streaming JSON at the reader', async () => {
    // A tool call or other structured delta reaching this point would
    // concatenate as "[object Object]" and go out as a frame whose `content`
    // is an object. The answer is text; anything that is not becomes nothing.
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const stream = upstream([
      'data: {"response":"Blake built "}\n\n',
      'data: {"response":{"name":"get_project","arguments":{"name":"fold"}}}\n\n',
      'data: {"response":"fold."}\n\n',
      'data: [DONE]\n\n',
    ]);

    const onComplete = vi.fn();
    const frames = await readFrames(streamAnswer(stream, onComplete));
    const contents = frames.filter(f => f !== '[DONE]').map(f => JSON.parse(f).content);

    expect(contents).toEqual(['Blake built ', 'fold.']);
    expect(JSON.stringify(contents)).not.toContain('get_project');
    expect(onComplete).toHaveBeenCalledWith('Blake built fold.');
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('reassembles frames split across network chunk boundaries', async () => {
    // Chunk boundaries do not respect SSE frame boundaries; dropping the
    // trailing partial line loses tokens silently.
    const stream = upstream(['data: {"resp', 'onse":"split"}\n\n', 'data: [DONE]\n\n']);

    const onComplete = vi.fn();
    await readFrames(streamAnswer(stream, onComplete));

    expect(onComplete).toHaveBeenCalledWith('split');
  });

  it('emits sources as a trailing frame, derived from the finished answer', async () => {
    // Sources used to lead the stream, computed from retrieval scores alone.
    // Attribution needs the answer to exist, so the frame now comes last.
    const stream = upstream(['data: {"response":"Felix is a harness."}\n\n']);
    const sources = [{ label: 'Projects', title: 'felix' }];
    const resolve = vi.fn().mockReturnValue(sources);

    const frames = await readFrames(streamAnswer(stream, vi.fn(), resolve));

    expect(resolve).toHaveBeenCalledWith('Felix is a harness.');
    expect(JSON.parse(frames[0] as string)).toEqual({ content: 'Felix is a harness.' });
    expect(JSON.parse(frames[frames.length - 2] as string)).toEqual({ type: 'sources', sources });
    expect(frames[frames.length - 1]).toBe('[DONE]');
  });

  it('omits the sources frame when attribution finds nothing', async () => {
    const frames = await readFrames(
      streamAnswer(upstream(['data: {"response":"a"}\n\n']), vi.fn(), () => [])
    );

    expect(frames.some(f => f.includes('"sources"'))).toBe(false);
  });

  it('still delivers the answer when attribution throws', async () => {
    // The answer has already streamed by the time sources are computed; a bug
    // in attribution must not cost the reader their response.
    const onComplete = vi.fn();
    const frames = await readFrames(
      streamAnswer(upstream(['data: {"response":"kept"}\n\n']), onComplete, () => {
        throw new Error('attribution blew up');
      })
    );

    expect(JSON.parse(frames[0] as string)).toEqual({ content: 'kept' });
    expect(frames[frames.length - 1]).toBe('[DONE]');
    expect(onComplete).toHaveBeenCalledWith('kept');
  });

  it('sends an error frame instead of aborting the body mid-stream', async () => {
    const failing = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data: {"response":"partial"}\n\n'));
        controller.error(new Error('upstream died'));
      },
    });

    // controller.error() left the client with a truncated stream and nothing to
    // explain it. The client needs a frame it can render.
    const frames = await readFrames(streamAnswer(failing, vi.fn()));
    const errorFrame = frames
      .map(f => JSON.parse(f === '[DONE]' ? '{}' : f))
      .find(f => f.type === 'error');

    expect(errorFrame).toBeTruthy();
    expect(frames[frames.length - 1]).toBe('[DONE]');
  });

  it('ignores malformed upstream frames rather than failing the response', async () => {
    const stream = upstream([
      'data: not json\n\n',
      'data: {"response":"ok"}\n\n',
      'data: [DONE]\n\n',
    ]);

    const onComplete = vi.fn();
    await readFrames(streamAnswer(stream, onComplete));

    expect(onComplete).toHaveBeenCalledWith('ok');
  });

  it('does not call onComplete when nothing was generated', async () => {
    const onComplete = vi.fn();
    await readFrames(streamAnswer(upstream(['data: [DONE]\n\n']), onComplete));

    expect(onComplete).not.toHaveBeenCalled();
  });
});

/**
 * The response used to be returned only once the tool loop had finished, so a
 * visitor waited 4 to 18 seconds without so much as a status line.
 */
describe('sseAnswerResponse', () => {
  it('sends steps while the answer is still being prepared', async () => {
    let finish = () => {};
    const gate = new Promise<void>(resolve => {
      finish = resolve;
    });
    const response = sseAnswerResponse(async ({ emitSteps }) => {
      emitSteps([{ tool: 'get_project', args: { name: 'felix' }, ok: true }]);
      await gate;
      return {
        stream: upstream(['data: {"response":"finished"}\n\n']),
        onComplete: vi.fn(),
        resolveSources: () => [],
      };
    });

    const reader = (response.body as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let seen = '';
    while (!seen.includes('"steps"')) seen += decoder.decode((await reader.read()).value);
    expect(seen).toContain('felix');

    finish();
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      seen += decoder.decode(next.value);
    }
    expect(seen).toContain('finished');
  });

  it('reports a failed preparation as an error frame that leaks nothing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const frames = await readFrames(
      sseAnswerResponse(async () => {
        throw new Error('binding AI is misconfigured');
      })
    );
    expect(JSON.parse(frames[0] as string).type).toBe('error');
    expect(frames.join()).not.toContain('misconfigured');
    expect(frames.at(-1)).toBe('[DONE]');
    error.mockRestore();
  });

  it('signals the work to stop when the visitor does', async () => {
    let signal: AbortSignal | undefined;
    const response = sseAnswerResponse(progress => {
      signal = progress.signal;
      return new Promise(() => {});
    });
    await response.body?.cancel();
    expect(signal?.aborted).toBe(true);
  });
});
