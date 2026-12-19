# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal portfolio website (blakebauman.com) built with React Router v8 and deployed to Cloudflare Workers. Features an AI-powered chatbot that answers questions about the resume using Cloudflare AI and Vectorize for semantic search.

## Commands

```bash
pnpm install          # Install dependencies
pnpm run dev          # Start dev server with HMR (http://localhost:5173), local bindings
REMOTE_BINDINGS=true pnpm run dev   # Same, but with live AI/Vectorize bindings
pnpm run build        # Production build
pnpm run deploy       # Build and deploy to Cloudflare Workers
pnpm run typecheck    # Generate types and run TypeScript checks
```

`pnpm run dev` defaults to local bindings. AI and Vectorize have no local
implementation, so `/api/chat` returns "Binding AI needs to be run remotely" and
the rest of the site works normally. `REMOTE_BINDINGS=true` restores live
bindings. Under the old dev proxy Cloudflare rejected the preview session with
error 1031 ("Invalid Workers Preview configuration") on the account's workers.dev
preview subdomain; that has not been retested since the move to the Vite plugin.

`pnpm run dev` runs `workers/app.ts` inside the Workers runtime, through
`@cloudflare/vite-plugin`, so `/mcp`, the admin routes, rate limiting, markdown
for agents and the HTML headers all work in dev. To exercise the production
bundle instead, `pnpm run build && pnpm exec wrangler dev --local`. Pass
`--port` explicitly: other Workers projects on this machine hold 8787.

The plugin is pinned to 1.x on purpose. 2.x does not read `wrangler.jsonc`; it
needs `cloudflare.config.ts` and the `cf` CLI. The build writes its own deploy
config under `build/server/`, which `wrangler dev` and `wrangler deploy` pick
up, so **build before either command**: without one they use the source config.

To exercise anything that needs AI or Vectorize locally, add `"remote": true` to
those two bindings and run `wrangler dev` **without** `--local` (`--local`
refuses remote bindings outright). That works — the 1031 preview-session failure
was seen with the old Vite dev proxy's `getPlatformProxy` session, not with
per-binding remote mode. Two caveats: every request then bills real Workers AI
usage and queries the live index, and `/api/chat` still takes the dev path
regardless, because wrangler sets `NODE_ENV=development` and `request.ts` gates
both the vector and agent paths on it. Testing the chat loop end to end means
also stubbing `isDev` to false for the run. Do not commit either change.

### Testing
```bash
pnpm test             # Run tests with Vitest
pnpm test -- --watch  # Watch mode
pnpm test:coverage    # Run with coverage report
pnpm test -- app/chat # Run tests matching path
```

### Linting/Formatting (Biome)
```bash
pnpm run check        # Run Biome lint + format check
pnpm run check:fix    # Fix lint and format issues
pnpm run lint         # Run Biome linter only
pnpm run lint:fix     # Fix lint issues
pnpm run format       # Format all files
pnpm run format:check # Check formatting only
```

### Vectorize Commands
```bash
VECTORIZE_ADMIN_KEY=... pnpm run vectorize:populate  # Rebuild the index from resume.json + ai-context.json
VECTORIZE_ADMIN_KEY=... pnpm run vectorize:eval      # Golden-set retrieval eval: recall@k, MRR, score distribution
```

There is one populate path: `POST /api/populate-vectorize` on the main worker,
and as of 2026-09-20 that is now literally true. A separate `vectorize-worker`
owned a second, divergent copy of it; it was deleted from this repo earlier, and
the deployed script and its `vectorize.blakebauman.dev` custom domain were
deleted from the account on 2026-09-20. The deployed bundle is backed up at
`../vectorize-worker-deployed-backup-2026-09-20.js`, outside this repo.

Why it mattered is worth keeping, because it is the argument against ever
standing up a second populate path. The note here used to say that worker
omitted `ai-context.json`. Read from the deployed bundle (last pushed
2026-08-08), that was wrong, and the truth was worse. It *did* index the layer —
but under the schema and chunker of an older generation:

- **No title in the embedded text.** Its chunk is `text: item.text`; the current
  `buildChunks` embeds `` `${title}\n${body}` ``. The title is the first embedded
  line and the strongest retrieval lever there is, and this drops it from every
  chunk.
