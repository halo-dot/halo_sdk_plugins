/**
 * haloRnHost — a test app for the @halodot/halo-sdk-ui React Native plugin.
 *
 * Every call the plugin offers, on one screen: a status card, a banner that
 * says what the last action did, and collapsible Token, Payments, Device and
 * settings, Printer and Sample till slips cards.
 *
 * Below those, "More from the plugin" cards show the rest of it:
 * transaction history with receipts and refunds, theme and language, receipt options and the host receipt
 * provider, printer pairing, every print format, and the camera.
 *
 * The Token card offers three ways to get the SDK a token:
 *   A. Sign it on the device from dev-token/ (src/devToken.ts). The main one.
 *   B. Log in with a Go QA merchant username and PIN (src/auth.ts).
 *   C. Paste a token from the portal or your own backend.
 * When Method A's files are bundled, the app brings the SDK up with it on
 * start; otherwise the banner asks you to pick a method.
 *
 * Android only.
 */
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  DividerLine,
  FeedLine,
  PrintAlign,
  Printable,
  QrLine,
  Receipt,
  TextLine,
  type HDPrinterDevice,
} from '@halodot/halo-sdk-ui';

import * as auth from './src/auth';
import AppearanceCard from './src/cards/AppearanceCard';
import HistoryCard from './src/cards/HistoryCard';
import PaymentsCard from './src/cards/PaymentsCard';
import PrinterPairingCard from './src/cards/PrinterPairingCard';
import PrintFormatsCard from './src/cards/PrintFormatsCard';
import ReceiptsCard from './src/cards/ReceiptsCard';
import SdkCameraCard from './src/cards/SdkCameraCard';
import { describe, type ChargeOptions, type Harness, type HistoryEntry } from './src/cards/types';
import * as devToken from './src/devToken';
import { halo } from './src/halo';
import { example1, example2 } from './src/sampleReceipts';
import {
  Action,
  Banner,
  Card,
  ERROR,
  Input,
  Note,
  palette,
  Section,
  StatusRow,
  SubHeading,
  SUCCESS,
  ThemeContext,
  Title,
  WARNING,
} from './src/ui';

/** Where the SDK's token comes from: Method A, B or C. */
type TokenMode = 'login' | 'paste' | 'signed';

/** How each method reads in the status card's Token row. */
const TOKEN_MODE_LABEL: Record<TokenMode, string> = {
  signed: 'signed on device',
  login: 'logged in',
  paste: 'provided',
};

/** The status card's Token row: whether the SDK has accepted a token yet. */
interface TokenState {
  label: string;
  color?: string;
}


