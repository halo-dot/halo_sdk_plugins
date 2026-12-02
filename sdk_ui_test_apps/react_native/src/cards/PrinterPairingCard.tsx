/**
 * Printer pairing: the SDK's own connect flow (startPrinterConnect, full
 * screen or sheet), the paired and selected printers, and per printer Select,
 * Reachable?, Bonded? and Forget. A printer the connect flow lands on arrives
 * through onPrinterConnected, which the screen registers on start.
 */
import { useState } from 'react';
import type { HDPrinterDevice } from '@halodot/halo-sdk-ui';

import { halo } from '../halo';
import { Action, Item, Note, Section, SmallActions, SubHeading } from '../ui';
import { describe, type Harness } from './types';

export default function PrinterPairingCard({
  harness,
  lastConnected,
}: {
  harness: Harness;
  lastConnected: HDPrinterDevice | null;
}) {
  const [devices, setDevices] = useState<HDPrinterDevice[]>([]);
  const [listName, setListName] = useState<string | null>(null);
  const [selected, setSelected] = useState<HDPrinterDevice | null>(null);

  const guard = (label: string, run: () => Promise<void>) => async () => {
    try {
      await run();
    } catch (error) {
      harness.report(`${label} failed: ${describe(error)}`);
    }
  };

  const connect = (presentation: 'FULL_SCREEN' | 'SHEET') =>
    guard('Connect a printer', async () => {
      await halo.startPrinterConnect({ presentation });
      harness.report('Printer connect flow opened');
    });

  const showList = (name: string, read: () => Promise<HDPrinterDevice[]>) =>
    guard(name, async () => {
      harness.report(`Reading ${name.toLowerCase()}…`);
      const found = await read();
      setDevices(found);
      setListName(name);
      harness.report(`${name}: ${found.length}`);
    });

  const readSelected = guard('Selected printer', async () => {
    const device = await halo.getSelectedPrinter();
    setSelected(device);
    harness.report(device ? `Selected: ${device.name}` : 'No printer selected');
  });

  const actionsFor = (device: HDPrinterDevice) => [
    {
      title: 'Select',
      onPress: guard('Select', async () => {
        await halo.selectPrinter(device);
        setSelected(device);
        await harness.checkPrinter();
        harness.report(`Selected ${device.name}`);
      }),
    },
    {
      title: 'Reachable?',
      onPress: guard('Reachable?', async () =>
        harness.report(`${device.name} ${(await halo.isPrinterReachable(device)) ? 'answers' : "doesn't answer"} right now`),
      ),
    },
    {
      title: 'Bonded?',
      onPress: guard('Bonded?', async () =>
        harness.report(`${device.name} is ${(await halo.isPrinterBonded(device.address)) ? '' : 'not '}bonded`),
      ),
    },
    {
      title: 'Forget',
      onPress: guard('Forget', async () => {
        const unpaired = await halo.forgetPrinter(device);
        if (unpaired) setDevices((list) => list.filter((d) => d.address !== device.address));
        await harness.checkPrinter();
        harness.report(unpaired ? `Forgot ${device.name}` : `${device.name} couldn't be unpaired`);
      }),
    },
  ];

  return (
    <Section title="Printer pairing" count={5}>
      <Note>For an external (Zebra) printer. A built-in MobiPOS printer needs none of this.</Note>
      <Action title="Connect a printer" onPress={connect('FULL_SCREEN')} />
      <Action title="Connect a printer as a sheet" onPress={connect('SHEET')} />
      <Action title="Scan for printers" onPress={showList('Scanned printers', () => halo.scanForPrinters())} />
      <Action title="Show paired printers" onPress={showList('Paired printers', () => halo.getPairedPrinters())} />
      <Action title="Show the selected printer" onPress={readSelected} />

      <Note>{`Selected: ${selected ? selected.name : 'not read yet'}`}</Note>
      <Note>{`Last connected through the SDK: ${lastConnected ? lastConnected.name : 'none'}`}</Note>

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
    </Section>
  );
}