- **No `sourceId` in the metadata**, which is what makes search → `get_project`
  a working two-hop path for the agent surface.
- **No `topics` or `kind`**; its `AIContextItemSchema` is `{id, text}`.
- **Raw `item.id` rather than `slugify(item.id, 40)`**, so long ids write new
  vectors beside the current ones instead of over them.
- **No D1 binding at all**, so it writes nothing to the vector manifest. The
  next proper populate cannot reconcile what it wrote — those vectors are
  orphans, permanently.
- **A bundled snapshot of the content**, frozen at its last deploy.

So the failure was never a missing layer. It was the live index silently
replaced with a stale one, embedded under the old scheme, unreconcilable
afterwards — and reachable by anyone holding the admin key. A populate path that
does not share `buildChunks` is a way to corrupt the index quietly, however
correct it looks on its own.

Populate is reconciling, not just additive. Vectorize has no API to list the ids
it holds, so `migrations/003_vector_manifest.sql` records what the last populate
wrote; the next one diffs against it and deletes what the current content no
longer produces. Without that, renaming a project leaves its old vector in the
index permanently — retrievable, stale, and invisible to every later populate.

## Architecture

### Stack
- **Framework**: React Router v8 with SSR
- **Styling**: Tailwind CSS v4, plus a hand-written design system in `app/app.css`
- **Type**: Inter Tight Variable for display, UI *and* body (`--font-body`
  aliases `--font-display`), JetBrains Mono Variable for code and for the
  metadata voice. Self-hosted via `@fontsource-variable/*`, including real
  Inter Tight Italic for the one italic voice (see DESIGN.md). No serif is
  loaded anywhere.
- **Deployment**: Cloudflare Workers
- **AI Services**: Workers AI (embeddings + LLM), Vectorize (vector search)
- **Validation**: Zod v4 for runtime schema validation

### Entry Points
- `workers/app.ts` - Worker entry: rate limiting, CORS, API routes, React Router handoff
- `app/root.tsx` - React app root with Layout component
- `app/routes.ts` - Route configuration

### Key Directories
- `app/chat/` - AI chat logic (`request.ts` handles AI request flow)
- `app/schemas/` - Zod schemas for validation (chat, resume, ai-context, admin, errors)
- `app/components/` - Resume display components and chatbot UI
- `app/content/` - Long-form case-study content, including the hand-authored
  inline SVG diagrams. See "Case studies" below.
- `app/lib/` - Shared utilities (vectorize population, text normalization, HTTP/auth helpers)
- `workers/` - Cloudflare Worker entry point
- `scripts/` - Operational scripts (retrieval eval)

### Design system

`docs/DESIGN.md` is the contract; `app/app.css` implements it. Read DESIGN.md
before changing anything visual, and treat its Named Rules as binding rather than
advisory. The three that are load-bearing and easy to break by accident:

- **Text is the sheet or the artifact, nothing else.** `--sheet` #F8F9FA is the
  ground and `--artifact` #212529 the ink; the palette is monotone, one grey
  ramp. The three state greys, `--live`,
  `--preview` and `--rollback`, fill and mean their state: production work and
  the current role are live, prototypes are preview, a failure is rollback.
  They do not set type, with one exception (code keywords on a code block).
- **A band re-declares two tokens, and the derived ones follow.** A section on
  a flat colour (`.bb-on-artifact`, `.bb-on-live`) sets `--ground` and `--ink`.
  Every derived token (`--ink-2`, `--hair`, `--signal`, `--fill` and the rest)
  is declared on each scope root in one shared rule, because a custom property
  that references another resolves where it is declared. A new scope has to be
  added to that rule's selector list or it keeps the page's muted inks.
- **Rank is size, weight and family.** 400 reads, 500 heads and acts, and the
  mono face is the metadata voice at 13px in sentence or lower case. There is
  no width axis and no uppercase label; do not reintroduce either.

Contrast is measured against the rendered DOM, not estimated. Re-measure after
any palette change.

**The contrast harness has two blind spots.** It reads each element's resolved
`background-color` in its resting state, so it cannot see either of these:

- **A `background-image`.** The chat's dot grid is one; text sitting on a dot
  has less contrast than the audit reports.
- **A state.** The global `a:hover` sets a colour and outranks a control that
  declares its colour only in the resting rule. A control that changes its
  background on hover must re-declare its colour in the same rule.

