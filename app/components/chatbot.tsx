import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { v7 as uuidv7 } from 'uuid';
import { readSseData } from '@/lib/sse';
import { CHAT_LIMITS } from '@/schemas/limits';

export interface ContextSource {
  label: string;
  title: string;
}

/** One tool call the assistant made on its way to an answer. */
export interface AgentStep {
  tool: string;
  args: Record<string, unknown>;
  ok: boolean;
}

interface Message {
  role: 'assistant' | 'user';
  content: string;
  id: string;
  timestamp: number;
  /** Which sections of the record grounded this answer. */
  sources?: ContextSource[];
  /** What the assistant did to find it, when the agent loop answered. */
  steps?: AgentStep[];
  /** A question the index did not answer. It stays in the transcript, marked,
   *  so the visitor can see what Retry will resend; it is never persisted and
   *  never replayed to the model as history. */
  failed?: boolean;
}

/** A failure whose message is written for the visitor. Anything else thrown in
 *  the request path is plumbing ("No content received from stream") and is
 *  replaced by the generic sentence rather than shown. */
class VisibleChatError extends Error {}

const GENERIC_FAILURE = "The index didn't answer.";

interface ChatResponse {
  choices?: Array<{
    message: {
      content: string;
    };
  }>;
  sources?: ContextSource[];
  steps?: AgentStep[];
  error?: string;
}

// The stream carries four frame shapes: a steps frame after each tool call the
// agent loop makes, the content frames, a trailing sources frame, and an error
// frame if generation breaks mid-response.
interface StreamChunk {
  type?: 'steps' | 'sources' | 'error';
  /** Typed `unknown`, not `string`: this is parsed off the wire, and the
   *  previous `as StreamChunk` cast is exactly how a number reached `+=`. */
  content?: unknown;
  sources?: ContextSource[];
  steps?: AgentStep[];
  error?: string;
}

// Session storage keys
const CHAT_HISTORY_KEY = 'blakebauman_chat_history';
const SESSION_ID_KEY = 'blakebauman_chat_session_id';

// Get or create a persistent session ID for logging (UUID7 = time-ordered, sortable)
function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let id = sessionStorage.getItem(SESSION_ID_KEY);
    if (!id) {
      id = uuidv7();
      sessionStorage.setItem(SESSION_ID_KEY, id);
    }
    return id;
  } catch {
    // Fallback if sessionStorage fails
    return uuidv7();
  }
}

// Stable timestamp for initial message to avoid hydration mismatch
const INITIAL_MESSAGE_TIMESTAMP = 0;

const DEFAULT_GREETING = "I read Blake's record. Ask me what he's worked on, where, and with what.";

// Create initial welcome message with stable timestamp.
// The greeting comes from serialized loader data, so SSR and hydration match.
function createInitialMessage(greeting: string = DEFAULT_GREETING): Message {
  return {
    role: 'assistant',
    content: greeting,
    id: '1',
    timestamp: INITIAL_MESSAGE_TIMESTAMP,
  };
}

// Load messages from sessionStorage
function loadMessages(greeting: string = DEFAULT_GREETING): Message[] {
  if (typeof window === 'undefined') return [createInitialMessage(greeting)];
  try {
    const stored = sessionStorage.getItem(CHAT_HISTORY_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Migrate old messages without timestamps. The seeded greeting keeps
        // its 0: it was never sent, so it has no time, and giving it one made
        // a static greeting look freshly sent on every reload.
        return parsed.map((msg: Message, index: number) => ({
          ...msg,
          timestamp:
            msg.id === '1' ? 0 : msg.timestamp || Date.now() - (parsed.length - index) * 1000,
        }));
      }
    }
  } catch {
    // Ignore parse errors
  }
  return [createInitialMessage(greeting)];
}

// Save messages to sessionStorage
function saveMessages(messages: Message[]): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(
      CHAT_HISTORY_KEY,
      JSON.stringify(messages.filter(msg => msg.content && !msg.failed))
    );
  } catch {
    // Ignore storage errors (e.g., quota exceeded)
  }
}

