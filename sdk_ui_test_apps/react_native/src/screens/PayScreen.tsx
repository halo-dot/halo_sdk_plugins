/**
 * Screen 4 — Pay. The Phase 4 surface: a minimal LIVE Go QA auth → init →
 * charge flow, the one path that needs a real payment session.
 *
 * Flow (port of halo_verse's auth_cubit._login + halo_cubit.init wiring — see
 * `.agents/tasks/phase4-auth-investigation.md`):
 *
 * Three methods of providing the SDK's token, all testable here:
 *
 *   Method A — mint on demand (log in): type a Go QA merchant username + PIN →
 *      "Log in" → auth.login(username, pin) (POST {AUTH_URL}/login → {token}),
 *      then the token provider is auth.freshJwt (re-logs-in on expiry).
 *   Method B — provide a token directly: paste a valid token (from the
 *      developer portal or your own backend) → "Use this token", and the
 *      provider returns it verbatim. Static — a JWT is short-lived (~15 min),
 *      so provide a fresh one when it expires.
 *   Method C — sign it on the device from the developer-portal files, the way
 *      the MAUI test app does: dev-token/config.json + dev-token/private_key.pem
 *      (both git-ignored, bundled into debug builds only) → "Sign and use", and
 *      the provider signs a fresh 15-minute RS512 JWT whenever the SDK asks.
 *      See "Method C" in README.md.
 *
 * All three end at the same seam:
 *        halo.onTokenRequest(provider);   // freshJwt (A), the provided token (B), or signedJwt (C)
 *        const r = await halo.init();
 *      Only when r.resultType === 'Initialized' are the Transact controls
 *      enabled. deviceInstallationId() is read after init to prove the device
 *      registered.
 *
 *   Transact: halo.transact(amount, "ZAR", { reference }) — a REAL card charge
 *   on the MP5. The amount is editable (default "1.00") because a small tap may
 *   clear contactless with no PIN while a higher amount crosses the card's
 *   floor limit and triggers the SDK's PIN screen — the path the user is
 *   specifically testing.
 *
 * This is LIVE Go QA (HALO_ENV=sandbox, but a real tap/charge on the device).
 * No credentials are prefilled or hard-coded — the user types them at runtime.
 * Every call routes through the shared `run` helper, so a rejected promise
 * shows on the status line instead of crashing the app.
 */
import { useCallback, useRef, useState } from 'react';
import { Button, ScrollView, Text, TextInput, View } from 'react-native';

import * as auth from '../auth';
import * as devToken from '../devToken';
import { halo } from '../halo';
import { styles } from '../styles';
import { useStatus } from '../useStatus';

/** The currency for this harness — Go QA is ZAR (per build/config/go.qa.json). */
const CURRENCY = 'ZAR';

/** Where the SDK's token comes from: Method A, B or C. */
type TokenMode = 'login' | 'paste' | 'signed';