Measure textures and states by hand. A clean audit is not evidence that either
is safe.

### Case studies

`app/content/case-studies.tsx` holds the three long-form entries rendered by
`app/routes/work.tsx` at `/work/:slug`. `CASE_STUDIES` is the single source for
the route, the home page's featured tier (`LEAD_SLUGS`), and `sitemap.xml`, so
adding a fourth entry needs one edit.

The prose is written from the repositories themselves, not from `resume.json`.
When a project changes, both have to move: `resume.json` feeds the index and the
page listing, the case study feeds the long form, and nothing keeps them in sync
automatically.

The diagrams are hand-authored inline SVG rather than a charting dependency, so
they inherit the page's own CSS custom properties. Each carries `<title>` and
`<desc>`, and each has `min-width: 880px` (its viewBox width, so it never
scales down) inside a scrolling container, so it scrolls on a phone rather than
scaling into illegibility. **A diagram is a claim:
verify arrow direction and component names against the source before shipping
one.**

### Agent surface (`app/agent/`)

`tools.ts` is one set of functions over the record, shared by every agentic
surface. `mcp.ts` exposes them as a Model Context Protocol server at `POST /mcp`
so an external agent can query the record directly; the on-site chat loop is
meant to consume the same layer, which is the point — an external agent and the
site's own assistant answer from one implementation rather than two that drift.

Six tools: `search_record` (the only one with a live dependency), `list_projects`,
`get_project`, `list_experience`, `read_case_study`, `get_profile`.

- **Tools return text, and `callTool` is the only boundary that formats it.**
  Every result is fence-stripped and capped there rather than per tool, because
  per-tool is one new tool away from an exception. Tool output re-enters a
  model's transcript on every hop of a loop, which makes it the more dangerous
  of the two places untrusted-shaped text meets a prompt.
- **The output cap is a backstop, not a content budget.** A tool whose ordinary
  output reaches it is losing its own tail — and for `list_projects`, whose
  entire job is completeness, that silently drops the oldest work. Both
  enumeration tools were doing exactly that at a 4000-character cap. The
  truncation test asserts that nothing truncates on the current record; when it
  fails, shorten the tool, do not raise the cap.
- **Slugs are `slugify(name)` from `vectorize.ts`, the same value `buildChunks`
  writes as `sourceId`.** That agreement is what makes search → `get_project` a
  working two-hop path: a hit names a source the next call can resolve. Breaking
  it breaks the loop silently, since both halves still work alone.
- **`search_record` degrades, it does not throw.** A dead binding comes back as
  content pointing at the enumeration tools. An internal error ends an agent
  loop; a redirect does not.
- **Zod schemas are the single definition.** `z.toJSONSchema` derives what
  `tools/list` advertises, so the contract and the validation cannot disagree.

`loop.ts` is the tool-calling loop behind `/api/chat`, gated on
`CHAT_AGENT_ENABLED`. It runs up to 3 hops, 3 tool calls per hop, 6 per turn and
12000 characters of tool output, then answers from what it gathered. The
answering call carries no `tools`: the loop is over, and a model that could
still emit a tool call there would stream a JSON blob at the reader with nothing
left to run it.

- **The answer is not generated from the loop's transcript.** Withholding
  `tools` stops a real call, not an imitation of one: `run.messages` replays
  each call as an assistant turn of JSON and each result as a fenced `tool`
  turn, and a model continuing it copies that shape. Production logged both —
  a visitor answered with `{"name":"list_projects",…}`, and another with
  get_profile's output verbatim, fence included — at about one run in eight
  when replayed live. `buildAnswerMessages` answers instead through the
  retrieval prompt, with the gathered results as its `<context>`, so the loop
  and its fallback share one answering prompt.

- **The loop is the wait, so it streams and hangs up early.** A hop with no
  tool calls means "ready to answer", and the model says so by writing the whole
  answer, which is discarded. `readHop` streams each hop and cancels it once it
  turns to prose. A repeat of a `COMPLETE_TOOLS` call ends the loop; a repeat of
  `get_project` or `search_record` gets the "you already called" nudge instead,
  because that nudge is what leads the model on to `read_case_study`. Measured
  over 25 live questions each way, the median first token went from 4.3s to 2.9s.
