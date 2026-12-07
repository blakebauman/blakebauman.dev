import { resumeData } from '@/chat/data';

const ENDPOINT = `${resumeData.website.replace(/\/$/, '')}/mcp`;

/**
 * The footer's pointer to the MCP server: the Model Context Protocol mark and
 * the endpoint, linked to the endpoint itself.
 *
 * /mcp answers JSON-RPC over POST. A browser that follows the link gets the
 * page in app/agent/mcp-page.ts, which says what the address is and how to
 * connect a client to it.
 *
 * `full` is the Colophon's form: the whole URL, scheme included, in the mono
 * face, because there it is the value a reader copies into a client config.
 */
export function McpStamp({ full = false }: { full?: boolean }) {
  if (!resumeData.copy?.mcp) return null;
  return (
    <a
      className={full ? 'bb-mcp-stamp bb-endpoint' : 'bb-mcp-stamp'}
      href={ENDPOINT}
      aria-label={`MCP server: ${ENDPOINT}`}
    >
      {/* The Model Context Protocol mark. */}
      <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true">
        <path d="M15.688 2.343a2.588 2.588 0 00-3.61 0l-9.626 9.44a.863.863 0 01-1.203 0 .823.823 0 010-1.18l9.626-9.44a4.313 4.313 0 016.016 0 4.116 4.116 0 011.204 3.54 4.3 4.3 0 013.609 1.18l.05.05a4.115 4.115 0 010 5.9l-8.706 8.537a.274.274 0 000 .393l1.788 1.754a.823.823 0 010 1.18.863.863 0 01-1.203 0l-1.788-1.753a1.92 1.92 0 010-2.754l8.706-8.538a2.47 2.47 0 000-3.54l-.05-.049a2.588 2.588 0 00-3.607-.003l-7.172 7.034-.002.002-.098.097a.863.863 0 01-1.204 0 .823.823 0 010-1.18l7.273-7.133a2.47 2.47 0 00-.003-3.537z" />
        <path d="M14.485 4.703a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a4.115 4.115 0 000 5.9 4.314 4.314 0 006.016 0l7.12-6.982a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a2.588 2.588 0 01-3.61 0 2.47 2.47 0 010-3.54l7.12-6.982z" />
      </svg>
      {full ? ENDPOINT : ENDPOINT.replace(/^https?:\/\//, '')}
    </a>
  );
}
