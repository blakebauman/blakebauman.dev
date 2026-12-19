import { Link } from 'react-router';
import { McpStamp } from '@/components/mcp-stamp';
import { Sky } from '@/components/sky';
import { TypedHeading } from '@/components/typed-heading';
import resumeData from '../chat/resume.json';
import { GridOverlay, GridToggle } from '../components/grid';
import { CASE_STUDIES, type CaseStudySection, caseStudyFor } from '../content/case-studies';
import { caseStudyGraph, pageMeta } from '../lib/seo';
import type { Route } from './+types/work';

// The case studies are static module content, including hand-authored SVG. A
// loader return value has to survive serialisation, so only the slug crosses
// that boundary and the component resolves the study itself.
export function loader({ params }: Route.LoaderArgs) {
  const slug = params.slug ?? '';
  if (!caseStudyFor(slug)) {
    throw new Response('Not found', { status: 404 });
  }
  return { slug };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const study = loaderData?.slug ? caseStudyFor(loaderData.slug) : undefined;
  if (!study) {
    return [{ title: 'Not found | Blake Bauman' }, { name: 'robots', content: 'noindex' }];
  }
  return pageMeta({
    title: `${study.name}: a case study by ${resumeData.name}`,
    description: study.oneLine,
    path: `/work/${study.slug}`,
    type: 'article',
    jsonLd: caseStudyGraph(study),
  });
}

function Section({ section }: { section: CaseStudySection }) {
  return (
    <section className="bb-cs-sec">
      <TypedHeading as="h2">{section.heading}</TypedHeading>

      {section.paragraphs?.map(p => (
        <p key={p.slice(0, 48)}>{p}</p>
      ))}

      {/* Hidden from assistive tech: the same sentence is already in the prose. */}
      {section.pull && (
        <p className="bb-cs-pull" aria-hidden="true">
          {section.pull}
        </p>
      )}

      {section.list && (
        <ul className="bb-cs-list">
          {section.list.map(item => (
            <li key={item.term}>
              <strong>{item.term}</strong> {item.detail}
            </li>
          ))}
        </ul>
      )}

      {section.figure && (
        <figure className="bb-figure">
          {/* Focusable because it scrolls: below 660px the diagram overflows, and
              a keyboard has no other way to reach what is clipped. */}
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll region needs a tab stop */}
          <div className="bb-figure-scroll" role="region" aria-label="Diagram" tabIndex={0}>
            {section.figure.node}
          </div>
          <figcaption>{section.figure.caption}</figcaption>
        </figure>
      )}

      {section.code && (
        <div className="bb-code">
          <div className="bb-code-head">
            <span className="path">{section.code.path}</span>
            <span className="tag">{section.code.tag}</span>
          </div>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll region needs a tab stop */}
          <pre role="region" aria-label={`Code: ${section.code.path}`} tabIndex={0}>
            <code>{section.code.lines}</code>
          </pre>
        </div>
      )}
    </section>
  );
}

/** The maturity the home page shows for a project, read from the same entry. */
function maturityFor(slug: string): string | undefined {
  const project = (resumeData.projects as Array<{ name: string; maturity?: string }>).find(
    p => p.name === slug
  );
  return project?.maturity;
}

export default function Work({ loaderData }: Route.ComponentProps) {
  const study = caseStudyFor(loaderData.slug);
  if (!study) return null;

  const maturity = maturityFor(study.slug);
  const at = CASE_STUDIES.findIndex(c => c.slug === study.slug);
  const previous = CASE_STUDIES[(at - 1 + CASE_STUDIES.length) % CASE_STUDIES.length];
  const next = CASE_STUDIES[(at + 1) % CASE_STUDIES.length];
  // A question to start from, so "Ask the record" lands on this project
  // rather than on an empty input with the context left behind.
  const askHref = `/?ask=${encodeURIComponent(`What is the state of ${study.name}?`)}#ask`;

  return (
    <div className="bb-shell">
      <GridOverlay />
      <a className="btn bb-skip print:hidden" href="#main">
        Skip to content
      </a>
      <header className="bb-top print:hidden">
        <div className="bb-wrap bb-top-in">
          <Link className="bb-top-name" to="/">
            {resumeData.name}
          </Link>
          <div className="bb-top-right">
            <nav className="bb-top-nav" aria-label="Sections">
              <Link to="/#work">All work</Link>
              <Link to="/#ask">Ask the record</Link>
            </nav>
            <GridToggle />
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <Sky variant="short" />
        <div className="bb-wrap bb-cs-hero">
          <Link className="bb-back" to="/#work">
            ← All work
          </Link>
          <TypedHeading as="h1">{study.name}</TypedHeading>
          <p className="one-line">{study.oneLine}</p>

          <dl className="bb-cs-meta">
            {maturity && (
              <div>
                <dt>Maturity</dt>
                <dd className="bb-cs-mat" data-state={maturity}>
                  {maturity}
                </dd>
              </div>
            )}
            {study.meta.map(m => (
              <div key={m.k}>
                <dt>{m.k}</dt>
                <dd>{m.v}</dd>
              </div>
            ))}
          </dl>

          <div className="bb-contact">
            {study.links.map(l => (
              <a key={l.href} href={l.href} rel="noopener noreferrer">
                {l.label}
              </a>
            ))}
          </div>
        </div>

        <div className="bb-wrap bb-cs-body">
          {study.sections.map(section => (
            <Section key={section.heading} section={section} />
          ))}

          <section className="bb-cs-sec">
            <TypedHeading as="h2">Ask about it</TypedHeading>
            <p>
              The assistant on the home page answers from this same record, and will tell you what
              is not on it.
            </p>
            <div className="bb-cs-actions">
              <Link className="btn" to={askHref}>
                Ask about {study.name}
              </Link>
              <a className="btn-ghost" href={`mailto:${resumeData.email}`}>
                Email me
              </a>
            </div>
          </section>

          {previous && next && previous.slug !== study.slug && (
            <nav className="bb-cs-next" aria-label="Other case studies">
              <Link to={`/work/${previous.slug}`}>
                <span className="k">← Previous</span>
                <span className="nm">{previous.name}</span>
              </Link>
              <Link to={`/work/${next.slug}`}>
                <span className="k">Next →</span>
                <span className="nm">{next.name}</span>
              </Link>
            </nav>
          )}
        </div>
      </main>

      <footer className="bb-wrap bb-stamps">
        <Sky variant="foot" />
        <div className="bb-stamps-row">
          <span>Set in Inter Tight</span>
          <span>Built on Cloudflare Workers</span>
          <McpStamp />
          <span>
            © {new Date().getFullYear()} {resumeData.name}
          </span>
        </div>
      </footer>
    </div>
  );
}
