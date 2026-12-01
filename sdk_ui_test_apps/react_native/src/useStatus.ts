/**
 * The `run(label, call)` status-logging helper from the plugin's example
 * `App.tsx`, lifted into a reusable hook so all three screens share one
 * pattern.
 *
 * Every plugin call on every screen goes through `run`: it sets a "running"
 * status, awaits the call, and on success stringifies the result into the
 * status line; on failure it CATCHES the rejection and shows it rather than
 * letting a rejected promise crash the app. This is exactly how a `print_error`
 * (no paper / offline printer) surfaces cleanly on screen.
 */
import { useCallback, useState } from 'react';

export interface Status {
  /** The latest status/log text to render. */
  status: string;
  /**
   * Run a labelled async plugin call. Resolves to the call's value on success,
   * or `undefined` if it threw (the error is caught and shown, not rethrown).
   */
  run: <T>(label: string, call: () => Promise<T>) => Promise<T | undefined>;
}

export function useStatus(): Status {
  const [status, setStatus] = useState<string>('idle');

  const run = useCallback(
    async <T>(label: string, call: () => Promise<T>): Promise<T | undefined> => {
      setStatus(`${label}…`);
      try {
        const value = await call();
        // Developer harness: log the raw value too, so it is visible in logcat
        // (ReactNativeJS) alongside the on-screen status line.
        console.log(`${label} →`, value);
        setStatus(
          `${label}: ${JSON.stringify(value)} @ ${new Date().toLocaleTimeString()}`,
        );
        return value;
      } catch (error) {
        // Catch EVERY rejection — especially the printer's `print_error` — so a
        // hardware fault shows in the status line instead of crashing the app.
        console.warn(`${label} failed`, error);
        setStatus(`${label} error: ${String(error)}`);
        return undefined;
      }
    },
    [],
  );

  return { status, run };
}