// How near the bottom still counts as reading the latest, in pixels.
const FOLLOW_THRESHOLD = 48;

// Lazy load the chatbot UI
const ChatbotUI = lazy(() => import('@/components/chatbot-ui'));

interface ChatbotProps {
  greeting?: string;
  suggestedPrompts?: string[];
}

export default function Chatbot({ greeting, suggestedPrompts }: ChatbotProps = {}) {
  // Initialize with stable state for SSR, then hydrate from sessionStorage
  const [messages, setMessages] = useState<Message[]>(() => [createInitialMessage(greeting)]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The prompt that failed, kept so the error state can offer a retry instead of
  // making the visitor retype it. Cleared on success.
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesContentRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // The request in flight, so Stop can end it.
  const abortRef = useRef<AbortController | null>(null);

  // Whether the transcript follows the answer. Scrolling up to reread lets go
  // of it; returning to the bottom, or asking again, takes hold.
  const followRef = useRef(true);

  const scrollToBottom = useCallback(() => {
    const container = messagesContainerRef.current;
    if (container && followRef.current) container.scrollTop = container.scrollHeight;
  }, []);

  // Hydrate from sessionStorage after mount (avoids SSR mismatch)
  // biome-ignore lint/correctness/useExhaustiveDependencies: run once on mount; greeting is stable from loader data
  useEffect(() => {
    const stored = loadMessages(greeting);
    if (stored.length > 1 || stored[0]?.timestamp !== 0) {
      setMessages(stored);
    }
  }, []);

  // A question handed over in the URL (a case study's "Ask about felix"),
  // placed in the input rather than sent: arriving should not spend an
  // inference on the visitor's behalf. The parameter is then dropped so a
  // reload or a shared link does not keep refilling it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const asked = params.get('ask');
    if (!asked) return;
    setInput(asked.slice(0, CHAT_LIMITS.maxPromptLength));
    params.delete('ask');
    const query = params.toString();
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
    );
  }, []);

  // Re-attached on expand: the transcript moves between the page and the dialog,
  // so the node observed on one side is gone on the other.
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional trigger on isExpanded change
  useEffect(() => {
    const content = messagesContentRef.current;
    const container = messagesContainerRef.current;
    if (!content || !container) return;

    const observer = new MutationObserver(scrollToBottom);
    observer.observe(content, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    const trackFollow = () => {
      const below = container.scrollHeight - container.scrollTop - container.clientHeight;
      followRef.current = below <= FOLLOW_THRESHOLD;
    };
    container.addEventListener('scroll', trackFollow, { passive: true });

    return () => {
      observer.disconnect();
      container.removeEventListener('scroll', trackFollow);
    };
  }, [scrollToBottom, isExpanded]);

  // Scroll to bottom when expanded state changes (after transition)
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional trigger on isExpanded change
  useEffect(() => {
    const timeout = setTimeout(scrollToBottom, 250);
    return () => clearTimeout(timeout);
  }, [isExpanded, scrollToBottom]);

  // Scroll the messages container to its bottom on mount. Intentionally no input
  // focus here: focusing on load makes the browser scroll the page to the chat.
  useEffect(() => {
    // Delay scroll to ensure DOM is ready
    const timeout = setTimeout(scrollToBottom, 100);
    return () => clearTimeout(timeout);
  }, [scrollToBottom]);

  // Refocus the input after a send completes — but not on initial mount, where
  // isLoading also starts false and focusing would scroll the page to the chat.
  const wasLoadingRef = useRef(false);
  useEffect(() => {
    if (wasLoadingRef.current && !isLoading) {
      inputRef.current?.focus();
    }
    wasLoadingRef.current = isLoading;
  }, [isLoading]);

  // Persist when a turn starts or ends, not on every token of one: this
  // serializes the whole transcript, synchronously, on the main thread.
  // biome-ignore lint/correctness/useExhaustiveDependencies: messages is read when a turn starts or ends, not tracked
  useEffect(() => {
    saveMessages(messages);
  }, [messages.length, isLoading]);

  const sendMessage = async (promptOverride?: string) => {
    const messageText = promptOverride ?? input;
    if (!messageText.trim() || isLoading) return;

    const now = Date.now();
    const newMessage: Message = {
      role: 'user',
      content: messageText,
      id: uuidv7(),
      timestamp: now,
    };
    // A retry replaces the failed turn rather than stacking a second copy of it.
    setMessages(prev => [...prev.filter(msg => !msg.failed), newMessage]);
    setInput('');
    followRef.current = true;
    setIsLoading(true);
    setError(null);
    setFailedPrompt(null);

    // Create a placeholder message for streaming
    const assistantTimestamp = Date.now() + 1;
    const assistantMessageId = uuidv7();
    const placeholderMessage: Message = {
      role: 'assistant',
      content: '',
      id: assistantMessageId,
      timestamp: assistantTimestamp,
    };

    const controller = new AbortController();
    abortRef.current = controller;
    // The answer as received so far; kept if the visitor stops it.
    let partialContent = '';

    try {
      // Build conversation context from recent messages (last 6 exchanges max)
      const recentMessages = [...messages.filter(msg => !msg.failed), newMessage]
        .slice(-12) // Last 12 messages (6 exchanges)
        .map(m => ({ role: m.role, content: m.content }));

      const res = await fetch('/api/chat?stream=true', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: messageText,
          conversationHistory: recentMessages,
          sessionId: getOrCreateSessionId() || undefined,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        if (res.status === 429) {
          throw new VisibleChatError('Rate limit reached. Wait a minute, then retry.');
        }
        throw new VisibleChatError(GENERIC_FAILURE);
      }

      // Check if response is streaming
      const contentType = res.headers.get('content-type');
      if (contentType?.includes('text/event-stream') && res.body) {
        // Add placeholder message for streaming
        setMessages(prev => [...prev, placeholderMessage]);

        const patchAnswer = (fields: Partial<Message>) =>
          setMessages(prev =>
            prev.map(msg => (msg.id === assistantMessageId ? { ...msg, ...fields } : msg))
          );

        // Tokens arrive faster than the screen refreshes and in bursts, so they
        // are painted once per frame rather than once each.
        let frame = 0;
        const paint = () => {
          frame = 0;
          patchAnswer({ content: partialContent });
        };

        let streamError: string | null = null;

        try {
          for await (const data of readSseData(res.body)) {
            let parsed: StreamChunk;
            try {
              parsed = JSON.parse(data) as StreamChunk;
            } catch {
              // Ignore malformed events
              continue;
            }

            if (parsed.type === 'steps' && parsed.steps) {
              // Sent after each tool call, so what the assistant is doing is on
              // screen while it does it. Each frame carries every step so far.
              patchAnswer({ steps: parsed.steps });
            } else if (parsed.type === 'sources' && parsed.sources) {
              // Sources trail: attribution is computed from the finished
              // answer, so the citation cannot exist until the last token has.
              patchAnswer({ sources: parsed.sources });
            } else if (parsed.type === 'error') {
              streamError = parsed.error ?? 'The response was interrupted.';
            } else if (typeof parsed.content === 'string' && parsed.content !== '') {
              // The server guarantees a string, and this checks anyway: an open
              // page outlives the worker version that served it, so the frames
              // arriving here are not necessarily the ones the current code
              // sends. `+=` on an object renders "[object Object]" into the
              // answer, and the comparison is against '' rather than truthiness
              // so that a "0" token is kept.
              partialContent += parsed.content;
              frame ||= requestAnimationFrame(paint);
            }
          }
        } finally {
          // Frames do not fire in a background tab, and a stopped answer keeps
          // what it had, so the last of the text is painted here either way.
          if (frame) {
            cancelAnimationFrame(frame);
            paint();
          }
        }

        // A stream that broke after emitting text keeps what it produced; the
        // error only replaces the answer when there is no answer to keep.
        if (streamError && !partialContent) {
          throw new Error(streamError);
        }
        if (!partialContent) {
          throw new Error('No content received from stream');
        }
      } else {
        // Fallback to non-streaming response
        const data = (await res.json()) as ChatResponse;

        if (data.error) {
          throw new Error(data.error);
        }

        if (data.choices?.[0]?.message?.content) {
          const assistantMessage: Message = {
            role: 'assistant',
            content: data.choices[0].message.content,
            id: assistantMessageId,
            timestamp: assistantTimestamp,
            sources: data.sources,
            steps: data.steps,
          };
          setMessages(prev => [...prev, assistantMessage]);
        } else {
          throw new Error('Invalid response format from server');
        }
      }
    } catch (err) {
      // Stopped by the visitor. What had arrived stays as the answer; a stop
      // before the first token takes the question back into the input, as
      // Edit question does, rather than leaving it marked as a failure.
      if (controller.signal.aborted) {
        if (partialContent) {
          return;
        }
        setMessages(prev =>
          prev.filter(msg => msg.id !== assistantMessageId && msg.id !== newMessage.id)
        );
        setInput(messageText);
        return;
      }
      // One sentence, written for the visitor. It used to prefix "The index
      // couldn't answer." onto a message that said the same thing again.
      let errorMessage: string;
      if (err instanceof VisibleChatError) {
        errorMessage = err.message;
      } else if (err instanceof TypeError) {
        // Fetch network failure (offline, DNS, CORS, etc.)
        errorMessage = 'No network connection.';
      } else {
        errorMessage = GENERIC_FAILURE;
      }
      setError(errorMessage);
      setFailedPrompt(messageText);
      // Drop the placeholder but keep the question, marked, so it does not
      // vanish from both the transcript and the input at once.
      setMessages(prev =>
        prev
          .filter(msg => msg.id !== assistantMessageId)
          .map(msg => (msg.id === newMessage.id ? { ...msg, failed: true } : msg))
      );
      console.error('Chat error:', err);
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  // Back to the greeting, and out of session storage with it.
  const handleClearConversation = useCallback(() => {
    abortRef.current?.abort();
    setMessages([createInitialMessage(greeting)]);
    setError(null);
    setFailedPrompt(null);
    setInput('');
    inputRef.current?.focus();
  }, [greeting]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleClearInput = useCallback(() => {
    setInput('');
    inputRef.current?.focus();
  }, []);

  const handleSuggestedPrompt = (prompt: string) => {
    sendMessage(prompt);
  };

  const handleRetry = () => {
    if (failedPrompt) sendMessage(failedPrompt);
  };

  // Hands the failed question back to the input to be reworded or sent later,
  // and takes it out of the transcript, where it would otherwise sit as an
  // unanswered turn.
  const handleEditFailed = useCallback(() => {
    if (failedPrompt) setInput(failedPrompt);
    setMessages(prev => prev.filter(msg => !msg.failed));
    setError(null);
    setFailedPrompt(null);
    inputRef.current?.focus();
  }, [failedPrompt]);

  const handleToggleExpand = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  return (
    <Suspense
      fallback={
        <div
          className="w-full h-64 bg-transparent animate-pulse"
          aria-label="Loading chat interface"
        />
      }
    >
      <ChatbotUI
        messages={messages}
        suggestedPrompts={suggestedPrompts}
        input={input}
        isLoading={isLoading}
        error={error}
        canRetry={Boolean(failedPrompt)}
        failedPrompt={failedPrompt}
        isExpanded={isExpanded}
        messagesEndRef={messagesEndRef}
        messagesContainerRef={messagesContainerRef}
        messagesContentRef={messagesContentRef}
        inputRef={inputRef}
        onInputChange={e => setInput(e.target.value)}
        onKeyPress={handleKeyPress}
        onSendMessage={sendMessage}
        onClearInput={handleClearInput}
        onSuggestedPrompt={handleSuggestedPrompt}
        onRetry={handleRetry}
        onEditFailed={handleEditFailed}
        onStop={handleStop}
        onClearConversation={handleClearConversation}
        onToggleExpand={handleToggleExpand}
      />
    </Suspense>
  );
}