function MainScreen() {
  const theme = useContext(ThemeContext);
  const [sdkVersion, setSdkVersion] = useState('Unknown');
  const [nfc, setNfc] = useState<boolean | null>(null);
  const [installationId, setInstallationId] = useState('Not registered');
  const [lastOutcome, setLastOutcome] = useState<string | null>(null);
  const [printerStatus, setPrinterStatus] = useState('Not checked');
  const [action, setAction] = useState('Bringing the SDK up…');

  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [pastedJwt, setPastedJwt] = useState('');

  const [token, setToken] = useState<TokenState>({ label: 'No token', color: WARNING });
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const markReady = useCallback((on: boolean) => {
    readyRef.current = on;
    setReady(on);
  }, []);
  const [nfcListening, setNfcListening] = useState(false);
  const hasPrinter = useRef(false);

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [lastConnected, setLastConnected] = useState<HDPrinterDevice | null>(null);
  const [hostReceipt, setHostReceiptState] = useState(false);
  const hostReceiptOn = useRef(false);
  const setHostReceipt = useCallback((on: boolean) => {
    hostReceiptOn.current = on;
    setHostReceiptState(on);
  }, []);
  const [lastTender, setLastTender] = useState<string | null>(null);

  // ─── Token ─────────────────────────────────────────────────────────────

  // One provider, registered once, that reads whichever method was picked last.
  const tokenMode = useRef<TokenMode>('signed');
  const providerRegistered = useRef(false);
  const selectToken = useCallback((mode: TokenMode) => {
    tokenMode.current = mode;
    if (providerRegistered.current) return;
    providerRegistered.current = true;
    halo.onTokenRequest(() => {
      switch (tokenMode.current) {
        case 'login':
          return auth.freshJwt();
        case 'paste':
          return auth.providedTokenProvider();
        default:
          return devToken.signedJwt();
      }
    });
  }, []);

  const refreshInstallation = useCallback(async () => {
    setInstallationId((await halo.deviceInstallationId()) ?? 'Not registered');
  }, []);

  const refreshStatus = useCallback(async () => {
    setSdkVersion((await halo.sdkInfo()) ?? 'Unknown');
    setNfc(await halo.nfc());
    await refreshInstallation();
  }, [refreshInstallation]);

  const checkPrinter = useCallback(async () => {
    try {
      const printer = await halo.getPrinter();
      hasPrinter.current = printer !== null;
      setPrinterStatus(printer === null ? 'None found' : `Ready (${printer})`);
    } catch (error) {
      hasPrinter.current = false;
      setPrinterStatus(describe(error));
    }
  }, []);

  /** Registers the token provider for `mode`, then brings the SDK up. */
  const bringUp = useCallback(
    async (mode: TokenMode) => {
      selectToken(mode);
      setAction('Bringing the SDK up…');
      setToken({ label: 'Checking…' });
      markReady(false);
      try {
        const init = await halo.init();
        if (init.resultType === 'Initialized') {
          setToken({ label: `Verified (${TOKEN_MODE_LABEL[mode]})`, color: SUCCESS });
          markReady(true);
          setAction('SDK ready: you can take a payment now');
        } else {
          setToken({ label: 'Not verified', color: ERROR });
          const reason = `${init.errorTitle ?? init.errorCode}. ${init.errorMessage ?? ''}`.trim();
          const kernelDown = /not\s*initiali[sz]ed/i.test(`${init.errorCode} ${init.errorMessage}`);
          const noNfc =
            kernelDown && (await halo.nfc()) === null
              ? " This device has no NFC, so the payment kernel can't start: use an NFC phone."
              : '';
          setAction(`SDK not ready: ${reason.replace(/[.\s]*$/, '.')}${noNfc}`);
        }
      } catch (error) {
        setToken({ label: 'Not verified', color: ERROR });
        setAction(`SDK not ready: ${describe(error)}`);
      }
      await refreshInstallation();
    },
    [selectToken, refreshInstallation, markReady],
  );

  const onLogIn = useCallback(async () => {
    setAction('Logging in…');
    try {
      await auth.login(username, pin);
    } catch (error) {
      setAction(describe(error));
      return;
    }
    await bringUp('login');
  }, [username, pin, bringUp]);

  const onUsePastedToken = useCallback(async () => {
    if (!pastedJwt.trim()) {
      setAction('Paste a token first');
      return;
    }
    auth.setProvidedJwt(pastedJwt);
    await bringUp('paste');
  }, [pastedJwt, bringUp]);

  const onSignAndUse = useCallback(async () => {
    try {
      devToken.clear();
      await devToken.signedJwt();
    } catch (error) {
      setAction(`Can't sign a token: ${describe(error)}`);
      return;
    }
    await bringUp('signed');
  }, [bringUp]);

  // ─── Start ─────────────────────────────────────────────────────────────

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      await halo.prepare();
      await refreshStatus();

      // A printer the SDK's connect flow lands on (Printer pairing card).
      halo.onPrinterConnected((device) => {
        setLastConnected(device);
        setAction(`Connected ${device.name} through the SDK`);
        checkPrinter();
      });

      // Asked on an approved charge for a till slip to print on the SDK's result
      // screen (Receipts card). Null lets the SDK print its own record.
      halo.onReceiptRequest(async (tender) => {
        setLastTender(JSON.stringify(tender));
        if (!hostReceiptOn.current) return null;
        return {
          receiptResponse:
            '*** TEST HOST RECEIPT ***\n' +
            `ref ${tender.reference ?? '-'}\n` +
            `card ${tender.maskedPan ?? '-'}  auth ${tender.authCode ?? '-'}\n` +
            'NOT A REAL TILL SLIP',
        };
      });

      if (devToken.isConfigured()) {
        await bringUp('signed');
      } else {
        setAction('Choose how to get a token in the Token card to bring the SDK up');
      }
      await checkPrinter();
    })().catch((error) => setAction(describe(error)));
  }, [bringUp, checkPrinter, refreshStatus]);

  // ─── Payments ──────────────────────────────────────────────────────────

  const charge = useCallback(
    async (label: string, amount: string | null, options: ChargeOptions = {}) => {
      if (!readyRef.current) {
        setAction("Can't charge yet: bring the SDK up in the Token card until the Token row says Verified");
        return;
      }
      setAction(`${label}…`);
      const currency = options.currency ?? 'ZAR';
      try {
        const result = await halo.transact(amount, currency, {
          reference: amount === null ? null : `example-${Date.now()}`,
          presentation: options.presentation ?? null,
          refundOf: options.refundOf ?? null,
          installments: options.installments ?? null,
        });
        setHistory((list) => [
          ...list,
          {
            id: `${Date.now()}`,
            label,
            amount,
            currency,
            refund: options.refundOf !== undefined,
            at: new Date(),
            result,
          },
        ]);
        setLastOutcome(result.resultType ?? 'No result');
        setAction(
          result.resultType == null
            ? `${label}: left before a card was read`
            : `${label}: ${result.resultType}${result.maskedPan ? `, card ${result.maskedPan}` : ''}`,
        );
      } catch (error) {
        setLastOutcome('No result');
        setAction(`${label}: ${describe(error)}`);
      }
    },
    [],
  );

  // ─── Device and settings ───────────────────────────────────────────────

  const onOpenNfcSettings = async () =>
    setAction((await halo.openNfcSettings()) ? 'NFC settings opened' : 'NFC settings: nothing would open');

  const onOpenDocs = async () =>
    setAction(
      (await halo.browser('https://docs.halodot.io'))
        ? 'Docs opened in the browser'
        : 'No browser would open the docs',
    );

  const onForgetRegistration = async () => {
    await halo.forgetRegistration();
    await refreshInstallation();
    setAction('Terminal registration forgotten: it registers again on the next init');
  };

  // ─── Printer ───────────────────────────────────────────────────────────

  const print = async (label: string, printable: Printable) => {
    if (!hasPrinter.current) {
      setAction(`Can't print ${label}: no printer. Check or scan for one first.`);
      return;
    }
    try {
      setAction(`Printing ${label}…`);
      await halo.print(printable);
      setAction(`Printed ${label}`);
    } catch (error) {
      setAction(`Print failed: ${describe(error)}`);
    }
  };

  const onCheckPrinter = async () => {
    setAction('Checking for a printer…');
    await checkPrinter();
    setAction(
      hasPrinter.current ? 'Printer found' : 'No printer on this device, and none selected',
    );
  };

  const onScanForPrinter = async () => {
    setAction('Scanning for Zebra printers…');
    try {
      const printers = await halo.scanForPrinters();
      const first = printers[0];
      if (!first) {
        setAction('No Zebra printer found');
        return;
      }
      if (printers.length > 1) await halo.selectPrinter(first);
      await checkPrinter();
      setAction(`Found ${printers.length}; selected ${first.name}`);
    } catch (error) {
      setAction(`Scan failed: ${describe(error)}`);
    }
  };

  const onToggleNfcTaps = async () => {
    if (nfcListening) {
      await halo.disablePrinterTaps();
      setNfcListening(false);
      setAction('Stopped listening for printer taps');
      return;
    }
    const canTap = await halo.enablePrinterTaps(async (device: HDPrinterDevice | null) => {
      await checkPrinter();
      setAction(device === null ? 'Tapped a tag that named no printer' : `Tapped ${device.name}; selected it`);
    });
    if (!canTap) {
      setAction("Can't listen for taps: this device has no NFC");
      return;
    }
    setNfcListening(true);
    setAction('Listening: tap a Zebra Print Touch tag');
  };

  const onPrintReceipt = () =>
    print(
      'a receipt',
      Printable.receipt(
        new Receipt([
          new TextLine('Halo Dot', { size: 34, bold: true, align: PrintAlign.center }),
          new FeedLine(),
          new TextLine('Approved', { align: PrintAlign.center }),
          new DividerLine(),
          new TextLine('Amount   R10.00'),
          new TextLine('Card     **** 1234'),
          new TextLine('Auth     A1B2C3'),
          new DividerLine(),
          new QrLine('example-receipt', { size: 240 }),
          new FeedLine(2),
        ]),
      ),
    );

  const harness: Harness = useMemo(
    () => ({ report: setAction, ready, charge, print, checkPrinter, refreshStatus }),
    [ready, charge, checkPrinter, refreshStatus],
  );

  // ─── Layout ────────────────────────────────────────────────────────────

  const nfcLabel = nfc === null ? 'No hardware' : nfc ? 'On' : 'Off';
  const nfcColor = nfc === null ? ERROR : nfc ? SUCCESS : WARNING;
  const outcomeColor =
    lastOutcome === null ? undefined : lastOutcome === 'Approved' ? SUCCESS : ERROR;

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Title>Halo SDK UI</Title>

      <Card>
        <View style={styles.rows}>
          <StatusRow label="SDK" value={sdkVersion} />
          <StatusRow label="NFC" value={nfcLabel} color={nfcColor} />
          <StatusRow label="Token" value={token.label} color={token.color} />
          <StatusRow label="Installation" value={installationId} />
          <StatusRow label="Last outcome" value={lastOutcome ?? '—'} color={outcomeColor} />
          <StatusRow label="Printer" value={printerStatus} />
        </View>
      </Card>

      <Banner>{action}</Banner>

      <Section title="Token" count={3} initiallyOpen={!devToken.isConfigured()}>
        <SubHeading>Sign it on the device</SubHeading>
        <Note>{devToken.status()}</Note>
        <Action
          title="Sign and use"
          primary
          onPress={onSignAndUse}
          disabled={!devToken.isConfigured()}
        />

        <SubHeading>Log in</SubHeading>
        <Note>A Go QA merchant's username and PIN. Logs in again when the token nears expiry.</Note>
        <Input placeholder="Username" value={username} onChangeText={setUsername} />
        <Input
          placeholder="PIN"
          value={pin}
          onChangeText={setPin}
          secureTextEntry
          keyboardType="number-pad"
        />
        <Action title="Log in" onPress={onLogIn} />

        <SubHeading>Provide a token</SubHeading>
        <Note>From the portal or your own backend. It isn't refreshed: paste a new one after about 15 minutes.</Note>
        <Input placeholder="eyJ…" value={pastedJwt} onChangeText={setPastedJwt} multiline />
        <Action title="Use this token" onPress={onUsePastedToken} />
      </Section>

      <PaymentsCard harness={harness} />

      <Section title="Device and settings" count={3}>
        <Action title="Open NFC settings" onPress={onOpenNfcSettings} />
        <Action title="Open the docs in a browser" onPress={onOpenDocs} />
        <Action title="Forget this terminal registration" onPress={onForgetRegistration} />
      </Section>

      <Section title="Printer" count={5}>
        <Action title="Check for a printer" onPress={onCheckPrinter} />
        <Action title="Scan for a Zebra printer" onPress={onScanForPrinter} />
        <Action
          title={nfcListening ? 'Stop listening for printer taps' : 'Listen for printer taps'}
          onPress={onToggleNfcTaps}
        />
        <Action title="Print a receipt" primary onPress={onPrintReceipt} />
        <Action
          title="Print a line of text"
          onPress={() => print('a line of text', Printable.text('Hello from @halodot/halo-sdk-ui'))}
        />
      </Section>

      <Section title="Sample till slips" count={4}>
        <Action
          title="Till slip 1"
          onPress={() => print('till slip 1', Printable.text(example1, { clean: true }))}
        />
        <Action
          title="Till slip 2"
          onPress={() => print('till slip 2', Printable.text(example2, { clean: true }))}
        />
        <Action
          title="Till slip 1, centred"
          onPress={() =>
            print('till slip 1, centred', Printable.text(example1, { clean: true, center: true }))
          }
        />
        <Action
          title="Till slip 2, centred"
          onPress={() =>
            print('till slip 2, centred', Printable.text(example2, { clean: true, center: true }))
          }
        />
      </Section>

      <Text style={[styles.groupHeading, { color: theme.muted }]}>More from the plugin</Text>
      <HistoryCard harness={harness} history={history} />
      <AppearanceCard harness={harness} />
      <ReceiptsCard
        harness={harness}
        hostReceipt={hostReceipt}
        setHostReceipt={setHostReceipt}
        lastTender={lastTender}
      />
      <PrinterPairingCard harness={harness} lastConnected={lastConnected} />
      <PrintFormatsCard harness={harness} />
      <SdkCameraCard harness={harness} />
    </ScrollView>
  );
}

export default function App() {
  const dark = useColorScheme() === 'dark';
  const theme = dark ? palette.dark : palette.light;
  return (
    <ThemeContext.Provider value={theme}>
      <SafeAreaProvider>
        <SafeAreaView style={[styles.root, { backgroundColor: theme.page }]}>
          <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
          <MainScreen />
        </SafeAreaView>
      </SafeAreaProvider>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16, paddingVertical: 24, gap: 12 },
  rows: { gap: 10 },
  groupHeading: { fontSize: 13, fontWeight: '700', marginTop: 12, marginLeft: 4, textTransform: 'uppercase' },
});
