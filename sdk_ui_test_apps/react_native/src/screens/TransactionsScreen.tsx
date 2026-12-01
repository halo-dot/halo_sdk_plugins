/**
 * Screen 2 — Transaction history → Print. The halo_verse-shaped flow: a list of
 * past transactions, each with a "Print receipt" button that builds a STRUCTURED
 * {@link Receipt} with the typed line model and prints it on the MobiPOS printer.
 *
 * The transactions are a hard-coded array of CLEARLY FAKE placeholder data — no
 * real PII, no real PANs, no secrets. The masked PANs, references and auth codes
 * are obvious dummies.
 *
 * Demonstrates the printable surface:
 *   - Printable.receipt(...) with TextLine (title + rows), DividerLine,
 *     BarcodeLine (code128, the reference) and FeedLine.
 *   - Printable.text(...) plain-text print.
 *   - Printable.html(...) device-rendered HTML.
 * Every print routes through `run`, so a `print_error` (no paper / offline)
 * surfaces in the status line instead of crashing.
 */
import { Button, ScrollView, Text, View } from 'react-native';
import {
  BarcodeLine,
  DividerLine,
  FeedLine,
  Printable,
  PrintAlign,
  Receipt,
  TextLine,
} from '@halodot/halo-sdk-ui';

import { halo } from '../halo';
import { styles } from '../styles';
import { useStatus } from '../useStatus';

/** A fake past transaction. PLACEHOLDER data only — nothing real here. */
interface MockTransaction {
  amount: string; // decimal string, e.g. '25.00'
  currency: string;
  maskedPan: string; // obvious dummy, never a real PAN
  reference: string; // used as the receipt barcode value
  authCode: string;
  dateTime: string;
}

// Clearly-fake sample history. The PANs are all 0000-masked dummies and the
// references/auth codes are obvious placeholders — safe to commit.
const MOCK_TRANSACTIONS: MockTransaction[] = [
  {
    amount: '25.00',
    currency: 'ZAR',
    maskedPan: '**** **** **** 0000',
    reference: 'DEMO-REF-0001',
    authCode: 'AUTH00',
    dateTime: '2024-01-01 09:15',
  },
  {
    amount: '149.99',
    currency: 'ZAR',
    maskedPan: '**** **** **** 0001',
    reference: 'DEMO-REF-0002',
    authCode: 'AUTH01',
    dateTime: '2024-01-01 12:40',
  },
  {
    amount: '7.50',
    currency: 'ZAR',
    maskedPan: '**** **** **** 0002',
    reference: 'DEMO-REF-0003',
    authCode: 'AUTH02',
    dateTime: '2024-01-02 16:05',
  },
];

// A fixed demo merchant name for the receipt header — not real.
const DEMO_MERCHANT = 'Demo Merchant (placeholder)';

/**
 * Builds a structured receipt for a transaction, exercising the typed line
 * model: a larger bold centred title, a divider, several rows (merchant,
 * amount, card, auth, date), a code128 barcode of the reference, and a trailing
 * feed so the slip clears the cutter.
 */
function buildReceipt(txn: MockTransaction): Printable {
  return Printable.receipt(
    new Receipt([
      new TextLine(DEMO_MERCHANT, {
        size: 34,
        bold: true,
        align: PrintAlign.center,
      }),
      new DividerLine(),
      new TextLine(`Amount:  ${txn.currency} ${txn.amount}`),
      new TextLine(`Card:    ${txn.maskedPan}`),
      new TextLine(`Auth:    ${txn.authCode}`),
      new TextLine(`Ref:     ${txn.reference}`),
      new TextLine(`Date:    ${txn.dateTime}`),
      new DividerLine({ label: 'THANK YOU', fill: '=' }),
      // The transaction barcode at the foot — code128 is the till default; show
      // the human-readable value below the bars like a printed slip.
      new BarcodeLine(txn.reference, { symbology: 'code128', showText: true }),
      new FeedLine(2),
    ]),
  );
}

export default function TransactionsScreen() {
  const { status, run } = useStatus();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.line}>Transaction history (mock)</Text>
      <Text style={styles.status}>
        Placeholder data only — tap &quot;Print receipt&quot; to print a
        structured slip on the MobiPOS printer.
      </Text>
      <Text style={styles.status}>Status: {status}</Text>

      <View style={styles.divider} />
      {MOCK_TRANSACTIONS.map(txn => (
        <View key={txn.reference} style={styles.card}>
          <Text style={styles.line}>
            {txn.currency} {txn.amount}
          </Text>
          <Text style={styles.status}>
            {txn.maskedPan} · {txn.reference}
          </Text>
          <Text style={styles.status}>{txn.dateTime}</Text>
          <Button
            title="Print receipt"
            onPress={() =>
              run('print(receipt)', () => halo.print(buildReceipt(txn)))
            }
          />
        </View>
      ))}

      <View style={styles.divider} />
      <Text style={styles.heading}>Other printable kinds</Text>
      <Button
        title="Print plain text"
        onPress={() =>
          run('print(text)', () =>
            halo.print(
              Printable.text('Plain text print from haloRnHost (placeholder)', {
                center: true,
              }),
            ),
          )
        }
      />
      <Button
        title="Print raw HTML"
        onPress={() =>
          run('print(html)', () =>
            halo.print(
              Printable.html(
                // Keep HTML simple — how much the hardware understands is the
                // device's business. PLACEHOLDER content.
                '<h3 style="text-align:center">HTML receipt</h3>' +
                  '<p>Rendered by the device (placeholder).</p>',
              ),
            ),
          )
        }
      />
    </ScrollView>
  );
}
