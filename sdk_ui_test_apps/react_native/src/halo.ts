/** One plugin instance for the whole app, so each callback keeps one native subscription. */
import { HaloSdkUi } from '@halodot/halo-sdk-ui';

export const halo = new HaloSdkUi();
