# haloRnHost

A React Native test app for the [`@halodot/halo-sdk-ui`](https://www.npmjs.com/package/@halodot/halo-sdk-ui) plugin, which takes payments through Halo's ready-made payment screens (`sdk_ui`).

It calls every public method of the plugin from four tabs and shows each result on screen. It's a developer harness, not production UI. Android only.

| Tab | What it exercises |
| --- | --- |
| **Printers** | The whole printer surface on the MobiPOS built-in printer or a Zebra: detect, scan, select, connect, print text, HTML and structured receipts |
| **Transactions** | A list of fake transactions, each with **Print receipt**, building a structured `Receipt` |
| **Device** | The calls that need no payment session: `sdkInfo`, `nfc`, `deviceInstallationId`, language, theme, camera, browser, payment links |
| **Pay** | Get a token, `init`, then a real card charge with `transact` |

## Getting up and running

You need Node 22.11 or later, JDK 17 or later, the Android SDK, and an NFC-capable Android phone with USB debugging on. The Printers and Device tabs also work on an emulator, but Pay needs NFC.

1. **Install the packages.**

   ```bash
   npm install
   ```

2. **Add your AWS keys** to `android/local.properties`, so Gradle can download `sdk_ui` from Halo's Maven repository. Add `aws.token` only if your keys are temporary ones, and replace all three when they expire (S3 answers `ExpiredToken`):

   ```properties
   aws.accesskey=<your access key>
   aws.secretkey=<your secret>
   aws.token=<your token>
   ```

3. **Pick how Pay gets its token.** See [Getting a token](#getting-a-token). Method C needs [files from the developer portal](#method-c-sign-it-on-the-device) before you build.

4. **Run it**, with your phone connected:

   ```bash
   npm run android
   ```

   This starts Metro if it isn't running, builds the app and installs it.

5. **Allow the permissions** when the app asks.

`.gitignore` keeps `local.properties`, `dev-token/config.json` and `*.pem` out of git.

## Getting a token

The SDK asks the app for a JWT through `onTokenRequest`. The Pay tab has three ways to supply one:

| Method | What you do | Token lifetime |
| --- | --- | --- |
| **A. Log in** | Type a Go QA merchant username and PIN, then tap **Log in**. The app calls the Go QA auth server for a token. | Logs in again when it nears expiry |
| **B. Provide a token** | Paste a JWT from the portal or your own backend, then tap **Use this token**. | Static: paste a new one after about 15 minutes |
| **C. Sign it on the device** | Put your portal config and private key in `dev-token/`, build, then tap **Sign and use**. Works the same way as the [MAUI test app](../maui/README.md). | Signs a new one whenever the SDK asks |

Once `init` reports `Initialized`, the charge buttons are enabled. Keep amounts small: a charge on Go QA is a real tap.

### Method C: sign it on the device

Your developer-portal values and private key are built into a debug build, and the app signs its own 15-minute RS512 JWT, with the same claims as the MAUI app, whenever the SDK asks.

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

4. **Build and run** as usual. The Pay tab shows who it will sign as. Tap **Sign and use**.

`tool/generate-dev-token.js` runs before every Android build (and before `npm start`) and writes `build/config/dev-token.json`, which `src/devToken.ts` reads. If a file is missing or still has `{{…}}` placeholders, the app still builds and the Pay tab says what's missing. If you edit either file while Metro is running, run `npm run dev-token` and reload the app.

Release builds never get the key, so they can't use Method C. A real host signs its JWTs on its own backend.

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
| `npm start` | Bundles `dev-token/` for Method C, then starts Metro |
| `npm run android` | Builds, installs and launches the app |
| `npm run dev-token` | Re-bundles `dev-token/` after you edit it, then reload the app |
| `npm run brand:go:qa` | Regenerates the brand file without a Gradle build |
| `npm test` / `npm run lint` | Jest and ESLint |

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `Access key cannot be null` | `android/local.properties` is missing or has no `aws.accesskey` |
| `ExpiredToken` / `InvalidToken` | Your temporary AWS keys have expired, so replace all three |
| `Requested internal only, but not enough space` | The device is full. Uninstall an app or clear space on it |
| **Sign and use** is greyed out | `dev-token/` isn't set up, or this is a release build. The line above the button says which. See [Method C](#method-c-sign-it-on-the-device) |
