# Halo Example App

A React Native test app for the [`@halodot/halo-sdk-ui`](https://www.npmjs.com/package/@halodot/halo-sdk-ui) plugin, which takes payments through Halo's ready-made payment screens (`sdk_ui`).

> **For now, use the updated React plugin, `@halodot/halo-sdk-ui` 0.1.1.** It carries `sdk_ui` 0.0.62-legacy (Halo SDK 4.0.31-legacy), which fixes a failed bring-up being reported as ready and a charge before `init` crashing the app. `package.json` pins the plugin to `0.1.0`, the version published today; change it to `0.1.1` once that's published.

It's one screen: a status card (SDK version, NFC, token, installation id, last outcome, printer), a banner saying what the last action did, and collapsible cards. Android only. All the plugin calls are in [`src/useHost.ts`](src/useHost.ts), one function each; the cards only add buttons.

| Card | What it does |
| --- | --- |
| **Token** | Brings the SDK up (`init`) with a token signed from the config or a fixed token you paste in. See [Getting a token](#getting-a-token) |
| **Payments** | Charge on the SDK's keypad; charge your own amount, full screen or as a sheet; open a payment link (`payment`). Unlocked once the token is verified |
| **Transaction history** | This session's charges and refunds, each with **Print receipt**, and **Refund** (`transact` with `refundOf`) for an approved charge |
| **Printer** | `getPrinter`; connect a Zebra with `startPrinterConnect`, full screen or as a sheet; scanned, paired and selected printers with Select, Reachable?, Bonded? and Forget; NFC printer taps; print a receipt, text, HTML, every line kind or a till slip |
| **Appearance and receipts** | `themeMode` and `language` over the brand file's defaults; `setReceiptOptions` for the result screen's Share and Print; a host receipt from `onReceiptRequest` |
| **Device** | `forgetRegistration`, `camera(true/false)`, `prepare` again |

## Getting up and running

You need Node 22.11 or later, JDK 17 or later, the Android SDK, and an NFC-capable Android phone with USB debugging on. The screen and the printer and device calls also work on an emulator, but a charge needs NFC.

1. **Install the packages.**

   ```bash
   npm install
   ```

2. **Add your AWS keys** to `android/local.properties`, so Gradle can download `sdk_ui` from Halo's Maven repository:

   ```properties
   aws.accesskey=<your access key>
   aws.secretkey=<your secret>
   ```

   If you're using temporary credentials, such as an SSO session's, also add `aws.token=<your session token>`, and replace all three when they expire.

3. **Add your portal config** to `dev-token/config.json` if you want the app to sign its own tokens. See [Getting a token](#getting-a-token).

4. **Run it**, with your phone connected:

   ```bash
   npm run android
   ```

   This starts Metro if it isn't running, builds the app and installs it.

5. **Allow the permissions** when the app asks.

`.gitignore` keeps `local.properties` and `dev-token/config.json` out of git.

## Getting a token

The SDK asks the app for a JWT through `onTokenRequest`. The Token card supplies one two ways:

- **From the config:** the app signs a 15-minute RS512 JWT from `dev-token/config.json` whenever the SDK asks. When the file is in place, the app brings the SDK up with it on start.
- **Use a fixed token:** paste a valid JWT signed with the required claims and tap **Use this token**. It's used as-is and isn't refreshed, so paste a new one when it expires. We recommend your backend signs the JWT and `onTokenRequest` returns it, so the app never holds the private key.

The status card's **Token** row reads **No token**, **Checking…**, then **Verified** or **Not verified**, and the charge buttons stay disabled until it says **Verified**.

### Setting up the config

From the [Halo Developer Portal](https://developerportal.halodot.io/):

1. Add your issuer. The portal gives you a private key and shows a `Config` block.
2. Copy [`dev-token/config.example.json`](dev-token/config.example.json) to `dev-token/config.json` and fill in each value from the portal: `PRIVATE_KEY_PEM` (the private key, `BEGIN PRIVATE KEY`, on one line with `\n` for line breaks), `ISSUER` → `issuer`, `USERNAME` → `username`, `MERCHANT_ID` → `merchantId`, `HOST` → `host`, `AUD` → `aud`, `KSK` → `ksk`. Copy the values only, without the Kotlin `"""` quotes; keep the curly braces in the merchant ID if the portal shows them.
3. Build and run on a real device.

`tool/generate-dev-token.js` runs before every Android build (and before `npm start`) and bundles `config.json` into debug builds as `build/config/dev-token.json`. Release builds get none. If you edit `config.json` while Metro is running, run `npm run dev-token` and reload the app.

## The brand file

`sdk_ui` reads its colours, language and result-screen options from [`android/app/src/main/assets/halo/brand.json`](android/app/src/main/assets/halo/brand.json), which explains each key. Every key is optional. For everything it can hold, see **Branding** in the [plugin's README](https://www.npmjs.com/package/@halodot/halo-sdk-ui).

## Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Bundles `dev-token/config.json`, then starts Metro |
| `npm run android` | Builds, installs and launches the app |
| `npm run dev-token` | Re-bundles `dev-token/config.json` after you edit it, then reload the app |
| `npm test` / `npm run lint` | Jest and ESLint |