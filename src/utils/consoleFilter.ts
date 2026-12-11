const CONSOLE_FILTER_MARKER = Symbol.for('webtechnoz.consoleErrorFilterInstalled');

type PatchedConsoleError = typeof console.error & {
  [CONSOLE_FILTER_MARKER]?: boolean;
};

const FIRESTORE_OFFLINE_PATTERNS = [
  '@firebase/firestore',
  'Could not reach Cloud Firestore backend',
  'token-service',
  'securetoken.googleapis.com',
  'Failed to get document because the client is offline',
];

const VITE_HMR_NOISE_PATTERNS = [
  'failed to connect to websocket',
  'WebSocket closed without opened',
];

/**
 * Safely converts any console argument into a searchable string without throwing
 * on circular references, BigInt values, Symbols, or objects with throwing getters.
 */
export function safeSerializeConsoleArg(arg: unknown): string {
  if (typeof arg === 'string') return arg;
  if (arg === null || arg === undefined) return '';
  if (arg instanceof Error) {
    return `${arg.name}: ${arg.message}`;
  }
  if (typeof arg === 'number' || typeof arg === 'boolean' || typeof arg === 'bigint' || typeof arg === 'symbol') {
    return String(arg);
  }

  try {
    const maybeMessage = (arg as { message?: unknown })?.message;
    if (typeof maybeMessage === 'string' && maybeMessage.length > 0) {
      return maybeMessage;
    }
  } catch {
    // Ignore throwing getters
  }

  try {
    const seen = new WeakSet<object>();
    const serialized = JSON.stringify(arg, (_key, value) => {
      if (typeof value === 'bigint') {
        return value.toString();
      }
      if (typeof value === 'object' && value !== null) {
        if (seen.has(value)) {
          return '[Circular]';
        }
        seen.add(value);
      }
      return value;
    });
    if (typeof serialized === 'string') {
      return serialized;
    }
  } catch {
    // Fall through to safe string coercion
  }

  try {
    return String(arg);
  } catch {
    return '[Unserializable Object]';
  }
}

/**
 * Idempotently installs a safe console.error filter that:
 * 1. Redirects Firestore offline reachability notices to console.warn.
 * 2. Suppresses dev-only Vite HMR websocket noise in cloud iframe previews.
 * 3. Handles circular references and unserializable arguments without throwing.
 */
export function installConsoleErrorFilter(): void {
  if (typeof console === 'undefined' || typeof console.error !== 'function') {
    return;
  }

  const currentConsoleError = console.error as PatchedConsoleError;
  if (currentConsoleError[CONSOLE_FILTER_MARKER]) {
    return;
  }

  const originalConsoleError = console.error.bind(console);

  const filteredConsoleError: PatchedConsoleError = (...args: unknown[]) => {
    let combined = '';
    try {
      combined = args.map(safeSerializeConsoleArg).join(' ');
    } catch {
      combined = '';
    }

    if (FIRESTORE_OFFLINE_PATTERNS.some((pattern) => combined.includes(pattern))) {
      console.warn('[Firestore Offline Notice]', ...args);
      return;
    }

    if (VITE_HMR_NOISE_PATTERNS.some((pattern) => combined.includes(pattern))) {
      return;
    }

    originalConsoleError(...args);
  };

  filteredConsoleError[CONSOLE_FILTER_MARKER] = true;
  console.error = filteredConsoleError;
}
