/**
 * Payments: everything that takes or gives back money.
 *   1. Charge on the SDK's own keypad (no amount: the merchant enters it).
 *   2. Charge any amount and currency, full screen or as a sheet.
 *   3. Refund to the card, naming the original charge's haloReference.
 *   4. Hand a scanned payment link to the SDK's own payment activity.
 * Every charge and refund lands in Transaction history.
 */
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { halo } from '../halo';
import { Action, Input, Note, Pair, Section, SubHeading } from '../ui';
import type { Harness } from './types';

const CURRENCIES = ['ZAR', 'GBP', 'EUR', 'USD'];

export default function PaymentsCard({ harness }: { harness: Harness }) {
  const [amount, setAmount] = useState('1.00');
  const [currencyIndex, setCurrencyIndex] = useState(0);
  const currency = CURRENCIES[currencyIndex] ?? 'ZAR';

  const [refundAmount, setRefundAmount] = useState('1.00');
  const [refundOf, setRefundOf] = useState('');
  const [installments, setInstallments] = useState('');

  const [link, setLink] = useState('');

  const chargeLabel = `${currency} ${amount || '0.00'}`;

  const onRefund = () => {
    if (!refundOf.trim()) {
      harness.report('Enter the haloReference of the charge to refund');
      return;
    }
    const split = Number.parseInt(installments, 10);
    harness.charge(`Refund ${currency} ${refundAmount}`, refundAmount, {
      currency,
      refundOf: refundOf.trim(),
      installments: Number.isFinite(split) && split > 0 ? split : undefined,
    });
  };

  const onPaymentLink = async () => {
    if (!link.trim()) {
      harness.report('Enter a payment link first');
      return;
    }
    const launched = await halo.payment(link.trim());
    harness.report(launched ? 'Payment link handed to the SDK' : "The SDK didn't take that payment link");
  };

  return (
    <Section title="Payments" count={4} initiallyOpen>
      {!harness.ready && <Note>Charges and refunds unlock once the Token row says Verified.</Note>}
      <SubHeading>Charge on the SDK's screen</SubHeading>
      <Note>The merchant enters the amount on the SDK's own keypad.</Note>
      <Action
        title="Charge on the SDK's keypad"
        primary
        disabled={!harness.ready}
        onPress={() => harness.charge('Charge on the keypad', null)}
      />

      <SubHeading>Charge any amount</SubHeading>
      <Note>A higher amount can cross the card's floor limit and bring up the SDK's PIN pad.</Note>
      <Pair>
        <Input style={styles.grow} placeholder="1.00" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Action
          title={currency}
          onPress={() => setCurrencyIndex((i) => (i + 1) % CURRENCIES.length)}
        />
      </Pair>
      <Action title={`Charge ${chargeLabel}`} disabled={!harness.ready} onPress={() => harness.charge(`Charge ${chargeLabel}`, amount, { currency })} />
      <Action
        title={`Charge ${chargeLabel} as a sheet`}
        disabled={!harness.ready}
        onPress={() => harness.charge(`Charge ${chargeLabel} as a sheet`, amount, { currency, presentation: 'SHEET' })}
      />

      <SubHeading>Refund to the card</SubHeading>
      <Note>
        Gives the amount back to the card that paid, naming the original charge's haloReference. Approved
        charges in Transaction history have their own Refund button.
      </Note>
      <Input placeholder="haloReference of the original charge" value={refundOf} onChangeText={setRefundOf} />
      <Pair>
        <Input style={styles.grow} placeholder="Amount" value={refundAmount} onChangeText={setRefundAmount} keyboardType="decimal-pad" />
        <Input style={styles.grow} placeholder="Installments (optional)" value={installments} onChangeText={setInstallments} keyboardType="number-pad" />
      </Pair>
      <Action title={`Refund ${currency} ${refundAmount || '0.00'}`} disabled={!harness.ready} onPress={onRefund} />

      <SubHeading>Payment link</SubHeading>
      <Note>Hands a scanned payment link to the SDK's own payment activity, as a QR scan would.</Note>
      <Input placeholder="https://… payment link" value={link} onChangeText={setLink} />
      <Action title="Open payment link" onPress={onPaymentLink} />
    </Section>
  );
}

const styles = StyleSheet.create({ grow: { flex: 1 } });
