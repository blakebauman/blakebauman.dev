/**
 * Chat size limits, kept free of any Zod import.
 *
 * The chat components read these on the client. Importing them through the
 * `@/schemas` barrel pulled all of Zod into the client chatbot chunk, roughly
 * 85 kB of JavaScript to read four numbers. `chat.ts` builds its schemas from
 * these same values, so the client and the server cannot disagree.
 */
export const MAX_PROMPT_LENGTH = 1000;
export const MIN_PROMPT_LENGTH = 2;
export const MAX_HISTORY_MESSAGES = 12;
// Replayed assistant turns are client-supplied and therefore untrusted. They
// are capped well below the prompt limit because their only legitimate job is
// giving the model enough of its own prior answer to resolve "it" and "that" —
// not carrying 1000 characters of attacker-chosen text into the context.
export const MAX_HISTORY_CONTENT_LENGTH = 600;

export const CHAT_LIMITS = {
  maxPromptLength: MAX_PROMPT_LENGTH,
  minPromptLength: MIN_PROMPT_LENGTH,
  maxHistoryMessages: MAX_HISTORY_MESSAGES,
  maxHistoryContentLength: MAX_HISTORY_CONTENT_LENGTH,
} as const;
