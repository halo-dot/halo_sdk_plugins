/**
 * Transaction history: every charge and refund taken this session, each with
 * Print receipt (a structured Receipt with a Code 128 barcode) and, for an
 * approved charge, Refund (transact with `refundOf` its `haloReference`).
 *
 * Until a real charge exists, clearly fake sample transactions stand in, so
 * the receipt printing can be tried without taking a payment.
 */
import {
  BarcodeLine,
  DividerLine,
  FeedLine,
  PrintAlign,
  Printable,
  Receipt,
  TextLine,
} from '@halodot/halo-sdk-ui';

import { Item, Note, Section, SmallActions } from '../ui';
import type { Harness, HistoryEntry } from './types';

interface Row {
  key: string;
  title: string;
  amount: string;
  currency: string;
  maskedPan: string;
  reference: string;
  authCode: string;
  when: string;
  haloReference?: string;
  sample: boolean;
}

// Placeholder data only: dummy PANs, references and auth codes.
const SAMPLES: Row[] = [
  { amount: '25.00', maskedPan: '**** 0000', reference: 'DEMO-REF-0001', authCode: 'AUTH00', when: '2026-01-01 09:15' },
  { amount: '149.99', maskedPan: '**** 0001', reference: 'DEMO-REF-0002', authCode: 'AUTH01', when: '202-01-01 12:40' },
  { amount: '7.50', maskedPan: '**** 0002', reference: 'DEMO-REF-0003', authCode: 'AUTH02', when: '2026-01-02 16:05' },
].map((s) => ({ ...s, key: s.reference, title: `Sample: ZAR ${s.amount}`, currency: 'ZAR', sample: true }));

const toRow = (entry: HistoryEntry): Row => {
  const r = entry.result;
  const outcome = r.resultType ?? 'No card read';
  return {
    key: entry.id,
    title: `${entry.refund ? 'Refund' : 'Charge'} ${entry.currency} ${entry.amount ?? '(keypad)'}: ${outcome}`,
    amount: entry.amount ?? '—',
    currency: entry.currency,
    maskedPan: r.maskedPan ?? '—',
    reference: r.reference ?? '—',
    authCode: r.authCode ?? '—',
    when: r.date && r.time ? `${r.date} ${r.time}` : entry.at.toLocaleString(),
    haloReference: !entry.refund && r.resultType === 'Approved' ? r.haloReference ?? undefined : undefined,
    sample: false,
  };
};

const receiptFor = (row: Row): Printable =>
  Printable.receipt(
    new Receipt([
      new TextLine(row.sample ? 'Demo Merchant (sample)' : 'Halo Dot', {
        size: 34,
        bold: true,
        align: PrintAlign.center,
      }),
      new DividerLine(),
      new TextLine(`Amount:  ${row.currency} ${row.amount}`),
      new TextLine(`Card:    ${row.maskedPan}`),
      new TextLine(`Auth:    ${row.authCode}`),
      new TextLine(`Ref:     ${row.reference}`),
      new TextLine(`Date:    ${row.when}`),
      new DividerLine({ label: 'THANK YOU', fill: '=' }),
      new BarcodeLine(row.reference, { symbology: 'code128', showText: true }),
      new FeedLine(2),
    ]),
  );

export default function HistoryCard({ harness, history }: { harness: Harness; history: HistoryEntry[] }) {
  const rows = history.length > 0 ? [...history].reverse().map(toRow) : SAMPLES;
  return (
    <Section title="Transaction history" count={rows.length}>
      <Note>
        {history.length > 0
          ? 'Charges and refunds from this session, newest first.'
          : 'No charges yet, so these are fake samples to print from.'}
      </Note>
      {rows.map((row) => (
        <Item
          key={row.key}
          title={row.title}
          details={[`${row.maskedPan} · ${row.reference}`, row.when]}>
          <SmallActions
            actions={[
              { title: 'Print receipt', onPress: () => harness.print(`the receipt for ${row.reference}`, receiptFor(row)) },
              ...(row.haloReference
                ? [
                    {
                      title: 'Refund',
                      disabled: !harness.ready,
                      onPress: () =>
                        harness.charge(`Refund ${row.currency} ${row.amount}`, row.amount, {
                          currency: row.currency,
                          refundOf: row.haloReference,
                        }),
                    },
                  ]
                : []),
            ]}
          />
        </Item>
      ))}
    </Section>
  );
}
