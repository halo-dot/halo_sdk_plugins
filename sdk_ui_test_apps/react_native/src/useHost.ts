import { useCallback, useEffect, useRef, useState } from 'react';
import type { HDPrinterDevice, Printable } from '@halodot/halo-sdk-ui';

import { fixedToken, setFixedToken } from './fixedToken';
import * as devToken from './devToken';
import { halo } from './halo';

type TokenMode = 'config' | 'fixed';
const TOKEN_LABEL: Record<TokenMode, string> = { config: 'from config', fixed: 'fixed token' };

/** A charge or refund from this session. */
export interface Payment {
  id: string;
  amount: string | null;
  refund: boolean;
  outcome: string;
  haloReference?: string;
  maskedPan?: string;
  authCode?: string;
}

export interface ChargeOptions {
  presentation?: 'SHEET';
  /** The haloReference of the charge to give back: makes it a refund. */
  refundOf?: string;
}

const describe = (error: unknown): string => {
  const { code, message } = error as { code?: string; message?: string };
  return code ? `${code}: ${message ?? ''}` : String(message ?? error);
};

/** Every plugin call the example makes, and what the screen shows. */
export function useHost() {
  const [message, setMessage] = useState('Starting…');
  const [token, setToken] = useState('No token');
  const [ready, setReady] = useState(false);
  const [sdkVersion, setSdkVersion] = useState('Unknown');
  const [nfc, setNfc] = useState<boolean | null>(null);
  const [installationId, setInstallationId] = useState<string | null>(null);
  const [printer, setPrinter] = useState('Not checked');
  const [nfcListening, setNfcListening] = useState(false);
  const [history, setHistory] = useState<Payment[]>([]);
  const [hostReceipt, setHostReceiptState] = useState(false);

  const tokenMode = useRef<TokenMode>('config');
  const hostReceiptOn = useRef(false);

  const report = setMessage;

  /** Runs a plugin call and reports a failure in the banner. */
  const run = useCallback(async (label: string, block: () => Promise<void>) => {
    try {
      await block();
    } catch (error) {
      setMessage(`${label} failed: ${describe(error)}`);
    }
  }, []);

  const refreshInstallation = useCallback(async () => {
    setInstallationId(await halo.deviceInstallationId());
  }, []);

  /** getPrinter: a built-in MobiPOS is found on its own, a Zebra once selected. */
  const checkPrinter = useCallback(async () => {
    const provider = await halo.getPrinter();
    setPrinter(provider ? `Ready (${provider})` : 'None found');
  }, []);

  // Token

  const bringUp = useCallback(
    async (mode: TokenMode) => {
      tokenMode.current = mode;
      setToken('Checking…');
      setReady(false);
      const init = await halo.init();
      const up = init.resultType === 'Initialized';
      setReady(up);
      setToken(up ? `Verified (${TOKEN_LABEL[mode]})` : 'Not verified');
      setMessage(up ? 'SDK ready' : `SDK not ready: ${init.errorTitle ?? init.errorCode}. ${init.errorMessage ?? ''}`);
      await refreshInstallation();
    },
    [refreshInstallation],
  );

  const signAndUse = () => run('Sign and use', () => bringUp('config'));

  const applyFixedToken = (jwt: string) => {
    if (!jwt.trim()) return report('Paste a token first');
    setFixedToken(jwt);
    return run('Use this token', () => bringUp('fixed'));
  };

  // Start

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run('Start', async () => {
      halo.onTokenRequest(() => (tokenMode.current === 'config' ? devToken.signedJwt() : fixedToken()));
      // Return your own till slip for the SDK's result screen to print, or null for the SDK's own.
      halo.onReceiptRequest(async (tender) =>
        hostReceiptOn.current
          ? { receiptResponse: `HOST RECEIPT\nref ${tender.reference}\ncard ${tender.maskedPan}\nauth ${tender.authCode}` }
          : null,
      );
      halo.onPrinterConnected((device) => {
        setMessage(`Connected ${device.name}`);
        checkPrinter();
      });
      // At your splash: needs no token.
      await halo.prepare();
      setSdkVersion((await halo.sdkInfo()) ?? 'Unknown');
      setNfc(await halo.nfc());
      await refreshInstallation();
      await checkPrinter();
      if (devToken.isConfigured()) await bringUp('config');
      else setMessage('No token yet: add one in the Token card');
    });
  }, [run, bringUp, checkPrinter, refreshInstallation]);

  // Payments

  /**
   * transact: a null amount opens the SDK's keypad; refundOf makes it a refund. Needs init first.
   * A null currency charges in the brand file's first currency, the rand unless you set currencies.
   */
  const charge = (amount: string | null, options: ChargeOptions = {}) => {
    if (!ready) return report('Verify the token first');
    return run(options.refundOf ? 'Refund' : 'Charge', async () => {
      const result = await halo.transact(amount, null, {
        reference: null,
        presentation: options.presentation ?? null,
        refundOf: options.refundOf ?? null,
      });
      const payment: Payment = {
        id: `${Date.now()}`,
        amount,
        refund: Boolean(options.refundOf),
        outcome: result.resultType ?? 'No result',
        haloReference: result.haloReference,
        maskedPan: result.maskedPan,
        authCode: result.authCode,
      };
      setHistory((list) => [payment, ...list]);
      setMessage(`${payment.refund ? 'Refund' : 'Charge'}: ${payment.outcome}`);
    });
  };

  /** Refunds a payment, naming it by the haloReference its result carried. */
  const refund = (payment: Payment) =>
    payment.haloReference
      ? charge(payment.amount, { refundOf: payment.haloReference })
      : undefined;

  /** Hands a payment link to the SDK's own payment activity. */
  const openPaymentLink = (url: string) => {
    if (!url.trim()) return report('Enter a payment link first');
    return run('Payment link', async () => {
      await halo.payment(url.trim());
    });
  };

  // Device

  const forgetRegistration = () =>
    run('Forget', async () => {
      await halo.forgetRegistration();
      await refreshInstallation();
      setMessage('Registration forgotten: registers again on the next init');
    });

  /** The kernel cancels a card read if the camera opens without camera(true). */
  const camera = (inUse: boolean) =>
    run('Camera', async () => {
      await halo.camera(inUse);
      setMessage(inUse ? 'Camera borrowed' : 'Camera returned');
    });

  const prepareAgain = () =>
    run('Prepare', async () => {
      await halo.prepare();
      setMessage('Prepared');
    });

  // Printer

  const print = (label: string, printable: Printable) =>
    run('Print', async () => {
      await halo.print(printable);
      setMessage(`Printed ${label}`);
    });

  /** The SDK's own Zebra connect flow: scan, pair and select. */
  const connectPrinter = (presentation: 'FULL_SCREEN' | 'SHEET') =>
    run('Connect', () => halo.startPrinterConnect({ presentation }));

  const selectPrinter = (device: HDPrinterDevice) =>
    run('Select', async () => {
      await halo.selectPrinter(device);
      await checkPrinter();
      setMessage(`Selected ${device.name}`);
    });

  /** Zebra Print Touch: a tapped tag selects the printer it names. */
  const togglePrinterTaps = () =>
    run('Printer taps', async () => {
      if (nfcListening) {
        await halo.disablePrinterTaps();
        setNfcListening(false);
        return setMessage('Stopped listening for printer taps');
      }
      const listening = await halo.enablePrinterTaps(async (device) => {
        await checkPrinter();
        setMessage(device ? `Tapped ${device.name}: selected` : 'That tag names no printer');
      });
      setNfcListening(listening);
      setMessage(listening ? 'Listening: tap a Zebra Print Touch tag' : 'This device has no NFC');
    });

  const setHostReceipt = (on: boolean) => {
    hostReceiptOn.current = on;
    setHostReceiptState(on);
    setMessage(`Host receipt ${on ? 'on' : 'off'}`);
  };

  return {
    message, token, ready, sdkVersion, nfc, installationId, printer, nfcListening, history, hostReceipt,
    report, run, checkPrinter, signAndUse, applyFixedToken, charge, refund, openPaymentLink,
    forgetRegistration, camera, prepareAgain, print, connectPrinter, selectPrinter, togglePrinterTaps,
    setHostReceipt,
  };
}

export type Host = ReturnType<typeof useHost>;
