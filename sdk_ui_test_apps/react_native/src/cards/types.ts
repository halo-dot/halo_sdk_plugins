import type { Printable, TransactResult } from '@halodot/halo-sdk-ui';

export interface Harness {
  /** Shows a line in the banner under the status card. */
  report: (message: string) => void;
  /** True once the SDK has accepted a token: charges and refunds are allowed. */
  ready: boolean;
  /** Runs one charge (or refund), records it in the history, and reports it. */
  charge: (label: string, amount: string | null, options?: ChargeOptions) => Promise<void>;
  /** Prints, refusing with a clear message when no printer was found. */
  print: (label: string, printable: Printable) => Promise<void>;
  /** Re-reads the printer for the status card. */
  checkPrinter: () => Promise<void>;
  /** Re-reads SDK version, NFC and installation id for the status card. */
  refreshStatus: () => Promise<void>;
}

export interface ChargeOptions {
  currency?: string;
  presentation?: 'SHEET';
  /** The `haloReference` of the charge to give back: makes this a refund. */
  refundOf?: string;
  installments?: number;
}

/** One charge or refund taken this session. */
export interface HistoryEntry {
  id: string;
  label: string;
  amount: string | null;
  currency: string;
  refund: boolean;
  at: Date;
  result: TransactResult;
}

/** The code and message a rejected plugin call carries. */
export const describe = (error: unknown): string => {
  const { code, message } = error as { code?: string; message?: string };
  return code ? `${code}: ${message ?? ''}` : String(message ?? error);
};