- **The response starts before the answer exists.** `sseAnswerResponse` returns
  at once and runs the loop inside the stream, sending a `steps` frame after
  each tool call. A failure there is therefore an error frame, not a 500.
  Stop aborts the work, but the runtime only notices a disconnect when a write
  fails, so one made during the tool calls may not land until the answer starts.
- **Retrieval is the fallback, and it stays that way.** `tryAgentLoop` returns
  null rather than throwing, and `/api/chat` falls through to
  `searchResumeContext` + `buildChatMessages`. A loop that broke must not cost
  the visitor their answer.
- **Tool results are fenced in `<tool_result>` and labelled as data.** Not a
  precaution — a bug. Unfenced, the felix case study's prose about tool calls
  that die mid-run, signed thinking blocks and prompt-cache identity read to the
  model as commentary on its own situation, and a plain "tell me about felix"
  came back as the off-topic redirect, deterministically. The retrieval path
  never had it because it has always fenced its context. `stripFenceMarkers`
  covers the tag, so nothing inside can close it early.
- **Never put an instruction to the model inside tool output.** A trailing
  "call get_project for full detail" in `list_projects` came back to the visitor
  verbatim, the assistant narrating its own plumbing. What a tool is for belongs
  in its description, which the model reads and the visitor never sees.
- **Rank-carrying facts lead.** Maturity sits immediately after the project
  name, not after the description: trailing it, the model answered "what has he
  shipped?" with felix — a prototype — among the production work. The prompt
  also steers "what has he shipped" to `list_projects({maturity:'production'})`
  rather than asking the model to filter twenty-one rows by eye.
- **Identical repeat calls are refused with a message saying so.** Reading its
  own unchanged result and asking again is the classic way a loop fails to
  terminate.
- **Both tool-call shapes are normalized.** Workers AI returns its native
  `{name, arguments}` for some models and OpenAI's `{function:{...}}` for
  others. A loop that parses neither does not crash — it answers with no tools,
  which reads as a bad model rather than a bug.

Citations come from two kinds of provenance and they are not equivalent. A
targeted lookup is a fact — the model named that entity itself — so
`get_project`, `read_case_study` and a filtered `list_experience` are cited
directly. A search hit is an inference, so it still goes through
`attributeSources` term overlap against the finished answer. Broad enumerations
are never cited, because citing them reproduces exactly the failure that
function exists to fix.

The MCP server is the official TypeScript SDK (`@modelcontextprotocol/server`),
run stateless: every tool is read-only and every call independent, so there is
no session to keep and no Durable Object to hold it. `createMcpHandler` builds a
fresh server per request and serves both eras from one factory — the 2026-07-28
per-request protocol, and the `initialize` handshake of the 2025 revisions for
clients that have not moved. A new spec revision is a dependency bump, not an
edit to `mcp.ts`.

Four things the SDK does not do, or does differently from what this server
needs, all in `app/agent/mcp.ts`:

- **It returns a thrown error's message to the caller as tool content.** The
  tool callback catches everything and answers with a request id instead; the
  failure-disclosure test fails if that catch is removed.
- **It advertises `tools.listChanged: true` unless told otherwise.** Set to
  `false` explicitly — the record ships with the Worker.
- **It sets no CORS headers and validates no Origin.** `handleMcpRequest` adds
  them to every response, refusals included.
- **Its defaults are sized for a trusted client**: a 4 MiB body and 1024
  subscription streams. Both are lowered, since the endpoint is unauthenticated.

2025-era requests are answered as `text/event-stream` and need an `Accept`
naming both it and `application/json` (406 otherwise); 2026-07-28 requests come
back as plain JSON. A `curl` against the endpoint has to send that header.

`MCP_ENABLED` gates it, mirroring `CHAT_ENABLED`, and absent means off. It
is unauthenticated — everything it returns is already on the page — but shares
the chat rate limiter, because `search_record` spends an embedding per call.
It is also the one endpoint here deliberately not origin-locked: MCP clients
arrive from every origin, so `/mcp` answers `Access-Control-Allow-Origin: *`.

Two MCP extensions ride on the tools, both invisible to a client that does not
negotiate them:

