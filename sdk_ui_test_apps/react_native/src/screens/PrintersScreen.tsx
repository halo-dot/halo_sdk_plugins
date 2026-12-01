/**
 * Screen 1 — Printers. The main event: exercise the WHOLE printer surface of
 * the @halodot/halo-sdk-ui plugin against the MP5's built-in MobiPOS printer.
 *
 * No auth, no token, no init — the printer surface works without a payment
 * session (that is Phase 4). Every call routes through `run` so results and
 * errors (especially `print_error`) render to screen rather than crashing.
 *
 * API used (all verbatim from the plugin's public surface):
 *   getPrinter, scanForPrinters, getPairedPrinters, getSelectedPrinter,
 *   selectPrinter, startPrinterConnect, enablePrinterTaps, disablePrinterTaps,
 *   onPrinterConnected, isPrinterReachable, isPrinterBonded, forgetPrinter.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button, ScrollView, Text, View } from 'react-native';
import {
  DividerLine,
  FeedLine,
  type HDPrinterDevice,
  Printable,
  PrintAlign,
  type PrinterProvider,
  QrLine,
  Receipt,
  TextLine,
} from '@halodot/halo-sdk-ui';

import { deviceLabel, halo } from '../halo';
import { styles } from '../styles';
import { useStatus } from '../useStatus';

export default function PrintersScreen() {
  const { status, run } = useStatus();

  // The auto-detected provider for this device (expected 'mobiPos' on the MP5).
  const [printer, setPrinter] = useState<PrinterProvider | null>(null);
  // Results of scan / paired lookups, and the currently selected device.
  const [scanned, setScanned] = useState<HDPrinterDevice[]>([]);
  const [paired, setPaired] = useState<HDPrinterDevice[]>([]);
  const [selected, setSelected] = useState<HDPrinterDevice | null>(null);
  // The last device a tap resolved (or null for a tap that named none), the
  // tap toggle state, and the last device the connect flow landed on.
  const [tapped, setTapped] = useState<HDPrinterDevice | null>(null);
  const [tapsOn, setTapsOn] = useState<boolean>(false);
  const [connected, setConnected] = useState<HDPrinterDevice | null>(null);

  // ─── Detect on mount ──────────────────────────────────────────────────────
  const detectPrinter = useCallback(async () => {
    const provider = await run('getPrinter', () => halo.getPrinter());
    setPrinter(provider ?? null);
  }, [run]);

  useEffect(() => {
    // Register the connected-printer sink ONCE. When startPrinterConnect lands
    // on a printer, the SDK pushes it here. The shared facade keeps a single
    // subscription, so registering here (and on mount) does not stack.
    halo.onPrinterConnected(device => {
      console.log('onPrinterConnected →', device);
      setConnected(device);
    });
    // On mount: detect the printer so the MP5 shows 'mobiPos' straight away.
    detectPrinter();
  }, [detectPrinter]);

  // ─── List reads ────────────────────────────────────────────────────────────
  const scanPrinters = useCallback(async () => {
    const devices = await run('scanForPrinters', () => halo.scanForPrinters());
    setScanned(devices ?? []);
  }, [run]);

  const readPaired = useCallback(async () => {
    const devices = await run('getPairedPrinters', () =>
      halo.getPairedPrinters(),
    );
    setPaired(devices ?? []);
  }, [run]);

  const readSelected = useCallback(async () => {
    const device = await run('getSelectedPrinter', () =>
      halo.getSelectedPrinter(),
    );
    setSelected(device ?? null);
  }, [run]);

  // ─── Tap-to-connect toggle ───────────────────────────────────────────────
  const toggleTaps = useCallback(async () => {
    if (tapsOn) {
      await run('disablePrinterTaps', () => halo.disablePrinterTaps());
      setTapsOn(false);
      return;
    }
    // enablePrinterTaps returns whether this device has NFC at all; the onTap
    // sink fires per tap with the resolved device (or null).
    const hasNfc = await run('enablePrinterTaps', () =>
      halo.enablePrinterTaps(device => {
        console.log('onPrinterTapped →', device);
        setTapped(device);
      }),
    );
    setTapsOn(hasNfc ?? false);
  }, [run, tapsOn]);

  // ─── A quick smoke-test receipt (so this screen can print too) ────────────
  // PLACEHOLDER content only — no real data or secrets.
  const smokeReceipt = useCallback((): Printable => {
    return Printable.receipt(
      new Receipt([
        new TextLine('PRINTER SMOKE TEST', {
          size: 34,
          bold: true,
          align: PrintAlign.center,
        }),
        new DividerLine(),
        new TextLine('If you can read this,'),
        new TextLine('the MobiPOS printer works.'),
        new QrLine('https://docs.halodot.io'),
        new FeedLine(2),
      ]),
    );
  }, []);

  // Per-device action row: Select / Reachable? / Bonded? / Forget.
  const deviceActions = (device: HDPrinterDevice) => (
    <View key={device.address} style={styles.card}>
      <Text style={styles.line}>{deviceLabel(device)}</Text>
      <Button
        title="Select"
        onPress={async () => {
          await run('selectPrinter', () => halo.selectPrinter(device));
          setSelected(device);
        }}
      />
      <Button
        title="Reachable?"
        onPress={() =>
          run('isPrinterReachable', () => halo.isPrinterReachable(device))
        }
      />
      <Button
        title="Bonded?"
        onPress={() =>
          run('isPrinterBonded', () => halo.isPrinterBonded(device.address))
        }
      />
      <Button
        title="Forget"
        onPress={async () => {
          const ok = await run('forgetPrinter', () =>
            halo.forgetPrinter(device),
          );
          // Drop it from both lists if the unpair took.
          if (ok) {
            setScanned(prev => prev.filter(d => d.address !== device.address));
            setPaired(prev => prev.filter(d => d.address !== device.address));
          }
        }}
      />
    </View>
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.line}>Detected printer: {printer ?? 'none'}</Text>
      <Text style={styles.line}>
        Selected: {selected ? deviceLabel(selected) : 'none'}
      </Text>
      <Text style={styles.line}>
        Last tapped: {tapped ? deviceLabel(tapped) : 'none'}
      </Text>
      <Text style={styles.line}>
        Last connected: {connected ? deviceLabel(connected) : 'none'}
      </Text>
      <Text style={styles.line}>Taps: {tapsOn ? 'on' : 'off'}</Text>
      <Text style={styles.status}>Status: {status}</Text>

      <View style={styles.divider} />
      <Text style={styles.heading}>Detect &amp; list</Text>
      <Button title="Detect printer (getPrinter)" onPress={detectPrinter} />
      <Button title="Scan for printers" onPress={scanPrinters} />
      <Button title="Paired printers" onPress={readPaired} />
      <Button title="Selected printer" onPress={readSelected} />
      <Button
        title="Connect a printer"
        onPress={() =>
          run('startPrinterConnect', () => halo.startPrinterConnect())
        }
      />
      <Button
        title={tapsOn ? 'Disable taps' : 'Enable taps'}
        onPress={toggleTaps}
      />
      <Button
        title="Print smoke-test receipt"
        onPress={() => run('print', () => halo.print(smokeReceipt()))}
      />

      <View style={styles.divider} />
      <Text style={styles.heading}>Scanned devices</Text>
      {scanned.length === 0 ? (
        <Text style={styles.status}>No scanned printers yet</Text>
      ) : (
        scanned.map(deviceActions)
      )}

      <View style={styles.divider} />
      <Text style={styles.heading}>Paired devices</Text>
      {paired.length === 0 ? (
        <Text style={styles.status}>No paired printers yet</Text>
      ) : (
        paired.map(deviceActions)
      )}
    </ScrollView>
  );
}
