import { createContext, useContext, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

/** The brand's primary colour from brand.json, so the app matches the SDK's payment screens. */
const BRAND = '#292CF5';

export const palette = {
  light: {
    brand: BRAND,
    brandSoft: '#E9E9FE',
    page: '#F4F5FA',
    card: '#FFFFFF',
    text: '#16161D',
    muted: '#6B6B78',
    onBrandSoft: BRAND,
    inputBorder: '#DCDCE6',
  },
  dark: {
    brand: BRAND,
    brandSoft: '#23244A',
    page: '#101014',
    card: '#1C1C22',
    text: '#F2F2F7',
    muted: '#9A9AA8',
    onBrandSoft: '#F2F2F7',
    inputBorder: '#33333D',
  },
};

export type Palette = typeof palette.light;

/** Status colours. */
export const SUCCESS = '#1E9E5A';
export const ERROR = '#D93A3A';
export const WARNING = '#D98A1A';

export const ThemeContext = createContext<Palette>(palette.light);
const useTheme = () => useContext(ThemeContext);

const OnSoftContext = createContext(false);

export function Card({ children, soft }: { children: ReactNode; soft?: boolean }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.card,
        soft
          ? [styles.cardSoft, { backgroundColor: t.brandSoft }]
          : { backgroundColor: t.card },
      ]}>
      {children}
    </View>
  );
}

export function Title({ children }: { children: string }) {
  const t = useTheme();
  return <Text style={[styles.title, { color: t.text }]}>{children}</Text>;
}

export function StatusRow({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.key, { color: t.muted }]}>{label}</Text>
      <Text
        style={[styles.value, { color: color ?? t.text }]}
        numberOfLines={1}
        ellipsizeMode="middle">
        {value}
      </Text>
    </View>
  );
}

/** The banner under the status card that says what the last action did. */
export function Banner({ children }: { children: string }) {
  const t = useTheme();
  return (
    <Card soft>
      <Text style={[styles.banner, { color: t.onBrandSoft }]}>{children}</Text>
    </Card>
  );
}

export function Section({
  title,
  count,
  initiallyOpen = false,
  children,
}: {
  title: string;
  count: number;
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <Card>
      <Pressable
        style={styles.sectionHeader}
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}>
        <Text style={[styles.sectionTitle, { color: t.text }]}>{title}</Text>
        <View style={[styles.chip, { backgroundColor: t.brandSoft }]}>
          <Text style={[styles.chipText, { color: t.onBrandSoft }]}>{count}</Text>
        </View>
        <View style={styles.flex} />
        <Text style={[styles.chevron, { color: t.muted }]}>{open ? '▲' : '▼'}</Text>
      </Pressable>
      {open && <View style={styles.sectionBody}>{children}</View>}
    </Card>
  );
}

export function Action({
  title,
  onPress,
  primary,
  disabled,
}: {
  title: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: primary ? t.brand : t.brandSoft },
        (pressed || disabled) && styles.dimmed,
      ]}>
      <Text style={[styles.actionText, primary ? styles.onBrand : { color: t.onBrandSoft }]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function SubHeading({ children }: { children: string }) {
  const t = useTheme();
  return <Text style={[styles.subHeading, { color: t.text }]}>{children}</Text>;
}

export function Note({ children }: { children: string }) {
  const t = useTheme();
  return <Text style={[styles.note, { color: t.muted }]}>{children}</Text>;
}

export function SmallActions({
  actions,
}: {
  actions: { title: string; onPress: () => void; disabled?: boolean }[];
}) {
  const t = useTheme();
  const onSoft = useContext(OnSoftContext);
  return (
    <View style={styles.smallRow}>
      {actions.map(({ title, onPress, disabled }) => (
        <Pressable
          key={title}
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          style={({ pressed }) => [
            styles.smallAction,
            { backgroundColor: onSoft ? t.card : t.brandSoft },
            (pressed || disabled) && styles.dimmed,
          ]}>
          <Text style={[styles.smallActionText, { color: t.onBrandSoft }]}>{title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Item({
  title,
  details,
  children,
}: {
  title: string;
  details?: string[];
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={[styles.item, { backgroundColor: t.brandSoft }]}>
      <Text style={[styles.itemTitle, { color: t.text }]}>{title}</Text>
      {details?.map((line) => (
        <Text key={line} style={[styles.note, { color: t.muted }]}>
          {line}
        </Text>
      ))}
      <OnSoftContext.Provider value={true}>{children}</OnSoftContext.Provider>
    </View>
  );
}

export function Pair({ children }: { children: ReactNode }) {
  return <View style={styles.pair}>{children}</View>;
}

export function Input(props: TextInputProps) {
  const t = useTheme();
  return (
    <TextInput
      placeholderTextColor={t.muted}
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      style={[
        styles.input,
        props.style,
        { borderColor: t.inputBorder, color: t.text, backgroundColor: t.page },
        props.multiline && styles.inputMultiline,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: 16, padding: 16 },
  cardSoft: { paddingHorizontal: 14, paddingVertical: 12 },
  title: { fontSize: 24, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  key: { fontSize: 14 },
  value: { flex: 1, fontSize: 14, fontWeight: '700', textAlign: 'right' },
  banner: { fontSize: 14 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  chip: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  chipText: { fontSize: 12 },
  chevron: { fontSize: 14 },
  sectionBody: { marginTop: 12, gap: 8 },
  action: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  actionText: { fontSize: 14, fontWeight: '700' },
  onBrand: { color: '#FFFFFF' },
  dimmed: { opacity: 0.6 },
  subHeading: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  note: { fontSize: 13 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  inputMultiline: { minHeight: 72, textAlignVertical: 'top' },
  smallRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  smallAction: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  smallActionText: { fontSize: 13, fontWeight: '700' },
  item: { borderRadius: 12, padding: 12, gap: 2 },
  itemTitle: { fontSize: 14, fontWeight: '700' },
  pair: { flexDirection: 'row', gap: 8 },
});
