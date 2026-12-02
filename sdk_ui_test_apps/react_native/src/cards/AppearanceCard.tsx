/**
 * The defaults are in the brand file (android/app/src/main/assets/halo/brand.json);
 * these calls override them on the SDK's screens, and null goes back to the brand.
 * setReceiptOptions can only narrow what the brand file allows.
 */
import { useState } from 'react';

import { halo } from '../halo';
import type { Host } from '../useHost';
import { Action, Note, Section, SmallActions, SubHeading } from '../ui';

const THEMES: [string, string | null][] = [
  ['Light', 'light'],
  ['Dark', 'dark'],
  ['Device', 'system'],
  ['Brand', null],
];

const LANGUAGES: [string, string | null][] = [
  ['English', 'en'],
  ['Afrikaans', 'af'],
  ['isiZulu', 'zu'],
  ['Deutsch', 'de'],
  ['Español', 'es'],
  ['Français', 'fr'],
  ['Português', 'pt'],
  ['Brand', null],
];

const CHOICES: [string, boolean | null][] = [
  ['On', true],
  ['Off', false],
  ['Brand', null],
];

export default function AppearanceCard({ host }: { host: Host }) {
  const [share, setShare] = useState<boolean | null>(null);
  const [print, setPrint] = useState<boolean | null>(null);
  const [languageIndex, setLanguageIndex] = useState(LANGUAGES.length - 1);

  const receiptOptions = (next: { share: boolean | null; print: boolean | null }, label: string) =>
    host.run('Receipt options', async () => {
      setShare(next.share);
      setPrint(next.print);
      await halo.setReceiptOptions(next);
      host.report(label);
    });

  return (
    <Section title="Appearance and receipts" count={5}>
      <Note>Colours, shape, theme and language defaults are in the brand file. Changes show from the next charge.</Note>

      <SubHeading>Theme</SubHeading>
      <SmallActions
        actions={THEMES.map(([title, mode]) => ({
          title,
          onPress: () => host.run('Theme', async () => { await halo.themeMode(mode); host.report(`Theme: ${title}`); }),
        }))}
      />

      <SubHeading>Language</SubHeading>
      <Action
        title={`Language: ${LANGUAGES[languageIndex]?.[0]}`}
        onPress={() =>
          host.run('Language', async () => {
            const next = (languageIndex + 1) % LANGUAGES.length;
            const [title, code] = LANGUAGES[next] ?? ['Brand', null];
            await halo.language(code);
            setLanguageIndex(next);
            host.report(`Language: ${title}`);
          })
        }
      />

      <SubHeading>Result screen Share</SubHeading>
      <SmallActions
        actions={CHOICES.map(([title, value]) => ({
          title,
          onPress: () => receiptOptions({ share: value, print }, `Share: ${title}`),
        }))}
      />

      <SubHeading>Result screen Print</SubHeading>
      <SmallActions
        actions={CHOICES.map(([title, value]) => ({
          title,
          onPress: () => receiptOptions({ share, print: value }, `Print: ${title}`),
        }))}
      />

      <SubHeading>Host receipt</SubHeading>
      <Note>With it on, onReceiptRequest hands the SDK your own till slip to print for an approved charge.</Note>
      <SmallActions
        actions={[
          {
            title: host.hostReceipt ? 'Turn host receipt off' : 'Turn host receipt on',
            onPress: () => host.setHostReceipt(!host.hostReceipt),
          },
        ]}
      />
    </Section>
  );
}
