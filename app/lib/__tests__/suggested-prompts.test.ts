import { describe, expect, it } from 'vitest';
import { resumeData } from '@/chat/data';
import { checkTopicRelevance } from '@/chat/guardrails';
import { normalizeForMatch } from '@/lib/text';
import { DEFAULT_SUGGESTED_PROMPTS, type ReferrerSource, suggestedPromptsFor } from '../persona';

/**
 * The suggested prompts are the questions the site asks on the visitor's
 * behalf, so they are held to a stricter bar than anything a visitor types.
 *
 * "Has he worked with Cloudflare?" was one. The loop read it as an employment
 * question, filtered the role history by "Cloudflare", found no such employer,
 * and answered in production that he had not worked at Cloudflare — under a
 * page that says he builds on it. A prompt the model can read as "at <X>" is a
 * prompt that can come back as a denial whenever X is not an employer.
 */

const REFERRERS: ReferrerSource[] = ['github', 'linkedin', 'social', 'search', 'direct'];

const ALL_PROMPTS = [
  ...new Set([
    ...DEFAULT_SUGGESTED_PROMPTS,
    ...REFERRERS.flatMap(referrer =>
      suggestedPromptsFor({ referrer, device: 'desktop', returning: false })
    ),
  ]),
];

const EMPLOYERS = resumeData.experience.map(exp => normalizeForMatch(exp.company));

function isEmployer(name: string): boolean {
  const needle = normalizeForMatch(name);
  return EMPLOYERS.some(employer => employer.includes(needle));
}

// Employment phrasings, capturing the proper noun they attach to.
const EMPLOYMENT_PHRASES = [
  /\bworked (?:with|for|at) ([A-Z][\w.]*)/,
  /\bwork(?:s|ed)? at ([A-Z][\w.]*)/,
  /\b(?:ship|do|build|lead)\w* at ([A-Z][\w.]*)/,
  /\bat ([A-Z][\w.]*)\?$/,
];

describe('suggested prompts', () => {
  it.each(ALL_PROMPTS)('"%s" passes the topic guardrail', prompt => {
    expect(checkTopicRelevance(prompt)).toBeNull();
  });

  it.each(ALL_PROMPTS)('"%s" only asks about employment at a real employer', prompt => {
    for (const pattern of EMPLOYMENT_PHRASES) {
      const match = prompt.match(pattern);
      if (match?.[1]) expect(isEmployer(match[1]), `${match[1]} is not an employer`).toBe(true);
    }
  });

  it('would have caught the prompt that shipped', () => {
    const shipped = 'Has he worked with Cloudflare?';
    const match = shipped.match(EMPLOYMENT_PHRASES[0] as RegExp);
    expect(match?.[1]).toBe('Cloudflare');
    expect(isEmployer('Cloudflare')).toBe(false);
  });
});
