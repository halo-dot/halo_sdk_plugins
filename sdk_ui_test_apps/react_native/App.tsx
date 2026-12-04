import { useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import AppearanceCard from './src/cards/AppearanceCard';
import HistoryCard from './src/cards/HistoryCard';
import PaymentsCard from './src/cards/PaymentsCard';
import PrinterCard from './src/cards/PrinterCard';
import * as devToken from './src/devToken';
import {
  Action,
  Banner,
  Card,
  ERROR,
  Input,
  Note,
  Pair,
  palette,
  Section,
  StatusRow,
  SubHeading,
  SUCCESS,
  ThemeContext,
  Title,
  WARNING,
} from './src/ui';
import { useHost, type Host } from './src/useHost';

function MainScreen() {
  const host = useHost();
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Title>Halo SDK UI</Title>
      <StatusCard host={host} />
      <Banner>{host.message}</Banner>
      <TokenCard host={host} />
      <PaymentsCard host={host} />
      <HistoryCard host={host} />
      <PrinterCard host={host} />
      <AppearanceCard host={host} />
      <DeviceCard host={host} />
    </ScrollView>
  );
}

function StatusCard({ host }: { host: Host }) {
  const last = host.history[0]?.outcome;
  return (
    <Card>
      <View style={styles.rows}>
        <StatusRow label="SDK" value={host.sdkVersion} />
        <StatusRow
          label="NFC"
          value={host.nfc === null ? 'No hardware' : host.nfc ? 'On' : 'Off'}
          color={host.nfc === null ? ERROR : host.nfc ? SUCCESS : WARNING}
        />
        <StatusRow label="Token" value={host.token} color={host.ready ? SUCCESS : WARNING} />
        <StatusRow label="Installation" value={host.installationId ?? 'Not registered'} />
        <StatusRow label="Last outcome" value={last ?? '—'} color={last ? (last === 'Approved' ? SUCCESS : ERROR) : undefined} />
        <StatusRow label="Printer" value={host.printer} />
      </View>
    </Card>
  );
}

function TokenCard({ host }: { host: Host }) {
  const [pasted, setPasted] = useState('');
  return (
    <Section title="Token" count={2} initiallyOpen={!host.ready}>
      <SubHeading>From the config</SubHeading>
      <Note>Signs with dev-token/config.json.</Note>
      <Action title="Sign and use" primary disabled={!devToken.isConfigured()} onPress={host.signAndUse} />

      <SubHeading>Use a fixed token</SubHeading>
      <Note>A valid JWT signed with the required claims, used as-is. It is not refreshed.</Note>
      <Input placeholder="eyJ…" value={pasted} onChangeText={setPasted} multiline />
      <Action title="Use this token" onPress={() => host.applyFixedToken(pasted)} />
    </Section>
  );
}

function DeviceCard({ host }: { host: Host }) {
  return (
    <Section title="Device" count={4}>
      <Action title="Forget this terminal registration" onPress={host.forgetRegistration} />
      <Note>Call camera(true) before your own scanner opens the camera, and camera(false) after.</Note>
      <Pair>
        <Action title="Borrow the camera" onPress={() => host.camera(true)} />
        <Action title="Return it" onPress={() => host.camera(false)} />
      </Pair>
      <Action title="Prepare the SDK again" onPress={host.prepareAgain} />
    </Section>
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
});