- **Skills** (`io.modelcontextprotocol/skills`, `app/agent/skills.ts`). Plain
  Markdown under `app/agent/skills/<name>/`, served by the SDK's own
  `SkillsExtension` from `@modelcontextprotocol/server/ext/skills` at
  `skill://<name>/…`. The catalog is built once per isolate with `strict: true`;
  a failed build drops the skills, never the endpoint. Tests fail if a skill
  names a tool the server does not have or links a file it does not ship.
  llms.txt, the /mcp page and `get_profile` advertise them through
  `skillSummaries()`, a synchronous frontmatter read that a test holds equal to
  what `skills/list` serves.
- **Apps** (`io.modelcontextprotocol/ui`, `app/agent/apps/`). `list_projects`
  links `ui://record/projects.html`, an interactive view the host renders in a
  sandboxed iframe. The text result is unchanged and is still the answer; the
  view renders `structuredContent`, built by `filterProjects` — the same filter
  the text uses, so the two cannot list different projects. The view's
  `view.ts` and the `@modelcontextprotocol/ext-apps` bridge are bundled into one
  HTML string at build time by `vite-plugins/mcp-apps.ts` (virtual module
  `virtual:mcp-app/<name>`; nothing generated is committed). Its CSP is empty,
  meaning deny-all: links leave through the host's `openLink`, never a fetch.
  The bridge is ~570 KB raw (~120 KB gzipped) of the Worker.

### Discovery

Nothing finds `/mcp` on its own. There is **no `.well-known` discovery standard
for MCP servers** — the `.well-known/oauth-protected-resource` endpoints in the
spec are auth metadata for authenticated servers, and this one is deliberately
unauthenticated. So discovery is three deliberate pointers:

- **The page** — the human path, and the only one that actually gets a URL in
  front of the person who configures a client. The masthead's "Agents" row
  links it above the fold. The Contact section (`copy.mcp` in resume.json)
  renders it as the full URL in mono beside the MCP mark, a value to paste into
  a client config. The footer carries the same stamp
  (`app/components/mcp-stamp.tsx`) without the scheme.
  `/mcp` answers JSON-RPC over POST, so a browser GET (one whose `Accept` names
  `text/html`) gets the page in `app/agent/mcp-page.ts` instead: what the
  address is, how to connect, and the tool list from the registry. Any other
  GET still returns 405, because an MCP client probing for a server-initiated
  stream sends `text/event-stream` and the transport says to refuse it.
- **`/llms.txt`** — the llmstxt.org convention, the closest thing to a
  machine-readable pointer that exists. Generated from resume.json,
  CASE_STUDIES and the tool registry, so it cannot advertise a tool the server
  does not have. Honours `listed: false` the way the page does.
- **`get_profile`** — so the on-site assistant can answer "can I query this
  programmatically?", which is the question the other two are really for, asked
  by someone already talking to the thing that can answer it.

Two generic agent-discovery standards sit underneath those, neither MCP-specific:
`/.well-known/api-catalog` (RFC 9727, a linkset naming `/mcp` and pointing back
to llms.txt), and a `Link` header on every HTML response naming llms.txt, the
page's markdown twin, the catalog and the sitemap.

### SEO and answer engines

The goal is entity resolution: when a search engine or a model is asked about
"Blake Bauman", this site is the record it resolves the name to. Other people
share the name, so everything here works to make *which* Blake Bauman
unambiguous.

- **`app/lib/seo.ts` owns every page-specific head tag.** `pageMeta()` returns
  title, description, self-canonical, markdown alternate, Open Graph, Twitter
  and JSON-LD as React Router meta descriptors. Do not add any of those to
  `root.tsx`: it used to declare them, route meta was appended after, and every
  case study shipped two descriptions, two `og:type`s and a canonical naming
  the home page — which tells Google the page is a duplicate and keeps it out
  of results. `seo.test.ts` asserts one of each.
- **The JSON-LD is one graph joined by `@id`** — `#person`, `#website`,
  `#profile` — and case studies are `TechArticle`s whose author is the same
  `#person`. `sameAs` is built from linkedin/github/bluesky plus `profiles[]`
  in resume.json; adding a profile there is how a new corroborating account
  reaches the graph.
- **`identitySentence()` is the disambiguating sentence** — name, title,
  employer, place. It opens llms.txt's blockquote, the markdown, and
  `Person.description`, because answer engines quote first sentences. The
  `faq-who-is-blake-bauman` ai-context entry says the same for the chat.
