/**
 * The ways to take a payment with the plugin:
 *   - transact with no amount: the SDK's keypad screen takes the amount, then the card tap.
 *   - transact with your own amount: straight to the SDK's card tap, full screen or as a sheet.
 *   - transact with refundOf: see Transaction history.
 *   - payment(url): hands a payment link to the SDK's own payment activity.
 */
import { useState } from 'react';

import type { Host } from '../useHost';
import { Action, Input, Note, Section, SubHeading } from '../ui';

export default function PaymentsCard({ host }: { host: Host }) {
  const [amount, setAmount] = useState('1.00');
  const [link, setLink] = useState('');
  const valid = Number(amount) > 0;
  const label = valid ? amount.trim() : '0.00';

  return (
    <Section title="Payments" count={4} initiallyOpen>
      {!host.ready && <Note>Unlocks once the token is verified.</Note>}
      <Action title="Charge on the SDK's keypad" primary disabled={!host.ready} onPress={() => host.charge(null)} />

      <SubHeading>Your own amount</SubHeading>
      <Input placeholder="1.00" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <Action title={`Charge ${label}`} disabled={!host.ready || !valid} onPress={() => host.charge(amount.trim())} />
      <Action
        title={`Charge ${label} as a sheet`}
        disabled={!host.ready || !valid}
        onPress={() => host.charge(amount.trim(), { presentation: 'SHEET' })}
      />

      <SubHeading>Payment link</SubHeading>
      <Input placeholder="https://… payment link" value={link} onChangeText={setLink} />
      <Action title="Open payment link" onPress={() => host.openPaymentLink(link)} />
    </Section>
  );
}
