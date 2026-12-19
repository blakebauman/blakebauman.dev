/**
 * Reads the `data:` payloads out of a server-sent event stream.
 *
 * Shared by everything here that consumes one: the browser reading /api/chat,
 * and the Worker reading Workers AI. Events split across network chunks are
 * reassembled, and `[DONE]` is swallowed.
 *
 * Leaving the loop early cancels the stream, so `break` is how a consumer hangs
 * up on a model that is still writing.
 */
export async function* readSseData(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;

  try {
    while (!finished) {
      const { done, value } = await reader.read();
      finished = done;
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = done ? '' : (lines.pop() ?? '');

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (data && data !== '[DONE]') yield data;
      }
    }
  } finally {
    // Not awaited: a consumer that has what it needs should not wait on the
    // other end acknowledging the hang-up.
    reader.cancel().catch(() => {});
  }
}