- **Markdown for agents is generated, not converted.** `app/lib/markdown.ts`
  builds it from resume.json and CASE_STUDIES — the same source as the page —
  and serves it at `/index.md`, `/work/<slug>.md`, `/llms-full.txt`, and on `/`
  or `/work/<slug>` when `Accept` prefers `text/markdown`. Cloudflare's managed
  Markdown for Agents needs a paid plan and would convert the rendered page,
  colophon and all.
- **`CONTENT_SIGNAL` is `search=yes, ai-input=yes, ai-train=yes`**, in
  robots.txt and as a header. Training is allowed on purpose: a model that was
  never trained on the record knows only the other Blake Baumans.
- **`updated` dates** (resume.json, and each CaseStudy) feed sitemap
  `lastmod`, `dateModified` and markdown frontmatter. Bump them on substantive
  edits; a stale lastmod is how a crawler decides not to recrawl.
- `public/og.png` is rendered from `scripts/og-image/card.html` by
  `pnpm run og:image`, with tokens copied from app.css. Re-render after a
  palette change.

Cloudflare's AI Crawl Control can block AI crawlers at the zone regardless of
robots.txt. If answer engines stop citing the site, check that before anything
in this repo.

**The topic guardrail is part of this and is easy to forget.** It runs before
any model call, so a question it refuses is one the assistant can never answer
however good its tools are. When `/mcp` shipped, five of six natural phrasings
of "can I query this?" were refused outright — "do you have an API?", "how do I
connect this to Claude?", "can my agent read this?" — because none of that
vocabulary was in the record. The fix was topic tags on the
`this-site-architecture` ai-context entry, not a change to guardrails.ts. Adding
any capability the assistant should be able to discuss means checking the
guardrail lets the question through first.

**There are two gates, and the guardrail is only the first.** The second is the
system prompt's own scope sentence, which read "work experience, skills, and
projects, and nothing else" — and a question about the record itself is none of
those three. Measured in production after the guardrail fix: "can I query this
programmatically?" passed the guardrail, the loop called `get_profile`, the tool
returned the MCP endpoint, and the model then answered with the redirect anyway,
because the prompt had told it the subject was out of scope. A tool the model is
forbidden to answer from is a tool that does not exist. Both prompts now name
the record itself in their opening sentence — `app/agent/prompt.ts` and
`app/chat/prompt.ts`, the second because the loop falls back to it — and
`app/agent/__tests__/prompt.test.ts` holds both gates open together, since
passing one and failing the other is exactly what shipped.

A bare `api` in those tags does make "what is the best API for weather data?"
on-topic. That is the existing calibration, not a regression: `database`,
`python`, `email` and `music` were already there and already did the same. The
cost is one inference on a question the model answers with "the record doesn't
cover that". Off-topic patterns are checked first, so no amount of on-topic
vocabulary weakens the injection screen.

### Content (the whole knowledge base)
- `app/chat/resume.json` - Single source for both the rendered page and the chat.
  Projects and experience entries carry optional `highlights`, `aliases`, and
  `maturity`; each becomes its own retrievable chunk.

  Two independent fields control display, and they are not interchangeable:
  `visibility: "private"` means the repository has no public source (the chunker
  says so in the indexed text), while `listed: false` means the entry is
  deliberately kept off the page. A project with a public repo that simply has
  not earned a slot is `listed: false`, never `visibility: "private"` — marking
  it private would make the assistant claim there is no public source for a repo
  anyone can clone. Both stay indexed either way, so the chat can still discuss
  them.
- `app/chat/ai-context.json` - Chat-only layer, never rendered. Entries are
  `{id, title, text, topics, kind}` where `kind` is `background`, `faq`, or
  `scope`. The `scope` entries are the anti-hallucination layer: they give the
  model explicit language for what is a prototype, what is unquantified, and
  what is outside the record, so it reaches for those instead of inventing.
- `app/chat/data.ts` - The one place the JSON imports are cast to their schema
  types. Import content from here, not from the JSON directly.

Both files feed `buildChunks` in `app/lib/vectorize.ts`. Adding a project or an
ai-context entry automatically teaches the topic guardrail its name and topics —
there is no separate keyword list to keep in sync.

