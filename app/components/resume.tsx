import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { McpStamp } from '@/components/mcp-stamp';
import { Sky } from '@/components/sky';
import { TypedHeading } from '@/components/typed-heading';
import resumeData from '../chat/resume.json';
import { LEAD_SLUGS, leadCopyFor } from '../content/case-studies';
import { orderProjects, type Persona } from '../lib/persona';
import { GridOverlay, GridToggle } from './grid';
import { useCurrentSection } from './section-index';

const Chatbot = lazy(() => import('./chatbot'));

const chatPlaceholder = (
  <div
    style={{
      minHeight: 240,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'var(--font-mono)',
      fontSize: 'var(--fs-label-s)',
      lineHeight: 1,
      letterSpacing: 'var(--tr-label-s)',
      color: 'var(--ink-2)',
    }}
  >
    Loading the index
  </div>
);

/**
 * True once the element is within a screen or so of the viewport.
 *
 * The chatbot sits far below the fold. Rendered during SSR, it made hydration
 * fetch its chunk on every page load, before anyone had scrolled to it.
 * Server and first client render both return false, so the placeholder
 * hydrates without a mismatch.
 */
function useNearViewport<T extends Element>(rootMargin = '800px 0px') {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [near, rootMargin]);
  return [ref, near] as const;
}

interface ResumeProps {
  chatEnabled: boolean;
  persona: Persona;
  chatGreeting: string;
  suggestedPrompts: string[];
}

function handlePrint() {
  if (typeof window !== 'undefined') {
    window.print();
  }
}

interface ProjectEntry {
  name: string;
  description: string;
  context?: string;
  tech: string[];
  github?: string;
  website?: string;
  year?: string;
  status?: string;
  visibility?: 'public' | 'private';
  listed?: boolean;
  maturity?: 'production' | 'prototype' | 'reference' | 'archived';
}

// Project name -> external site, for linkifying project mentions in the hero subhead.
const PROJECT_SITES = new Map<string, string>(
  (resumeData.projects as ProjectEntry[]).flatMap(p =>
    p.website ? [[p.name.toLowerCase(), p.website] as [string, string]] : []
  )
);

const PROJECT_MENTION = new RegExp(`\\b(${[...PROJECT_SITES.keys()].join('|')})\\b`, 'gi');

function emphasize(text: string, phrase?: string) {
  const at = phrase ? text.indexOf(phrase) : -1;
  if (!phrase || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <em>{phrase}</em>
      {text.slice(at + phrase.length)}
    </>
  );
}

/** Where a project's name should take the reader on this page: its case study
 *  when it has one, so a name means the same destination everywhere on the
 *  page, and its own site otherwise. */
function projectHref(name: string): { href: string; external: boolean } | null {
  const slug = name.toLowerCase();
  if (LEAD_SLUGS.includes(slug)) return { href: `/work/${slug}`, external: false };
  const site = PROJECT_SITES.get(slug);
  return site ? { href: site, external: true } : null;
}

function linkifyProjectMentions(text: string) {
  if (PROJECT_SITES.size === 0) return text;
  return text.split(PROJECT_MENTION).map((part, index) => {
    const target = projectHref(part);
    if (!target) return part;
    return target.external ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: static text, parts never reorder
      <a key={index} href={target.href} target="_blank" rel="noopener noreferrer">
        {part}
      </a>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: static text, parts never reorder
      <a key={index} href={target.href}>
        {part}
      </a>
    );
  });
}

