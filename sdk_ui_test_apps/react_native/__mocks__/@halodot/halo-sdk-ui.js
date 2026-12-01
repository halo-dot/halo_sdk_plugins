/**
 * Jest manual mock for the `@halodot/halo-sdk-ui` plugin.
 *
 * WHY THIS EXISTS (test-only — it does NOT change app behaviour):
 * The real plugin ships ESM under `lib/module/` and, at import time, calls
 * `TurboModuleRegistry.getEnforcing('HaloSdkUi')` — which only resolves inside
 * a running React Native app where the native TurboModule is registered. Under
 * Jest (plain Node, no native module), importing the real package throws before
 * any test can run. This mock stands in for the package so the App render
 * smoke-test (`__tests__/App.test.tsx`) still verifies the component tree
 * mounts. Production and on-device builds use the REAL plugin; only Jest sees
 * this file.
 *
 * Jest resolves a manual mock for a node_modules package by matching this
 * file's path under `__mocks__/` to the import path, so a scoped package lives
 * at `__mocks__/@halodot/halo-sdk-ui.js`.
 *
 * Every facade method is a no-op async stub, and every printable/receipt class
 * is a trivial shape — enough for the screens to import and render. The harness
 * only invokes these methods from button presses, which the render test does
 * not fire, so no behaviour is asserted here beyond "it mounts".
 */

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
  // Auth / payment surface (Phase 4) — no-op stubs so the Token and Payments cards import and
  // renders under Jest. init() resolves to an empty result (not Initialized),
  // so the render smoke-test exercises the "not initialized" branch safely.
  onTokenRequest() {}
  onReceiptRequest() {}
  async init() {
    return {};
  }
  async transact() {
    return {};
  }
  async language() {}
  async themeMode() {}
  async browser() {
    return false;
  }
  async setReceiptOptions() {}

  // Printer surface.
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

// Printable / Receipt / line models — trivial stand-ins carrying their args.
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