**Only `title` and `text` are embedded.** `buildChunks` joins them as the chunk
body; `topics` goes into Vectorize metadata and feeds the guardrail vocabulary,
and has no effect whatsoever on retrieval. Adding a phrasing to `topics` to make
a chunk findable does nothing — the phrasing has to appear in the title or the
body. The title is the first embedded line and carries disproportionate weight,
which makes it the strongest lever available.

**Write titles that name the subject, not titles shaped like the question.**
Embedding similarity is not keyword matching, and the obvious-seeming move backfires.
Measured on "where has he worked?", the same chunk under three titles:

| title | rank |
|---|---|
| `Career arc, 2017 to now` | not in top 16 |
| `Where Blake has worked: the companies, …` | **5** |
| `Where has Blake worked? The companies, …` | 9 |

Naming the subject in the words a visitor would use is what worked. Phrasing the
title as a question made it *worse* — an interrogative pulls the vector toward
question-shaped text rather than toward the subject.

**Some queries cannot be won by editing content.** Questions with no proper noun
and few content words flatten the whole corpus into a narrow band: "where has he
worked?" spans 0.057 across its top ten, and the three chunks above the right
answer did not move across two separate rewrites. The same question with "Blake"
in it scores ~0.12 higher and ranks correctly. When the spread is that tight,
ranking is noise and further content tuning is wasted effort — get the chunk
above the floor so it reaches the model, and stop.

**Retitling to win one phrasing can lose another.** The scope entry's title once
carried "shipped"; a rewrite carried "deployed" and "live" and dropped it, and
"what has he actually shipped?" fell from rank 1 to outside the top 16. After
any retitle, re-run the eval — the golden set carries paraphrases specifically
to catch this.

**Cross-cutting themes need their own entry.** Retrieval matches chunks, and a
chunk is about one subject. A theme that appears as a clause inside many chunks
is not retrievable by any phrasing of a question about it: authentication was
mentioned in several chunks (timetracker, Skillist, edgevault, Fold, prompton)
and *no* wording of "what authentication has he built?" surfaced any of
them — generic chunks like `personal` and `github-orgs` won instead, because they
sit near the corpus centroid. The fix is an entry whose subject *is* the theme;
`ai_context_auth-and-security` and `ai_context_language-breadth` are both that
shape. When adding content, ask what a visitor would ask about that spans
projects, and give each of those a home.

Do not add a BGE query-instruction prefix to the embedding call. It was tried
and measured: it lowers every score and does not improve ranking on this corpus.

### Domains

`blakebauman.com` is the primary domain. `blakebauman.dev` was, and both it and
its `www` remain bound to the same Worker so that every old link still resolves:
`canonicalHostRedirect` in `app/lib/canonical-host.ts` runs as the first thing
in the worker `fetch`, before CORS and before the rate limiter, and sends them
to the same path on the `.com` apex. Unbinding the `.dev` domains would turn
every one of those links into a DNS failure, so they stay.

The redirect is 301 for GET and HEAD and 308 for everything else. A 301 permits
a client to re-issue a POST as a GET, which on `/mcp` produces a body-less GET
and a 405 — a moved server that looks broken.

Two things deliberately did **not** move with the domain:

- **The Worker script name is still `blakebauman-dev`** (wrangler.jsonc). It is
  the deployment's identity; renaming it creates a second, empty Worker and
  strands the secrets, custom domains and observability history on the old one.
- **The Bluesky handle is still `blakebauman.dev`.** It is a DNS-verified handle
  backed by a TXT record on the `.dev` zone, so that zone cannot be torn down,
  and changing the handle is a Bluesky-side migration rather than an edit here.

`resume.json`'s `website` is the site-URL constant. `SITE_URL` in
`app/lib/seo.ts` derives from it and feeds canonical, `og:url`, the JSON-LD,
the markdown, and the text surfaces (`sitemap.xml`, `llms.txt`, `robots.txt`,
the api-catalog); `agent/tools.ts` and `components/resume.tsx` derive the `/mcp`
URL from it as well.

### Cloudflare Bindings (wrangler.jsonc)
- `AI` - Workers AI for embeddings (@cf/baai/bge-base-en-v1.5) and LLM (@cf/meta/llama-3.3-70b-instruct-fp8-fast)
- `VECTORIZE` - Vector index for semantic resume search (768 dimensions, index: resume-index-768)
- `CHAT_RATE_LIMITER` - Native Workers rate limiting binding (20 req/min per IP; absent in local dev)
- `CHAT_LOGS_DB` - D1: chat logs plus the vector manifest. A nightly cron prunes
  logs older than 90 days.

