/**
 * Appearance and language: the theme mode and language of the SDK's payment
 * screens (themeMode, language). Both are recorded, so an inbound payment
 * follows them too, and both reset to the brand file's own choice with null.
 * This app's own screen doesn't change.
 */
import { halo } from '../halo';
import { Note, Section, SmallActions, SubHeading } from '../ui';
import type { Harness } from './types';

const THEMES: { title: string; mode: string | null }[] = [
  { title: 'Light', mode: 'light' },
  { title: 'Dark', mode: 'dark' },
  { title: 'Follow the device', mode: 'system' },
  { title: 'Follow the brand', mode: null },
];

// The seven languages sdk_ui ships.
const LANGUAGES: { title: string; code: string | null }[] = [
  { title: 'English', code: 'en' },
  { title: 'Afrikaans', code: 'af' },
  { title: 'isiZulu', code: 'zu' },
  { title: 'Deutsch', code: 'de' },
  { title: 'Español', code: 'es' },
  { title: 'Français', code: 'fr' },
  { title: 'Português', code: 'pt' },
  { title: 'Reset', code: null },
];

export default function AppearanceCard({ harness }: { harness: Harness }) {
  return (
    <Section title="Appearance and language" count={THEMES.length + LANGUAGES.length}>
      <Note>Changes the SDK's payment screens from the next charge. This screen stays as it is.</Note>
      <SubHeading>Theme</SubHeading>
      <SmallActions
        actions={THEMES.map(({ title, mode }) => ({
          title,
          onPress: async () => {
            await halo.themeMode(mode);
            harness.report(`Payment screens: ${title.toLowerCase()}. See the next charge`);
          },
        }))}
      />
      <SubHeading>Language</SubHeading>
      <SmallActions
        actions={LANGUAGES.map(({ title, code }) => ({
          title,
          onPress: async () => {
            await halo.language(code);
            harness.report(
              code === null
                ? "Payment screens back to the SDK's default language"
                : `Payment screens now in ${title}: see the next charge`,
            );
          },
        }))}
      />
    </Section>
  );
}
