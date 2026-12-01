# Halo Example App

A React Native test app for the [`@halodot/halo-sdk-ui`](https://www.npmjs.com/package/@halodot/halo-sdk-ui) plugin, which takes payments through Halo's ready-made payment screens (`sdk_ui`).

> **For now, use the updated React plugin, `@halodot/halo-sdk-ui` 0.1.1.** It carries `sdk_ui` 0.0.62-legacy (Halo SDK 4.0.31-legacy), which fixes a failed bring-up being reported as ready and a charge before `init` crashing the app. `^0.1.0` in `package.json` picks it up once it's published.

It's one screen: a status card (SDK version, NFC, token, installation id, last outcome, printer), a banner saying what the last action did, and collapsible cards. Android only.

| Card | What it does |
| --- | --- |
| **Token** | Gets the SDK a token and brings it up, three ways. See [Getting a token](#getting-a-token) |
| **Payments** | Charge on the SDK's own keypad; charge any amount (1.00 by default) in ZAR, GBP, EUR or USD, full screen or as a sheet; refund to the card by `haloReference`, with installments; open a payment link in the SDK. Charges and refunds unlock once the Token row says **Verified** |
| **Device and settings** | Open NFC settings, open a link in the browser, forget the terminal registration |
| **Printer** | Check for a printer, scan for a Zebra, listen for printer taps, print a structured receipt or a line of text |
| **Sample till slips** | Print two raw till slips, as they are or centred |

Under **More from the plugin**, the rest of what the plugin offers:

| Card | What it does |
| --- | --- |
| **Transaction history** | Every charge and refund this session, each with **Print receipt** and, when approved, **Refund**. Shows fake samples until there's a real charge |
| **Appearance and language** | Payment screens light, dark, following the device or the brand; any of the SDK's seven languages, or reset |
| **Receipts** | Result screen Share and Print on, off or following the brand (`setReceiptOptions`); a host receipt from `onReceiptRequest`, on or off |
| **Printer pairing** | The SDK's printer connect flow, full screen or as a sheet; scanned, paired and selected printers, each with Select, Reachable?, Bonded? and Forget |
| **Print formats** | HTML, centred text, and a receipt using every line kind: text, image, QR, barcode, labelled divider and feed |
| **SDK and camera** | Borrow and return the camera, prepare the SDK again, refresh the status card |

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

3. **Pick how the app gets its token.** See [Getting a token](#getting-a-token). Method A needs [files from the developer portal](#method-a-sign-it-on-the-device) before you build.

4. **Run it**, with your phone connected:

   ```bash
   npm run android
   ```

   This starts Metro if it isn't running, builds the app and installs it.

5. **Allow the permissions** when the app asks.

`.gitignore` keeps `local.properties`, `dev-token/config.json` and `*.pem` out of git.

## Getting a token

The SDK asks the app for a JWT through `onTokenRequest`. The Token card has three ways to supply one:

| Method | What you do | Token lifetime |
| --- | --- | --- |
| **A. Sign it on the device** | Put your portal config and private key in `dev-token/`, build, then tap **Sign and use**. | Signs a new one whenever the SDK asks |
| **B. Log in** | Type a Go QA merchant username and PIN, then tap **Log in**. The app calls the Go QA auth server for a token. | Logs in again when it nears expiry |
| **C. Provide a token** | Paste a JWT from the portal or your own backend, then tap **Use this token**. | Static: paste a new one after about 15 minutes |

When Method A's files are in place, the app brings the SDK up with them on start. Otherwise the banner asks you to pick a method. Once `init` succeeds, the status card's **Token** row turns to **Verified** with the method used, and you can take a payment. Until then it reads **No token**, and **Not verified** if the SDK refused it. A charge on Go QA is a real tap.

### Method A: sign it on the device

Your developer-portal values and private key are built into a debug build, and the app signs its own 15-minute RS512 JWT whenever the SDK asks.

1. **Get your Halo values.** On the [Halo Developer Portal](https://developerportal.dev.haloplus.io/), add your issuer. The portal downloads your private key and shows a `Config` block.
2. **Add your private key.** Save it as `dev-token/private_key.pem`.
3. **Add your details.** Copy [`dev-token/config.example.json`](dev-token/config.example.json) to `dev-token/config.json`, and fill in each value from the portal's `Config` block:

   | Portal        | `config.json` |
   | ------------- | ------------- |
   | `ISSUER`      | `issuer`      |
   | `USERNAME`    | `username`    |
   | `MERCHANT_ID` | `merchantId`  |
   | `HOST`        | `host`        |
   | `AUD`         | `aud`         |
   | `KSK`         | `ksk`         |

4. **Build and run** as usual. The Token card shows who it will sign as. Tap **Sign and use**.

`tool/generate-dev-token.js` runs before every Android build (and before `npm start`) and writes `build/config/dev-token.json`, which `src/devToken.ts` reads. If a file is missing or still has `{{…}}` placeholders, the app still builds and the Token card says what's missing. If you edit either file while Metro is running, run `npm run dev-token` and reload the app.

Release builds never get the key, so they can't use Method A. A real host signs its JWTs on its own backend.

## The brand file

`sdk_ui` reads its appearance and addressing from `halo/brand.json` in the app's assets. This app generates it at build time for the **go** brand's **qa** environment, from files copied out of halo_verse:

```
config/go/
  config.json        copied verbatim from halo_verse config/go/config.json
  assets/logo.svg    the brand wordmark
  assets/icon.svg    the brand icon
```

The Gradle task `generateBrand` (or `npm run brand:go:qa`) runs `tool/generate-brand.js`. It resolves the qa environment through `scripts/defines.sh`, a copy of halo_verse's resolver, and writes `brand.json` and the two marks to `android/app/build/generated/brand/assets/halo/`. That folder is registered as an assets folder in `android/app/build.gradle`, so the files land in the APK; nothing is written into the tracked source tree.

This ports only the SDK's brand from halo_verse's `tool/brand.dart`: not app icons, launch screens, language overrides or fonts. `logo.svg` keeps its `{{PRIMARY}}`, `{{SECONDARY}}` and `{{ONSURFACE}}` placeholders on purpose; the SDK fills them in from the palette when it draws them. The encrypted keystore files in halo_verse's `config/go/` are not copied and must never be.

For what `brand.json` can hold, see **Branding** in the [plugin's README](https://www.npmjs.com/package/@halodot/halo-sdk-ui).

## Scripts

| Script | What it does |
| --- | --- |
| `npm start` | Bundles `dev-token/` for Method A, then starts Metro |
| `npm run android` | Builds, installs and launches the app |
| `npm run dev-token` | Re-bundles `dev-token/` after you edit it, then reload the app |
| `npm run brand:go:qa` | Regenerates the brand file without a Gradle build |
| `npm test` / `npm run lint` | Jest and ESLint |

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `Access key cannot be null` | `android/local.properties` is missing or has no `aws.accesskey` |
| `ExpiredToken` / `InvalidToken` | Your temporary AWS credentials have expired, so replace the key, secret and token |
| `Requested internal only, but not enough space` | The device is full. Uninstall an app or clear space on it |
| **Sign and use** is greyed out | `dev-token/` isn't set up, or this is a release build. The line above the button says which. See [Method A](#method-a-sign-it-on-the-device) |
| Charge and refund buttons are greyed out | No token has been verified yet. Get one in the Token card until the **Token** row says **Verified** |
| `SDK not ready: … System Not Initialised` | The device has no NFC (an emulator, say), so the payment kernel can't start. Use an NFC phone |
| Red screen: `Unable to load script` | The phone can't reach Metro, usually after it was unplugged. Plug it back in and run `adb reverse tcp:8081 tcp:8081` |