Vars: `CHAT_ENABLED`, `MCP_ENABLED`, `CHAT_AGENT_ENABLED` — each must read
`"true"` to take effect. Turning `CHAT_AGENT_ENABLED` off reverts `/api/chat` to
single-shot retrieval, which is also where the loop falls back to on its own.

Secrets: `VECTORIZE_ADMIN_KEY` (populate + retrieval debug), `ADMIN_API_KEY`
(chat logs), `IP_HASH_SALT` (without it, IP hashes are brute-forceable and rows
are written with an `unsalted:` prefix).

### AI Chat Flow

With `CHAT_AGENT_ENABLED`, steps 3-5 are replaced by the tool-calling loop in
`app/agent/loop.ts`; steps 1, 2, 6 and 7 are common to both paths, and the loop
falls back to this one on any failure.

1. `POST /api/chat` only — non-POST returns 405, so nothing bypasses the rate limiter
2. `app/chat/guardrails.ts` checks topic relevance against a NFKC-normalized,
   invisible-character-stripped prompt, before any model call. It also screens
   recent history, since an injection can be split across turns.
3. `app/chat/request.ts` validates with Zod and embeds the prompt
4. `app/chat/context.ts` queries Vectorize (topK 16), drops matches below
   `MIN_SCORE`, validates each match's metadata at runtime, dedupes, and fills a
   6000-character context budget highest-score-first
5. `app/chat/prompt.ts` fences the retrieved text in `<context>` and labels it as
   data. Replayed conversation history is untrusted — a caller can forge an
   assistant turn — so it is sanitized, capped, and never treated as instructions.
6. Workers AI streams the response; a trailing SSE frame carries the sources that
   grounded it, which the UI renders as chips. The UI paints once per animation
   frame, and `markdown-lite.tsx` memoizes by block and closes half-arrived
   marks. Those techniques are Streamdown's; the package is not used because it
   adds 188 KB gzipped (139 KB for `streamdown/core`) to a 2 KB renderer
7. Falls back to the full record (including recognition and the ai-context layer)
   if vector search is unavailable

Retrieval quality is measurable via `pnpm run vectorize:eval`, which hits
`POST /api/debug/retrieval` (admin-key gated, no model call) and reports
recall@k, MRR, and the score distribution. Tune `MIN_SCORE` in
`app/chat/context.ts` from that distribution rather than by guessing.

### Type System
- `app/types.ts` - Re-exports from schemas, defines Env bindings
- `app/schemas/` - Zod schemas that generate TypeScript types
- Path alias `@/` maps to `app/` for imports
- React Router auto-generates route types in `./+types/` directories

## Conventions

### Input Validation
- Always validate user input with Zod schemas from `app/schemas/`
- Chat prompts: MAX_PROMPT_LENGTH 1000, MAX_HISTORY_MESSAGES 12 (see `CHAT_LIMITS`)
- Use `createValidationErrorResponse()` for consistent error responses
- Sanitize with `stripInvisible` / `normalizeForMatch` from `app/lib/text.ts`.
  Zero-width and bidi characters are what let an "ignore previous instructions"
  past a regex that looks correct; strip before storing, normalize before matching.

### Error Responses
Never return `error.message` to a caller. Use `serverErrorResponse()` from
`app/lib/http.ts`: it logs the real error with a generated request id and returns
a fixed message plus that id, so a user report can be traced without the response
describing which binding is misconfigured. Compare secrets with `isAuthorized()`
from the same module — it does a proper `Bearer` prefix parse and a timing-safe
comparison.

### Cloudflare Workers
- Use TypeScript and ES modules format
- Use wrangler.jsonc (not .toml) for new configurations
- Set `compatibility_date = "2025-02-11"` and `compatibility_flags = ["nodejs_compat"]`
- Store secrets via `wrangler secret put`, never in config files

### Code Style
- Biome handles linting and formatting (pre-commit hook via lefthook)
- Single quotes, 2-space indent, 100 char line width, trailing commas (ES5)
- Unused variables/imports are errors; explicit `any` is a warning
