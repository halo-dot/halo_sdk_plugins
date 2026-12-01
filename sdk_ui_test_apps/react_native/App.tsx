/**
 * haloRnHost — a developer test harness for the @halodot/halo-sdk-ui React Native plugin.
 *
 * NOT production UI. This app's whole job is to let a developer drive every
 * public call of the plugin against a connected device (the MobiPOS MP5) and
 * read the result on screen. Phase 3 is focused on the PRINTER surface; the
 * Phase 4 "Pay" tab adds the LIVE Go QA auth -> init -> transact flow. Old note: auth,
 * token and init (transact/payment) are Phase 4 and are deliberately NOT wired
 * here — the printer and device-info surfaces work without a payment session.
 *
 * Navigation: a lightweight STATE-BASED screen switcher, not a navigation
 * library. RN 0.88 is bleeding-edge (new architecture), and adding
 * @react-navigation + react-native-screens pulls in native modules that would
 * need their own new-arch Android wiring and build verification. A three-tab
 * switcher needs none of that, builds cleanly as pure JS/TS, and is plenty for
 * a developer harness. (Documented choice — see .agents/tasks/phase3-verification.md.)
 *
 * Android only. Every plugin call is guarded in try/catch inside each screen's
 * `run` helper, so a rejected promise shows on screen instead of crashing.
 */
import { useState } from 'react';
import {
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import DeviceScreen from './src/screens/DeviceScreen';
import PayScreen from './src/screens/PayScreen';
import PrintersScreen from './src/screens/PrintersScreen';
import TransactionsScreen from './src/screens/TransactionsScreen';

/** The four screens the harness switches between. */
type Tab = 'printers' | 'transactions' | 'device' | 'pay';

const TABS: { key: Tab; label: string }[] = [
  { key: 'printers', label: 'Printers' },
  { key: 'transactions', label: 'Transactions' },
  { key: 'device', label: 'Device' },
  { key: 'pay', label: 'Pay' },
];

function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const [tab, setTab] = useState<Tab>('printers');

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root}>
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />

        <View style={styles.header}>
          <Text style={styles.title}>haloRnHost — plugin test harness</Text>
        </View>

        <View style={styles.tabBar}>
          {TABS.map(({ key, label }) => {
            const active = tab === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setTab(key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}>
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.body}>
          {tab === 'printers' && <PrintersScreen />}
          {tab === 'transactions' && <TransactionsScreen />}
          {tab === 'device' && <DeviceScreen />}
          {tab === 'pay' && <PayScreen />}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#7431D7',
  },
  tabText: {
    fontSize: 14,
    color: '#888',
  },
  tabTextActive: {
    color: '#7431D7',
    fontWeight: '700',
  },
  body: {
    flex: 1,
  },
});

export default App;
