/**
 * Shared, deliberately minimal styles for the test harness. Functional and
 * readable — a simple header + scrollable button/status layout, matching the
 * plugin example's own flat style. This is a developer test harness, not
 * production UI.
 */
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // Screen scroll container.
  container: {
    padding: 16,
    gap: 8,
    paddingBottom: 48,
  },
  // A bold-ish info line (SDK version, detected printer, etc).
  line: {
    fontSize: 16,
    fontWeight: '600',
  },
  // Section headings between button groups.
  heading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#888',
    textTransform: 'uppercase',
    marginTop: 4,
  },
  // The status/log line — the latest result or error of the last call.
  status: {
    fontSize: 13,
    color: '#666',
  },
  // Thin horizontal rule between sections.
  divider: {
    height: 1,
    backgroundColor: '#ccc',
    marginVertical: 8,
  },
  // A bordered card for a list row (a scanned printer, a transaction).
  card: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    padding: 10,
    gap: 6,
    marginVertical: 4,
  },
});
