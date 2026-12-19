import type { AgentStep } from '../agent/loop';
import { readSseData } from '../lib/sse';
import type { ContextSource } from './context';

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  Connection: 'keep-alive',
} as const;

function frame(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

const DONE_FRAME = 'data: [DONE]\n\n';

/**
 * Wraps a fixed message (e.g. a guardrail redirect) as a single-chunk SSE
 * response.
 *
 * The payload goes through JSON.stringify. It was previously built by string
 * interpolation into a JSON literal, which happened to work only because the
 * one message ever passed in contained no quote, backslash, or newline.
 */
export function sseMessageResponse(message: string): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(frame({ content: message })));
      controller.enqueue(encoder.encode(DONE_FRAME));
      controller.close();
    },
  });
  return new Response(stream, { headers: SSE_HEADERS });
}

// Workers AI streams in SSE format: data: {"response":"text"}
//
// `response` is documented as a string and usually is one. It is not
// always: a token made entirely of digits arrives as a NUMBER. That was
// captured live from production — a frame reading {"content": 2} reached
// the browser, which is this transform handing the value straight
// through. `as { response?: string }` asserted a type nobody checked, so
// the compiler was satisfied and the runtime was not.
//
// Two consequences, and the quiet one is the dangerous one:
//
//   - `if (parsed.response)` is false for the number 0, so a bare "0"
//     token was dropped from the answer outright. On a record whose
//     load-bearing claims are "40/40", "v1.14.0" and "~22 MB", deleting
//     a zero does not read as a bug — it reads as fluent prose that is
//     quietly wrong, which is the one failure this whole codebase is
//     built to prevent.
//   - A non-primitive `response` — a structured delta, a tool call —
//     concatenates as "[object Object]" and goes out as a frame whose
//     `content` is an object, turning the reader's answer into
//     structure.
//
// So: the type is checked rather than asserted, digits are stringified,
// anything else is dropped and logged, and `content` is a string by
// construction. Deliberately not Zod, which this file would otherwise
// reach for — this runs once per token and the shape is a single field.
function tokenText(data: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    // Malformed event - skip
    return '';
  }
  if (typeof parsed !== 'object' || parsed === null) return '';

  // Each frame carries the token twice, and only one copy is faithful.
  // `response` is what coerces digits to a number, and it does so after
  // trimming: " 2022" arrives as 2022, so answers read "since2022".
  // `choices[0].delta.content` keeps the token as the model wrote it.
  // `response` stays as the fallback for frames that carry nothing else.
  const delta = (parsed as { choices?: Array<{ delta?: { content?: unknown } }> }).choices?.[0]
    ?.delta?.content;
  const token = typeof delta === 'string' ? delta : (parsed as { response?: unknown }).response;
  if (token === undefined || token === null) return '';

  let text: string;
  if (typeof token === 'string') {
    text = token;
  } else if (typeof token === 'number' && Number.isFinite(token)) {
    text = String(token);
  } else {
    console.error('[chat-stream] dropped an unexpected token type', {
      type: typeof token,
    });
    return '';
  }
  return text;
}

/** An answer ready to stream, and what to do with it once it has. */
export interface PreparedAnswer {
  /** The Workers AI stream: `data: {"response":"text"}`. */
  stream: ReadableStream;
  onComplete: (answer: string) => void;
  resolveSources: (answer: string) => ContextSource[];
}

export interface AnswerProgress {
  /** Sends every step so far. Each frame replaces the last. */
  emitSteps: (steps: AgentStep[]) => void;
  /** Aborted when the visitor stops the answer or leaves. */
  signal: AbortSignal;
}

/**
 * Streams an answer in this app's SSE format (`data: {"content":"text"}`),
 * starting before the answer exists.
 *
 * The response is returned at once and `prepare` runs inside it. Finding the
 * answer takes several model calls, and returning the response only after them
 * left the visitor with nothing for the longest part of the wait; now each step
 * is on screen as it happens. The cost is that a failure can no longer be a
 * 500, since the headers have gone, so it arrives as an error frame.
 *
 * Sources are a *trailing* frame, derived from the finished answer. They were
 * previously sent up front, computed from retrieval scores alone, which named
 * the highest-scoring chunks rather than the ones the answer was built from.
 */
export function sseAnswerResponse(
  prepare: (progress: AnswerProgress) => Promise<PreparedAnswer>
): Response {
  const encoder = new TextEncoder();
  const abort = new AbortController();
  const { signal } = abort;

  const run = async (controller: ReadableStreamDefaultController<Uint8Array>) => {
    const send = (text: string) => {
      if (!signal.aborted) controller.enqueue(encoder.encode(text));
    };

    // An SSE comment, ignored by every reader: it gets the headers out now.
    send(': open\n\n');

    try {
      const { stream, onComplete, resolveSources } = await prepare({
        emitSteps: steps => send(frame({ type: 'steps', steps })),
        signal,
      });

      let answer = '';
      for await (const data of readSseData(stream)) {
        if (signal.aborted) return;
        const text = tokenText(data);
        // Against '' rather than truthiness, which is the whole point: "0" is
        // a token worth keeping.
        if (text === '') continue;
        answer += text;
        send(frame({ content: text }));
      }

      if (answer) {
        // Attribution failing must not cost the reader their answer, which has
        // already streamed in full by this point.
        try {
          const sources = resolveSources(answer);
          if (sources.length) send(frame({ type: 'sources', sources }));
        } catch (error) {
          console.error('[chat-stream] source attribution failed', error);
        }
        onComplete(answer);
      }
    } catch (error) {
      if (signal.aborted) return;
      // An error frame and a clean close rather than controller.error(), which
      // leaves the client a truncated stream and nothing to explain it. This is
      // the only place that sees the failure: the response has already gone.
      const requestId = crypto.randomUUID();
      console.error(`[chat-stream] requestId=${requestId}`, error);
      send(frame({ type: 'error', error: 'The response was interrupted.', requestId }));
    }

    send(DONE_FRAME);
    if (!signal.aborted) controller.close();
  };

  const body = new ReadableStream<Uint8Array>({
    // Not returned: a pending start() would hold back cancel().
    start(controller) {
      void run(controller);
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(body, { headers: SSE_HEADERS });
}
