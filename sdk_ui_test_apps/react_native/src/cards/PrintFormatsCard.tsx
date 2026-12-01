/**
 * Print formats: the kinds of Printable the plugin offers beyond the Printer
 * card's receipt and line of text: device-rendered HTML, centred text, and a
 * structured Receipt that uses every line kind (text, image, QR, barcode,
 * labelled divider, feed).
 */
import {
  BarcodeLine,
  DividerLine,
  FeedLine,
  ImageLine,
  PrintAlign,
  Printable,
  QrLine,
  Receipt,
  TextLine,
} from '@halodot/halo-sdk-ui';

import { Action, Note, Section } from '../ui';
import type { Harness } from './types';

// A 96×96 greyscale checkerboard PNG, so the image line prints without an asset.
const CHECKERBOARD_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAAAAADH8yjkAAAASklEQVR42u3WIQoAAAgEQf//aa2CGAXDGK8MmDaiXba72AEAAGDbvQUAAHwAvAsAAOgiAAAA0EUAAEAXAQAAgC4CAAC6CAAAAMZe4OXvAC7jAZ0AAAAASUVORK5CYII=';

const everyLineKind = () =>
  Printable.receipt(
    new Receipt([
      new TextLine('Every line kind', { size: 34, bold: true, align: PrintAlign.center }),
      new FeedLine(),
      new ImageLine(CHECKERBOARD_PNG),
      new DividerLine({ label: 'TEXT', fill: '-' }),
      new TextLine('Left, body size'),
      new TextLine('Centred', { align: PrintAlign.center }),
      new TextLine('Right', { align: PrintAlign.right }),
      new TextLine('Bold and underlined', { bold: true, underline: true }),
      new DividerLine({ label: 'QR', fill: '-' }),
      new QrLine('https://docs.halodot.io', { size: 200 }),
      new DividerLine({ label: 'BARCODE', fill: '-' }),
      new BarcodeLine('HALO-0001', { symbology: 'code128', showText: true }),
      new DividerLine(),
      new FeedLine(2),
    ]),
  );

export default function PrintFormatsCard({ harness }: { harness: Harness }) {
  return (
    <Section title="Print formats" count={3}>
      <Note>Needs a printer: check or scan for one in the Printer card first.</Note>
      <Action
        title="Print HTML"
        onPress={() =>
          harness.print(
            'HTML',
            Printable.html(
              '<h3 style="text-align:center">HTML receipt</h3>' +
                '<p>Rendered by the device.</p><p><b>Total</b> R10.00</p>',
            ),
          )
        }
      />
      <Action
        title="Print centred text"
        onPress={() => harness.print('centred text', Printable.text('Centred text from haloRnHost', { center: true }))}
      />
      <Action title="Print every line kind" primary onPress={() => harness.print('every line kind', everyLineKind())} />
    </Section>
  );
}
