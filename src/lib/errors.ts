import { onlineManager } from '@tanstack/react-query';

/**
 * Every error the app shows goes through here, so people read one plain
 * sentence and never a Supabase, PostgREST or network message. The raw
 * error is only ever logged.
 */
export type ErrorKind =
  | 'offline'
  | 'timeout'
  | 'auth'
  | 'permission'
  | 'notFound'
  | 'validation'
  | 'conflict'
  | 'rateLimit'
  | 'server'
  | 'unknown';

const MESSAGES: Record<ErrorKind, string> = {
  offline: "You're offline. Check your connection and try again.",
  timeout: 'The connection is too slow right now. Try again in a moment.',
  auth: 'Your session has expired. Sign in again to continue.',
  permission: "This account isn't allowed to make that change.",
  notFound: 'It may have been deleted.',
  validation: "Some details weren't accepted. Check them and try again.",
  conflict: 'That already exists.',
  rateLimit: 'Too many tries in a short time. Wait a minute and try again.',
  server: 'Our server had a problem. Try again in a moment.',
  unknown: 'Something went wrong. Try again.',
};

/** An error whose message was written for people, so it is shown as it is. */
export class FriendlyError extends Error {
  readonly kind: ErrorKind;
  constructor(message: string, kind: ErrorKind = 'validation') {
    super(message);
    this.name = 'FriendlyError';
    this.kind = kind;
  }
}

/** Supabase Auth codes worth a message of their own (sign-in, sign-up, passwords). */
const AUTH_CODES: Record<string, string> = {
  invalid_credentials: "That email and password don't match an account.",
  email_not_confirmed: 'Confirm your email address first, then sign in.',
  user_already_exists: 'An account with this email already exists. Sign in instead.',
  email_exists: 'An account with this email already exists. Sign in instead.',
  weak_password: 'Choose a longer, harder-to-guess password.',
  same_password: 'Choose a password different from your current one.',
  email_address_invalid: 'Check the email address and try again.',
  validation_failed: 'Check the email address and try again.',
  signup_disabled: "New accounts can't be created right now.",
  over_email_send_rate_limit: 'Too many emails sent. Wait a few minutes and try again.',
  user_not_found: "There's no account with that email.",
  otp_expired: 'That link has expired. Request a new one.',
};

const SESSION_CODES = new Set([
  'PGRST301',
  'PGRST302',
  'PGRST303',
  'session_expired',
  'session_not_found',
  'refresh_token_not_found',
  'refresh_token_already_used',
  'bad_jwt',
  'no_authorization',
]);

const NETWORK =
  /network request failed|failed to fetch|fetch failed|network ?error|internet connection|appears to be offline|not connected to the internet|could not connect|unable to resolve host|failed to connect|connection (was )?(lost|refused|reset|abort)|load failed|software caused connection abort|ENOTFOUND|ECONNREFUSED|EAI_AGAIN|ENETUNREACH/i;
const TIMEOUT = /timed? ?out|timeout|aborted|AbortError/i;

type Shape = {
  name?: unknown;
  message?: unknown;
  code?: unknown;
  status?: unknown;
  statusCode?: unknown;
  hint?: unknown;
  originalError?: unknown;
  context?: unknown;
};

function read(error: unknown): { name: string; message: string; code: string; status: number } {
  if (typeof error === 'string') return { name: '', message: error, code: '', status: NaN };
  if (!error || typeof error !== 'object') return { name: '', message: '', code: '', status: NaN };
  const e = error as Shape;
  // Storage wraps a failed fetch; the original says whether it was the network.
  const inner = e.originalError && typeof e.originalError === 'object' ? (e.originalError as Shape) : null;
  const message = [e.message, e.hint, inner?.message].filter((part) => typeof part === 'string' && part).join(' · ');
  // Edge Function errors keep the HTTP response in `context`.
  const response = e.context && typeof e.context === 'object' ? (e.context as { status?: unknown }) : null;
  const status = Number(e.status ?? e.statusCode ?? response?.status ?? NaN);
  return {
    name: typeof e.name === 'string' ? e.name : '',
    message,
    code: typeof e.code === 'string' ? e.code : e.code != null ? String(e.code) : '',
    status,
  };
}

/** What went wrong, as a kind and one sentence a person can act on. */
export function describeError(error: unknown): { kind: ErrorKind; message: string } {
  if (error instanceof FriendlyError) return { kind: error.kind, message: error.message };

  const { name, message, code, status } = read(error);
  // Storage puts the HTTP status in `status` and the meaningful one in `statusCode`.
  const statusCode = Number((error as Shape | null)?.statusCode ?? NaN);
  const known = (kind: ErrorKind) => ({ kind, message: MESSAGES[kind] });

  if (code && AUTH_CODES[code]) return { kind: 'validation', message: AUTH_CODES[code] };
  if (code.startsWith('over_') || status === 429 || statusCode === 429) return known('rateLimit');

  if (name === 'TimeoutError' || name === 'AbortError' || code === 'ABORT_ERR' || code === '57014' || status === 408 || status === 504) {
    return known('timeout');
  }
  // No HTTP status at all means the request never got an answer.
  const unanswered = !Number.isFinite(status) || status === 0;
  if (
    (name === 'AuthRetryableFetchError' && unanswered) ||
    name === 'FunctionsFetchError' ||
    (unanswered && NETWORK.test(message)) ||
    (unanswered && !onlineManager.isOnline())
  ) {
    return known('offline');
  }
  if (unanswered && TIMEOUT.test(message)) return known('timeout');

  if (
    SESSION_CODES.has(code) ||
    status === 401 ||
    statusCode === 401 ||
    name === 'AuthSessionMissingError' ||
    name === 'AuthInvalidJwtError' ||
    /jwt expired|invalid refresh token|auth session missing/i.test(message)
  ) {
    return known('auth');
  }
  if (code === '42501' || status === 403 || statusCode === 403 || /row-level security|permission denied/i.test(message)) {
    return known('permission');
  }
  if (code === 'PGRST116' || status === 404 || statusCode === 404 || /not found/i.test(message)) return known('notFound');
  if (code === '23505' || status === 409 || statusCode === 409 || /already exists|duplicate key/i.test(message)) return known('conflict');
  if (/^2[23]/.test(code) || status === 400 || status === 422 || statusCode === 400 || statusCode === 422) return known('validation');
  if (status >= 500 || /^PGRST00/.test(code)) return known('server');
  return known('unknown');
}

/**
 * The sentence to show: what failed, then why. `lead` names the action,
 * "Couldn't save the purchase.", so the reason reads as its explanation.
 */
export function errorMessage(error: unknown, lead?: string): string {
  const { message } = describeError(error);
  return lead ? `${lead} ${message}` : message;
}

/** Whether trying the same request again later could work: the change itself was fine. */
export function isTransient(kind: ErrorKind): boolean {
  return kind === 'offline' || kind === 'timeout' || kind === 'server' || kind === 'rateLimit';
}

/** The raw error, for whoever is debugging. Never shown in the UI. */
export function logError(context: string, error: unknown) {
  if (__DEV__) console.info(`[${context}]`, error);
}
