import interTightItalicWoff2 from '@fontsource-variable/inter-tight/files/inter-tight-latin-wght-italic.woff2?url';
import { Resume } from '../components/resume';
import { cloudflareContext } from '../context';
import { chatGreetingFor, derivePersona, suggestedPromptsFor } from '../lib/persona';
import { homeGraph, pageMeta } from '../lib/seo';
import type { Route } from './+types/home';

export function loader({ context, request }: Route.LoaderArgs) {
  const persona = derivePersona(request);
  return {
    chatEnabled: context.get(cloudflareContext).env.CHAT_ENABLED === 'true',
    persona,
    chatGreeting: chatGreetingFor(persona),
    suggestedPrompts: suggestedPromptsFor(persona),
  };
}

// The masthead statement's <em> is the one italic above the fold, and only on
// this page: case-study pull lines sit below it. Without the preload the italic
// is discovered only once the statement is laid out, so it swaps in a beat
// after the roman, a second visible change in the first viewport.
export const links: Route.LinksFunction = () => [
  {
    rel: 'preload',
    href: interTightItalicWoff2,
    as: 'font',
    type: 'font/woff2',
    crossOrigin: 'anonymous',
  },
];

export function meta(_: Route.MetaArgs) {
  return pageMeta({
    title: 'Blake Bauman | Enterprise content & commerce and agent infrastructure',
    description:
      'Principal Technical Architect at Adobe. Enterprise content & commerce on Adobe Commerce and AEM Edge Delivery Services, plus independent agent infrastructure: Felix, Memoturn, Fold.',
    path: '/',
    type: 'website',
    jsonLd: homeGraph(),
  });
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <Resume
      chatEnabled={loaderData.chatEnabled}
      persona={loaderData.persona}
      chatGreeting={loaderData.chatGreeting}
      suggestedPrompts={loaderData.suggestedPrompts}
    />
  );
}
