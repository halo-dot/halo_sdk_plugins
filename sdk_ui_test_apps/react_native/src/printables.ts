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

import type { Payment } from './useHost';

/** A structured receipt, laid out by the SDK for a MobiPOS or a Zebra. */
export const receipt = (): Printable =>
  Printable.receipt(
    new Receipt([
      new TextLine('Halo Dot', { size: 34, bold: true, align: PrintAlign.center }),
      new FeedLine(),
      new TextLine('Approved', { align: PrintAlign.center }),
      new DividerLine(),
      new TextLine('Amount   R10.00'),
      new TextLine('Card     **** 1234'),
      new TextLine('Auth     A1B2C3'),
      new DividerLine(),
      new QrLine('example-receipt', { size: 240 }),
      new FeedLine(2),
    ]),
  );

export const lineOfText = (): Printable => Printable.text('Hello from @halodot/halo-sdk-ui');

export const html = (): Printable =>
  Printable.html('<h3 style="text-align:center">HTML receipt</h3><p><b>Total</b> R10.00</p>');

const CHECKERBOARD_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAAAAADH8yjkAAAASklEQVR42u3WIQoAAAgEQf//aa2CGAXDGK8MmDaiXba72AEAAGDbvQUAAHwAvAsAAOgiAAAA0EUAAEAXAQAAgC4CAAC6CAAAAMZe4OXvAC7jAZ0AAAAASUVORK5CYII=';

/** Every line kind: text, image, QR, barcode, labelled divider and feed. */
export const everyLineKind = (): Printable =>
  Printable.receipt(
    new Receipt([
      new TextLine('Every line kind', { size: 34, bold: true, align: PrintAlign.center }),
      new ImageLine(CHECKERBOARD_PNG),
      new DividerLine({ label: 'QR', fill: '-' }),
      new QrLine('https://halodot.io', { size: 200 }),
      new DividerLine({ label: 'Barcode', fill: '-' }),
      new BarcodeLine('123456789012', { symbology: 'code128', showText: true }),
      new DividerLine({ fill: '=' }),
      new TextLine('Right aligned', { align: PrintAlign.right }),
      new FeedLine(2),
    ]),
  );

/** A till slip as a till hands it back, HTML artefacts and all: `clean` strips them. */
export const tillSlip = (): Printable =>
  Printable.text(
    [
      'Example Store Branch 000 000 0000&#xd;',
      '--------------TAX INVOICE---------------&#xd;',
      'EXAMPLE PRODUCT 000000             00.00#&#xd;',
      'TOTAL (1 item)                     00.00&#xd;',
      'Tap to Pay Contactless             00.00&#xd;',
      '  REF: 00000000&#xd;',
      '----------------------------------------&#xd;',
      '   Thank you for shopping at Demo Store   &#xd;',
      ' &#xd;',
    ].join('\n'),
    { clean: true },
  );

/** A charge's receipt, with its haloReference as a Code 128 barcode. */
export const paymentReceipt = (payment: Payment): Printable =>
  Printable.receipt(
    new Receipt([
      new TextLine('Halo Dot', { size: 34, bold: true, align: PrintAlign.center }),
      new TextLine(payment.outcome, { align: PrintAlign.center }),
      new DividerLine(),
      new TextLine(`Amount   ${payment.currency} ${payment.amount ?? '-'}`),
      new TextLine(`Card     ${payment.maskedPan ?? '-'}`),
      new TextLine(`Auth     ${payment.authCode ?? '-'}`),
      new DividerLine(),
      new BarcodeLine(payment.haloReference ?? '-', { symbology: 'code128', showText: true }),
      new FeedLine(2),
    ]),
  );
