/** Stands in for the plugin under Jest, where its native module doesn't exist. */
class HaloSdkUi {
  async sdkInfo() {
    return null;
  }
  async nfc() {
    return null;
  }
  async openNfcSettings() {
    return false;
  }
  async camera() {}
  async deviceInstallationId() {
    return null;
  }
  async forgetRegistration() {}
  async prepare() {}
  onTokenRequest() {}
  onReceiptRequest() {}
  async init() {
    return {};
  }
  async transact() {
    return {};
  }
  async payment() {
    return false;
  }
  async language() {}
  async themeMode() {}
  async browser() {
    return false;
  }
  async setReceiptOptions() {}

  async getPrinter() {
    return null;
  }
  async scanForPrinters() {
    return [];
  }
  async selectPrinter() {}
  async print() {}
  async startPrinterConnect() {}
  async getPairedPrinters() {
    return [];
  }
  async getSelectedPrinter() {
    return null;
  }
  async forgetPrinter() {
    return false;
  }
  async isPrinterBonded() {
    return false;
  }
  async isPrinterReachable() {
    return false;
  }
  async enablePrinterTaps() {
    return false;
  }
  async disablePrinterTaps() {}
  onPrinterConnected() {}
}

class Printable {
  static text(text, options) {
    return new Printable('text', { text, options });
  }
  static html(html, options) {
    return new Printable('html', { html, options });
  }
  static receipt(receipt) {
    return new Printable('receipt', { receipt });
  }
  constructor(type, data) {
    this.type = type;
    this.data = data;
  }
}

class Receipt {
  constructor(lines) {
    this.lines = lines;
  }
}
class TextLine {
  constructor(text, options) {
    this.text = text;
    this.options = options;
  }
}
class ImageLine {
  constructor(base64, options) {
    this.base64 = base64;
    this.options = options;
  }
}
class QrLine {
  constructor(data, options) {
    this.data = data;
    this.options = options;
  }
}
class BarcodeLine {
  constructor(data, options) {
    this.data = data;
    this.options = options;
  }
}
class DividerLine {
  constructor(options) {
    this.options = options;
  }
}
class FeedLine {
  constructor(lines) {
    this.lines = lines;
  }
}

const PrintAlign = { left: 0, center: 1, right: 2 };

module.exports = {
  HaloSdkUi,
  Printable,
  Receipt,
  TextLine,
  ImageLine,
  QrLine,
  BarcodeLine,
  DividerLine,
  FeedLine,
  PrintAlign,
};
