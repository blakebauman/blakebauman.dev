import { createContext } from 'react-router';
import type { Env } from './types';

/** The Worker's bindings and execution context, set per request in workers/app.ts. */
export const cloudflareContext = createContext<{ env: Env; ctx: ExecutionContext }>();
