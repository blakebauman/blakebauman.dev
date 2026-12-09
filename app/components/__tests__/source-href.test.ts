import { describe, expect, it } from 'vitest';
import { CASE_STUDIES } from '@/content/case-studies';
import { sourceHref } from '../source-href';

describe('sourceHref', () => {
  it('sends a case-study project to its case study, whichever label cites it', () => {
    expect(sourceHref({ label: 'Projects', title: 'felix' })).toBe('/work/felix');
    expect(sourceHref({ label: 'Case study', title: 'fold' })).toBe('/work/fold');
  });

  it('knows every case study the site has', () => {
    for (const study of CASE_STUDIES) {
      expect(sourceHref({ label: 'Projects', title: study.slug })).toBe(`/work/${study.slug}`);
    }
  });

  it('sends any other project to its repository or site', () => {
    expect(sourceHref({ label: 'Projects', title: 'skillist' })).toMatch(/^https:\/\//);
  });

  it('sends a role or the award to the roles section', () => {
    expect(sourceHref({ label: 'Relevant Experience', title: 'Adobe' })).toBe('/#record');
    expect(sourceHref({ label: 'Recognition', title: 'anything' })).toBe('/#record');
  });

  it('leaves a source with no page of its own as plain text', () => {
    expect(sourceHref({ label: 'Additional Background', title: 'Cloudflare platform depth' })).toBe(
      null
    );
    expect(sourceHref({ label: 'Projects', title: 'not-a-project' })).toBe(null);
  });
});