export default function PayScreen() {
  const { status, run } = useStatus();

  // Login form — typed at runtime, never prefilled.
  const [username, setUsername] = useState<string>('');
  const [pin, setPin] = useState<string>('');

  // Method B form — provide a token directly.
  const [jwt, setJwt] = useState<string>('');

  // SDK readiness: enabled only after init() reports Initialized.
  const [sdkReady, setSdkReady] = useState<boolean>(false);
  const [installationId, setInstallationId] = useState<string | null>(null);

  // Transact amount — editable, defaulting to a small live value.
  const [amount, setAmount] = useState<string>('1.00');

  // Surfaces when the SDK invokes the receipt provider (on an approved charge).
  const [lastReceiptTender, setLastReceiptTender] = useState<string | null>(
    null,
  );

  // The SDK's token provider is registered exactly once (the facade swaps
  // rather than stacks, but we register deliberately). Every method registers
  // the SAME indirection: a provider that reads whichever method set it.
  // `tokenMode` decides what the provider returns — freshJwt (Method A), the
  // directly-provided token (Method B) or a device-signed token (Method C).
  const tokenProviderRegistered = useRef<boolean>(false);
  const tokenMode = useRef<TokenMode>('login');
  const ensureTokenProvider = useCallback((mode: TokenMode) => {
    tokenMode.current = mode;
    if (!tokenProviderRegistered.current) {
      halo.onTokenRequest(() => {
        switch (tokenMode.current) {
          case 'paste':
            return auth.providedTokenProvider();
          case 'signed':
            return devToken.signedJwt();
          default:
            return auth.freshJwt();
        }
      });

      // Register a STUB receipt provider once, alongside the token provider.
      // The SDK asks for this on an APPROVED charge (passing the acquirer
      // tender), just before its result screen renders, for a host-built
      // receipt (a till slip) to print there. This stub returns a clearly-fake
      // slip so the host-receipt path is exercised and visible — a real host
      // would POST the tender to its till and return the real slip. Returning
      // null here instead would leave the SDK printing its own record.
      halo.onReceiptRequest(async (tender) => {
        setLastReceiptTender(JSON.stringify(tender));
        console.log('onReceiptRequest fired with tender', tender);
        return {
          receiptResponse:
            '*** TEST HOST RECEIPT (stub) ***\n' +
            `ref ${tender.reference ?? '-'}\n` +
            `card ${tender.maskedPan ?? '-'}  auth ${tender.authCode ?? '-'}\n` +
            'NOT A REAL TILL SLIP',
        };
      });

      tokenProviderRegistered.current = true;
    }
  }, []);

  /**
   * Bring the SDK up once a token source is wired. Shared by both modes:
   * register the provider for `mode`, then init, then enable Transact only on
   * Initialized. The token provider is registered BEFORE init — bring-up cannot
   * complete without a token.
   */
  const bringUp = useCallback(
    async (mode: TokenMode) => {
      ensureTokenProvider(mode);

      const result = await run('halo.init', () => halo.init());
      if (result === undefined) {
        return; // init threw; error already shown.
      }

      if (result.resultType === 'Initialized') {
        setSdkReady(true);
        // Prove the device registered: deviceInstallationId is populated only
        // after a successful init.
        const id = await run('deviceInstallationId', () =>
          halo.deviceInstallationId(),
        );
        setInstallationId(id ?? null);
      } else {
        // init did not initialise — the status line already holds the full
        // InitResult (resultType absent, with errorTitle/errorMessage/
        // errorCodes/errorSettings), since `run` stringifies the whole result.
        setSdkReady(false);
      }
    },
    [run, ensureTokenProvider],
  );

  /**
   * Method A — log in, then bring the SDK up. Mirrors halo_verse
   * `_startSession`: the SDK bring-up is kicked off the moment a session JWT
   * exists.
   */
  const onLogin = useCallback(async () => {
    setSdkReady(false);
    setInstallationId(null);

    const loggedIn = await run('auth.login', async () => {
      await auth.login(username, pin);
      return 'ok';
    });
    if (loggedIn === undefined) {
      // login() threw; `run` already surfaced it to the status line.
      return;
    }

    await bringUp('login');
  }, [run, username, pin, bringUp]);

  /**
   * Method B — provide a token directly, then bring the SDK up. No login, no
   * backend: the provider returns the token verbatim (static — provide a fresh
   * one on expiry).
   */
  const onUseProvidedToken = useCallback(async () => {
    setSdkReady(false);
    setInstallationId(null);

    const stored = await run('auth.setProvidedJwt', async () => {
      if (!jwt.trim()) {
        throw new Error('provide a JWT first');
      }
      auth.setProvidedJwt(jwt);
      return 'ok';
    });
    if (stored === undefined) {
      return; // empty/invalid; error already shown.
    }

    await bringUp('paste');
  }, [run, jwt, bringUp]);

  /**
   * Method C — sign a token on the device from the bundled portal files, then
   * bring the SDK up. Signs once up front so a missing or bad key shows here,
   * not as an SDK error; the provider re-signs whenever the token nears expiry.
   */
  const onUseSignedToken = useCallback(async () => {
    setSdkReady(false);
    setInstallationId(null);

    const signed = await run('devToken.signedJwt', async () => {
      devToken.clear();
      await devToken.signedJwt();
      return 'ok';
    });
    if (signed === undefined) {
      return; // not configured or the key didn't sign; error already shown.
    }

    await bringUp('signed');
  }, [run, bringUp]);

  /** Run one charge for the given decimal-string amount. */
  const charge = useCallback(
    (value: string) =>
      run('halo.transact', () =>
        halo.transact(value, CURRENCY, {
          reference: `rnhost-${Date.now()}`,
        }),
      ),
    [run],
  );

  const onLogout = useCallback(() => {
    auth.logout();
    auth.clearProvidedJwt();
    devToken.clear();
    setSdkReady(false);
    setInstallationId(null);
    setLastReceiptTender(null);
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.line}>Pay — LIVE Go QA</Text>
      <Text style={styles.status}>
        Real tap/charge on this device (HALO_ENV=sandbox). Keep amounts small.
      </Text>
      <Text style={styles.status}>Status: {status}</Text>

      <View style={styles.divider} />
      <Text style={styles.heading}>Log in (Go QA merchant)</Text>
      <TextInput
        style={inputStyle}
        placeholder="Username"
        autoCapitalize="none"
        autoCorrect={false}
        value={username}
        onChangeText={setUsername}
      />
      <TextInput
        style={inputStyle}
        placeholder="PIN"
        secureTextEntry
        keyboardType="number-pad"
        value={pin}
        onChangeText={setPin}
      />
      <Button title="Log in" onPress={onLogin} />

      <View style={styles.divider} />
      <Text style={styles.heading}>Or provide a token directly</Text>
      <Text style={styles.status}>
        A valid token from the developer portal or your own backend. Static — a
        JWT is short-lived (~15 min); provide a fresh one when it expires.
      </Text>
      <TextInput
        style={inputStyle}
        placeholder="eyJ…"
        autoCapitalize="none"
        autoCorrect={false}
        multiline
        value={jwt}
        onChangeText={setJwt}
      />
      <Button title="Use this token" onPress={onUseProvidedToken} />

      <View style={styles.divider} />
      <Text style={styles.heading}>Or sign one from your portal files</Text>
      <Text style={styles.status}>
        Like the MAUI test app: dev-token/config.json and
        dev-token/private_key.pem, bundled into debug builds. Signs a fresh
        15-minute token whenever the SDK asks.
      </Text>
      <Text style={styles.status}>{devToken.status()}</Text>
      <Button
        title="Sign and use"
        onPress={onUseSignedToken}
        disabled={!devToken.isConfigured()}
      />

      {sdkReady && <Button title="Log out / clear" onPress={onLogout} />}

      <View style={styles.divider} />
      <Text style={styles.heading}>SDK</Text>
      <Text style={styles.status}>
        {sdkReady ? 'Initialized ✓' : 'not initialized — pick a token method above'}
      </Text>
      {installationId !== null && (
        <Text style={styles.status}>Installation id: {installationId}</Text>
      )}
      {lastReceiptTender !== null && (
        <Text style={styles.status}>
          Receipt provider fired (tender): {lastReceiptTender}
        </Text>
      )}

      <View style={styles.divider} />
      <Text style={styles.heading}>Charge</Text>
      <Text style={styles.status}>
        Amount ({CURRENCY}) — vary it: a higher value can cross the card floor
        limit and trigger the SDK PIN screen.
      </Text>
      <TextInput
        style={inputStyle}
        placeholder="1.00"
        keyboardType="decimal-pad"
        value={amount}
        onChangeText={setAmount}
        editable={sdkReady}
      />
      <Button
        title={`Charge ${CURRENCY} ${amount || '0.00'}`}
        onPress={() => charge(amount)}
        disabled={!sdkReady}
      />
      <Button
        title="Charge R1.00 (preset)"
        onPress={() => charge('1.00')}
        disabled={!sdkReady}
      />
    </ScrollView>
  );
}

// A minimal bordered input, consistent with the harness's flat style.
const inputStyle = {
  borderWidth: 1,
  borderColor: '#ccc',
  borderRadius: 6,
  paddingHorizontal: 10,
  paddingVertical: 8,
  fontSize: 16,
} as const;
