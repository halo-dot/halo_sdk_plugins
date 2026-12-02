/**
 * The single, app-wide {@link HaloSdkUi} instance.
 *
 * Constructed once and shared, so the event-backed calls (token, receipt and
 * printer-tap callbacks) keep one native subscription each for the whole app.
 */
import { HaloSdkUi } from '@halodot/halo-sdk-ui';

export const halo = new HaloSdkUi();
