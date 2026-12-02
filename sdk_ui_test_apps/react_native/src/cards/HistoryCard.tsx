/** A refund is transact with refundOf, naming the charge by the haloReference its result carried. */
import type { Host } from '../useHost';
import { paymentReceipt } from '../printables';
import { Item, Note, Section, SmallActions } from '../ui';

export default function HistoryCard({ host }: { host: Host }) {
  return (
    <Section title="Transaction history" count={host.history.length}>
      {host.history.length === 0 && <Note>No charges yet.</Note>}
      {host.history.map((payment) => (
        <Item
          key={payment.id}
          title={`${payment.refund ? 'Refund' : 'Charge'} ${payment.currency} ${payment.amount ?? '(keypad)'}: ${payment.outcome}`}
          details={[payment.maskedPan, payment.haloReference].filter((d): d is string => Boolean(d))}>
          <SmallActions
            actions={[
              { title: 'Print receipt', onPress: () => host.print('the receipt', paymentReceipt(payment)) },
              ...(!payment.refund && payment.outcome === 'Approved' && payment.haloReference
                ? [{ title: 'Refund', disabled: !host.ready, onPress: () => host.refund(payment) }]
                : []),
            ]}
          />
        </Item>
      ))}
    </Section>
  );
}
