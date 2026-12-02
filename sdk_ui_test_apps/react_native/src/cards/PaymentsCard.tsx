/**
 * The ways to take a payment with the plugin:
 *   - transact with no amount: the SDK's keypad screen takes the amount, then the card tap.
 *   - transact with your own amount: straight to the SDK's card tap, full screen or as a sheet.
 *   - transact with refundOf: see Transaction history.
 *   - payment(url): hands a payment link to the SDK's own payment activity.
 */
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import type { Host } from '../useHost';
import { Action, Input, Note, Pair, Section, SubHeading } from '../ui';

const CURRENCIES = ['ZAR', 'GBP', 'EUR', 'USD'];

export default function PaymentsCard({ host }: { host: Host }) {
  const [amount, setAmount] = useState('1.00');
  const [currencyIndex, setCurrencyIndex] = useState(0);
  const [link, setLink] = useState('');
  const currency = CURRENCIES[currencyIndex] ?? 'ZAR';
  const valid = Number(amount) > 0;
  const label = `${currency} ${valid ? amount.trim() : '0.00'}`;

  return (
    <Section title="Payments" count={4} initiallyOpen>
      {!host.ready && <Note>Unlocks once the token is verified.</Note>}
      <Action
        title="Charge on the SDK's keypad"
        primary
        disabled={!host.ready}
        onPress={() => host.charge(null, { currency })}
      />

      <SubHeading>Your own amount</SubHeading>
      <Pair>
        <Input style={styles.grow} placeholder="1.00" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Action title={currency} onPress={() => setCurrencyIndex((i) => (i + 1) % CURRENCIES.length)} />
      </Pair>
      <Action title={`Charge ${label}`} disabled={!host.ready || !valid} onPress={() => host.charge(amount.trim(), { currency })} />
      <Action
        title={`Charge ${label} as a sheet`}
        disabled={!host.ready || !valid}
        onPress={() => host.charge(amount.trim(), { currency, presentation: 'SHEET' })}
      />

      <SubHeading>Payment link</SubHeading>
      <Input placeholder="https://… payment link" value={link} onChangeText={setLink} />
      <Action title="Open payment link" onPress={() => host.openPaymentLink(link)} />
    </Section>
  );
}

const styles = StyleSheet.create({ grow: { flex: 1 } });
