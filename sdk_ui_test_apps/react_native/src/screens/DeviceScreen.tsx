/**
 * Screen 3 — Device / settings. Exercises the no-init device/info calls — the
 * ones that work WITHOUT a payment session (no token, no init needed):
 *   sdkInfo, nfc, deviceInstallationId, openNfcSettings, language, themeMode,
 *   camera, browser, payment, setReceiptOptions, forgetRegistration, prepare.
 *
 * Reads run on mount and show at the top; every button routes through `run`,
 * so each result or error lands in the status line.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button, ScrollView, Text, TextInput, View } from 'react-native';

import { halo, nfcLabel } from '../halo';
import { styles } from '../styles';
import { useStatus } from '../useStatus';

export default function DeviceScreen() {
  const { status, run } = useStatus();

  const [sdkVersion, setSdkVersion] = useState<string>('unknown');
  const [nfc, setNfc] = useState<boolean | null>(null);
  const [installationId, setInstallationId] =
    useState<string>('not registered');

  // A scanned payment-link URL to hand the SDK's payment activity.
  const [paymentUrl, setPaymentUrl] = useState<string>('');

  const readSdkInfo = useCallback(async () => {
    const version = await run('sdkInfo', () => halo.sdkInfo());
    setSdkVersion(version ?? 'unknown');
  }, [run]);

  const readNfc = useCallback(async () => {
    const state = await run('nfc', () => halo.nfc());
    setNfc(state ?? null);
  }, [run]);

  const readInstallationId = useCallback(async () => {
    const id = await run('deviceInstallationId', () =>
      halo.deviceInstallationId(),
    );
    setInstallationId(id ?? 'not registered');
  }, [run]);

  // Read the three info values on mount.
  useEffect(() => {
    readSdkInfo();
    readNfc();
    readInstallationId();
  }, [readSdkInfo, readNfc, readInstallationId]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.line}>SDK version: {sdkVersion}</Text>
      <Text style={styles.line}>NFC: {nfcLabel(nfc)}</Text>
      <Text style={styles.line}>Installation: {installationId}</Text>
      <Text style={styles.status}>Status: {status}</Text>

      <View style={styles.divider} />
      <Text style={styles.heading}>Reads</Text>
      <Button title="Read SDK version" onPress={readSdkInfo} />
      <Button title="Read NFC state" onPress={readNfc} />
      <Button title="Read installation id" onPress={readInstallationId} />

      <View style={styles.divider} />
      <Text style={styles.heading}>Settings</Text>
      <Button
        title="Open NFC settings"
        onPress={() => run('openNfcSettings', () => halo.openNfcSettings())}
      />
      <Button
        title="Language: af"
        onPress={() => run("language('af')", () => halo.language('af'))}
      />
      <Button
        title="Language: reset (null)"
        onPress={() => run('language(null)', () => halo.language(null))}
      />
      <Button
        title="Theme: dark"
        onPress={() => run("themeMode('dark')", () => halo.themeMode('dark'))}
      />
      <Button
        title="Theme: system"
        onPress={() =>
          run("themeMode('system')", () => halo.themeMode('system'))
        }
      />
      <Button
        title="Borrow the camera"
        onPress={() => run('camera(true)', () => halo.camera(true))}
      />
      <Button
        title="Return the camera"
        onPress={() => run('camera(false)', () => halo.camera(false))}
      />
      <Button
        title="Open docs in a browser"
        onPress={() =>
          run('browser', () => halo.browser('https://docs.halodot.io'))
        }
      />

      <View style={styles.divider} />
      <Text style={styles.heading}>Payment link</Text>
      <Text style={styles.status}>
        Hands a scanned payment-link URL to the SDK's payment activity (as a QR
        scan would). Returns whether that activity started.
      </Text>
      <TextInput
        style={inputStyle}
        placeholder="https://… payment link"
        autoCapitalize="none"
        autoCorrect={false}
        value={paymentUrl}
        onChangeText={setPaymentUrl}
      />
      <Button
        title="Hand payment link to SDK"
        onPress={() => run('payment', () => halo.payment(paymentUrl))}
      />

      <View style={styles.divider} />
      <Text style={styles.heading}>Receipt options</Text>
      <Button
        title="Receipt: print on"
        onPress={() =>
          run('setReceiptOptions(print on)', () =>
            halo.setReceiptOptions({ print: true }),
          )
        }
      />
      <Button
        title="Receipt: follow the brand (clear)"
        onPress={() =>
          run('setReceiptOptions(clear)', () =>
            halo.setReceiptOptions({ print: null }),
          )
        }
      />

      <View style={styles.divider} />
      <Text style={styles.heading}>Registration / warm-up</Text>
      <Button
        title="Forget terminal registration"
        onPress={() =>
          run('forgetRegistration', () => halo.forgetRegistration())
        }
      />
      <Button
        title="Prepare SDK"
        onPress={() => run('prepare', () => halo.prepare())}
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
