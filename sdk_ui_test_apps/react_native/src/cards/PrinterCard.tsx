/**
 * A MobiPOS's built-in printer needs no setup: getPrinter finds it. A Zebra is
 * connected through the SDK's own flow, found by a scan, or selected by an NFC
 * tap.
 */
import { useState } from 'react';
import type { HDPrinterDevice } from '@halodot/halo-sdk-ui';

import { halo } from '../halo';
import * as printables from '../printables';
import type { Host } from '../useHost';
import { Action, Item, Note, Section, SmallActions, SubHeading } from '../ui';

export default function PrinterCard({ host }: { host: Host }) {
  const [devices, setDevices] = useState<HDPrinterDevice[]>([]);
  const [listName, setListName] = useState<string | null>(null);

  const show = (name: string, read: () => Promise<HDPrinterDevice[]>) =>
    host.run(name, async () => {
      const found = await read();
      setDevices(found);
      setListName(name);
      host.report(`${name}: ${found.length}`);
    });

  const ask = (label: string, question: () => Promise<string>) =>
    host.run(label, async () => host.report(await question()));

  const actionsFor = (device: HDPrinterDevice) => [
    { title: 'Select', onPress: () => host.selectPrinter(device) },
    {
      title: 'Reachable?',
      onPress: () =>
        ask('Reachable?', async () =>
          `${device.name} ${(await halo.isPrinterReachable(device)) ? 'answers' : "doesn't answer"}`,
        ),
    },
    {
      title: 'Bonded?',
      onPress: () =>
        ask('Bonded?', async () => `${device.name} is ${(await halo.isPrinterBonded(device.address)) ? '' : 'not '}bonded`),
    },
    {
      title: 'Forget',
      onPress: () =>
        ask('Forget', async () => {
          const done = await halo.forgetPrinter(device);
          if (done) setDevices((list) => list.filter((d) => d.address !== device.address));
          await host.checkPrinter();
          return done ? `Forgot ${device.name}` : `${device.name} couldn't be unpaired`;
        }),
    },
  ];

  return (
    <Section title="Printer" count={10}>
      <Action
        title="Check for a printer"
        onPress={() => host.run('Check', async () => { await host.checkPrinter(); host.report('Printer checked'); })}
      />

      <SubHeading>Zebra</SubHeading>
      <Action title="Connect a Zebra printer" onPress={() => host.connectPrinter('FULL_SCREEN')} />
      <Action title="Connect a Zebra printer as a sheet" onPress={() => host.connectPrinter('SHEET')} />
      <Action title="Scan for printers" onPress={() => show('Scanned printers', () => halo.scanForPrinters())} />
      <Action title="Show paired printers" onPress={() => show('Paired printers', () => halo.getPairedPrinters())} />
      <Action
        title={host.nfcListening ? 'Stop listening for printer taps' : 'Listen for printer taps'}
        onPress={host.togglePrinterTaps}
      />
      <Action
        title="Show the selected printer"
        onPress={() =>
          ask('Selected printer', async () => {
            const device = await halo.getSelectedPrinter();
            return device ? `Selected: ${device.name}` : 'No printer selected';
          })
        }
      />

      {listName !== null && (
        <>
          <SubHeading>{listName}</SubHeading>
          {devices.length === 0 && <Note>None.</Note>}
          {devices.map((device) => (
            <Item key={device.address} title={device.name} details={[`${device.provider} · ${device.address}`]}>
              <SmallActions actions={actionsFor(device)} />
            </Item>
          ))}
        </>
      )}

      <SubHeading>Print</SubHeading>
      <SmallActions
        actions={[
          { title: 'Receipt', onPress: () => host.print('a receipt', printables.receipt()) },
          { title: 'Text', onPress: () => host.print('a line of text', printables.lineOfText()) },
          { title: 'HTML', onPress: () => host.print('HTML', printables.html()) },
          { title: 'Every line kind', onPress: () => host.print('every line kind', printables.everyLineKind()) },
          { title: 'Till slip', onPress: () => host.print('a till slip', printables.tillSlip()) },
        ]}
      />
    </Section>
  );
}
