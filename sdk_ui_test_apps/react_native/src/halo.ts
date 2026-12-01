/**
 * The single, app-wide {@link HaloSdkUi} facade instance.
 *
 * Constructed once here and imported by every screen, so all screens drive the
 * SAME facade object. That matters for the event-backed calls: the plugin keeps
 * one native subscription per facade instance for taps, connected-printer and
 * token/receipt events (swap-not-stack), so sharing one instance keeps those
 * subscriptions singular across the whole app rather than one per screen.
 *
 * Android only — this test harness only runs on the MobiPOS MP5. On any other
 * platform the underlying TurboModule is not registered and calls reject; every
 * screen routes its calls through a try/catch helper so a rejection shows on
 * screen instead of crashing.
 */
import { HaloSdkUi, type HDPrinterDevice } from '@halodot/halo-sdk-ui';

/** The shared facade. Import this, do not construct your own. */
export const halo = new HaloSdkUi();

/**
 * A human label for a scanned/selected/tapped printer device — used in lists
 * and status lines. Mirrors the plugin example's `deviceLabel`.
 */
export const deviceLabel = (device: HDPrinterDevice): string =>
  `${device.name} (${device.provider} · ${device.address})`;

/** Renders the NFC tri-state (null = no hardware, true = on, false = off). */
export const nfcLabel = (state: boolean | null): string => {
  switch (state) {
    case null:
      return 'no hardware';
    case true:
      return 'on';
    case false:
      return 'off';
    default:
      return 'unknown';
  }
};