export function Resume({ chatEnabled, persona, chatGreeting, suggestedPrompts }: ResumeProps) {
  const [chatFrameRef, chatNear] = useNearViewport<HTMLDivElement>();
  // Two independent reasons a project is not rendered: the repository is private,
  // or the entry is deliberately unlisted. Both stay in the JSON and stay indexed,
  // so the chatbot can still answer about them.
  const visible = (resumeData.projects as ProjectEntry[]).filter(
    p => p.visibility !== 'private' && p.listed !== false
  );

  // Scale is ranking. Three projects carry the page at display weight and link
  // to their own case study; everything else is a compact index line. The split
  // is deliberate rather than persona-ordered, so the claim the page makes does
  // not change depending on who is reading it.
  const lead = LEAD_SLUGS.map(slug => visible.find(p => p.name === slug)).filter(
    (p): p is ProjectEntry => Boolean(p)
  );
  const tail = orderProjects(
    visible.filter(p => !LEAD_SLUGS.includes(p.name)),
    persona
  );

  const todayYear = new Date().getFullYear();

  const sections = useMemo(
    () => [
      { id: 'top', label: 'Top' },
      { id: 'work', label: 'Work' },
      { id: 'position', label: 'Position' },
      { id: 'record', label: 'Record' },
      ...(chatEnabled ? [{ id: 'ask', label: 'Ask' }] : []),
      { id: 'contact', label: 'Contact' },
    ],
    [chatEnabled]
  );
  const sectionIds = useMemo(() => sections.map(s => s.id), [sections]);
  const current = useCurrentSection(sectionIds, 'top');

  return (
    <div className="bb-shell">
      <GridOverlay />
      <a className="btn bb-skip print:hidden" href="#main">
        Skip to content
      </a>
      <header className="bb-top print:hidden">
        <div className="bb-wrap bb-top-in">
          <a className="bb-top-name" href="#top">
            {resumeData.name}
          </a>
          <div className="bb-top-right">
            <nav className="bb-top-nav" aria-label="Sections">
              {/* "Top" stays in the scroll spy, so nothing claims to be current
                  while the masthead is in view, but it is not drawn: the name
                  beside the nav already goes there, and on a phone the extra
                  item pushed two of the five sections out of sight. */}
              {sections
                .filter(section => section.id !== 'top')
                .map(section => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className={current === section.id ? 'current' : undefined}
                    aria-current={current === section.id ? 'location' : undefined}
                  >
                    {section.label}
                  </a>
                ))}
            </nav>
            <GridToggle />
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <Sky />
        <section className="bb-wrap bb-masthead" id="top">
          {/* No eyebrow here: the subhead opens with the job title verbatim,
              so a label above the name was pure repetition. */}
          <TypedHeading as="h1" name={resumeData.name}>
            Hello, I’m
          </TypedHeading>

          <div className="bb-rule" aria-hidden="true" />

          <p className="statement">
            {emphasize(resumeData.hero.headline, resumeData.hero.emphasis)}
          </p>

          <dl className="bb-masthead-meta">
            <dt>Based</dt>
            <dd>{resumeData.location}</dd>
            <dt>Contact</dt>
            <dd>
              <a href={`mailto:${resumeData.email}`}>{resumeData.email}</a>
            </dd>
            <dt>Elsewhere</dt>
            <dd>
              <a href={resumeData.github}>github</a> · <a href={resumeData.linkedin}>linkedin</a>
              {resumeData.bluesky && (
                <>
                  {' · '}
                  <a href={resumeData.bluesky}>bluesky</a>
                </>
              )}
            </dd>
            {/* For the engineer who would rather point an agent at the record
                than read it: the endpoint, above the fold, not only in the
                footer. */}
            <dt>Agents</dt>
            <dd>
              <a href="/mcp">blakebauman.com/mcp</a>
            </dd>
          </dl>

          <p className="subhead">{linkifyProjectMentions(resumeData.copy.subhead)}</p>
        </section>

        <section className="bb-wrap bb-sec" id="work" aria-labelledby="work-label">
          <div className="bb-sec-head">
            <TypedHeading as="h2" id="work-label">
              The work
            </TypedHeading>
            <span className="rule" aria-hidden="true" />
            <span className="stamp">{lead.length} in depth</span>
          </div>

          <div className="bb-lead-list">
            {lead.map(project => (
              <a className="bb-lead" key={project.name} href={`/work/${project.name}`}>
                {/* Source order is the mobile reading order: name, then the fact
                    that ranks it, then the description, then the action. The
                    desktop grid repositions these; it never reorders them. */}
                <span className="nm">{project.name}</span>
                {project.maturity && (
                  <span className="mat" data-state={project.maturity}>
                    {project.maturity}
                  </span>
                )}
                <span className="kind">{leadCopyFor(project.name)}</span>
                <span className="go">Case study →</span>
              </a>
            ))}
          </div>

          <p className="bb-index-note">
            The rest of the record, in brief. Each links to its repository.
          </p>
          <div className="bb-index">
            {tail.map((project, i) => (
              <span key={project.name} style={{ display: 'contents' }}>
                {i > 0 && (
                  <span className="sep" aria-hidden="true">
                    ·
                  </span>
                )}
                {project.github || project.website ? (
                  <a href={project.github ?? project.website}>{project.name}</a>
                ) : (
                  // No repository and no site: a name, not a link to the top.
                  <span className="plain">{project.name}</span>
                )}
              </span>
            ))}
          </div>
        </section>

        <section
          className="bb-wrap bb-sec bb-position"
          id="position"
          aria-labelledby="position-label"
        >
          <div className="bb-sec-head">
            <TypedHeading as="h2" id="position-label">
              Position
            </TypedHeading>
            <span className="rule" aria-hidden="true" />
          </div>
          <div className="body-grid">
            <div className="lede-set">
              {/* From the second paragraph: the first restates the statement
                  and subhead a screen above it. It stays in the record and the
                  index; the page just does not say it twice. */}
              {resumeData.summary.slice(1).map((paragraph, i) => (
                <p
                  key={paragraph.slice(0, 40)}
                  /* The first paragraph sets at lede scale, so the passage has a
                     way in that adds no copy. */
                  className={i === 0 ? 'lede lede-open' : 'lede'}
                >
                  {paragraph}
                </p>
              ))}
            </div>
            {/* The layering the prose argues, as something to scan: each layer,
                the project that is it, and how far along that project is. The
                maturity is stated here too, because a list of four names with
                one prototype among them is exactly where it could blur. */}
            <dl className="bb-masthead-meta bb-layers">
              {resumeData.copy.positionLayers.map(({ layer, project }) => {
                const entry = (resumeData.projects as ProjectEntry[]).find(
                  p => p.name.toLowerCase() === project.toLowerCase()
                );
                const target = projectHref(project);
                return (
                  <div key={layer} style={{ display: 'contents' }}>
                    <dt>{layer}</dt>
                    <dd>
                      {target ? (
                        <a
                          href={target.href}
                          {...(target.external
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                        >
                          {project}
                        </a>
                      ) : (
                        project
                      )}
                      {entry?.maturity && <span className="layer-mat">{entry.maturity}</span>}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </section>

        <section className="bb-wrap bb-sec bb-record" id="record" aria-labelledby="record-label">
          <div className="bb-sec-head">
            <TypedHeading as="h2" id="record-label">
              Record
            </TypedHeading>
            <span className="rule" aria-hidden="true" />
            <span className="stamp">{resumeData.experience.length} roles</span>
          </div>

          <div className="bb-roles">
            {resumeData.experience.map((exp, idx) => (
              <article key={`${exp.company}-${exp.role}-${exp.years}`} className="bb-role">
                <div className="term">{exp.years.replace(/-/g, '–')}</div>
                <div className="role-block">
                  <h3 className="role">{exp.role}</h3>
                  <span className="company">{exp.company}</span>
                  <p className="desc">{exp.description}</p>
                </div>
                <div className="status-cell">
                  <span className={`status${idx === 0 ? ' active' : ''}`}>
                    {idx === 0 ? 'Current' : 'Past'}
                  </span>
                </div>
              </article>
            ))}
          </div>

          {resumeData.recognition && resumeData.recognition.length > 0 && (
            <div className="bb-rec">
              {resumeData.recognition.map(item => (
                <div key={item.title} className="bb-rec-block">
                  <div className="term">{item.year}</div>
                  <div className="rec-body">
                    <h3 className="title">{item.title}</h3>
                    <p className="desc">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {chatEnabled && (
          <section className="bb-wrap bb-sec" id="ask" aria-labelledby="ask-label">
            <div className="bb-sec-head">
              <TypedHeading as="h2" id="ask-label">
                {resumeData.copy.artifactHeading}
              </TypedHeading>
              <span className="rule" aria-hidden="true" />
              <span className="stamp">Workers AI</span>
            </div>

            <div className="bb-ask-grid">
              <div className="bb-ask-aside">
                <p className="frame-text">{resumeData.copy.artifactSubhead}</p>
                <ul className="notes">
                  <li>Retrieval over the same record you are reading</li>
                  <li>Workers AI and Vectorize, streamed from the edge</li>
                  <li>Off-topic questions are declined, not improvised</li>
                </ul>
              </div>

              <div
                ref={chatFrameRef}
                className="bb-chat-frame bb-on-artifact"
                role="region"
                aria-label="Resume chatbot"
              >
                {chatNear ? (
                  <Suspense fallback={chatPlaceholder}>
                    <Chatbot greeting={chatGreeting} suggestedPrompts={suggestedPrompts} />
                  </Suspense>
                ) : (
                  chatPlaceholder
                )}
              </div>
            </div>
          </section>
        )}

        <section className="bb-wrap bb-sec" id="contact" aria-labelledby="contact-label">
          <div className="bb-sec-head">
            <TypedHeading as="h2" id="contact-label">
              Contact
            </TypedHeading>
            <span className="rule" aria-hidden="true" />
          </div>
          <div className="bb-colophon-grid">
            <div>
              <p>{resumeData.copy.colophon}</p>
              {resumeData.copy.mcp && (
                <>
                  <p className="secondary" style={{ marginTop: 18 }}>
                    {resumeData.copy.mcp}
                  </p>
                  {/* The value to paste into a client config, on its own line
                      so it can be picked out and copied whole. */}
                  <p className="bb-colophon-endpoint">
                    <McpStamp full />
                  </p>
                </>
              )}
            </div>
            <div className="cta">
              <a className="btn" href={`mailto:${resumeData.email}`}>
                Email me
              </a>
              <p className="secondary">
                Or find me on <a href={resumeData.github}>github</a>,{' '}
                <a href={resumeData.linkedin}>linkedin</a>
                {resumeData.bluesky && (
                  <>
                    , <a href={resumeData.bluesky}>bluesky</a>
                  </>
                )}
                .
              </p>
              <button type="button" className="btn-ghost print:hidden" onClick={handlePrint}>
                Print this record
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="bb-wrap bb-stamps">
        <Sky variant="foot" />
        <div className="bb-stamps-row">
          <span>Set in Inter Tight</span>
          <span>Built on Cloudflare Workers</span>
          <McpStamp />
          <span>
            © {todayYear} {resumeData.name}
          </span>
        </div>
      </footer>
    </div>
  );
}
