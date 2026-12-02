/**
 * Receipts: which receipt actions the SDK's result screen offers
 * (setReceiptOptions, which can only narrow what the brand allows), and the
 * host receipt provider (onReceiptRequest), which hands the SDK a till slip to
 * print on its own result screen for an approved charge.
 */
import { Note, Section, SmallActions, SubHeading } from '../ui';
import { halo } from '../halo';
import type { Harness } from './types';

type Choice = { title: string; value: boolean | null };
const CHOICES: Choice[] = [
  { title: 'On', value: true },
  { title: 'Off', value: false },
  { title: 'Follow the brand', value: null },
];

export default function ReceiptsCard({
  harness,
  hostReceipt,
  setHostReceipt,
  lastTender,
}: {
  harness: Harness;
  hostReceipt: boolean;
  setHostReceipt: (on: boolean) => void;
  lastTender: string | null;
}) {
  const setOption = (option: 'share' | 'print', choice: Choice) => async () => {
    await halo.setReceiptOptions({ [option]: choice.value });
    harness.report(`Result screen ${option}: ${choice.title.toLowerCase()}`);
  };

  return (
    <Section title="Receipts" count={7}>
      <SubHeading>Result screen: Share</SubHeading>
      <SmallActions actions={CHOICES.map((c) => ({ title: c.title, onPress: setOption('share', c) }))} />
      <SubHeading>Result screen: Print</SubHeading>
      <SmallActions actions={CHOICES.map((c) => ({ title: c.title, onPress: setOption('print', c) }))} />
      <Note>These can only narrow what the brand file allows, never switch on what it turned off.</Note>

      <SubHeading>Host receipt</SubHeading>
      <Note>
        {hostReceipt
          ? 'On: an approved charge prints a test till slip from this app on the SDK result screen.'
          : "Off: the SDK prints its own record of the charge."}
      </Note>
      {lastTender !== null && <Note>{`Last asked for, with: ${lastTender}`}</Note>}
      <SmallActions
        actions={[
          {
            title: hostReceipt ? 'Turn host receipt off' : 'Turn host receipt on',
            onPress: () => {
              setHostReceipt(!hostReceipt);
              harness.report(hostReceipt ? 'Host receipt off' : 'Host receipt on: see the next approved charge');
            },
          },
        ]}
      />
    </Section>
  );
}
