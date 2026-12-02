/**
 * SDK and camera: lending the camera around the payment kernel (camera), which
 * cancels a card read if another component opens the camera unannounced,
 * warming the SDK again (prepare), and re-reading the status card.
 */
import { halo } from '../halo';
import { Action, Note, Section } from '../ui';
import type { Harness } from './types';

export default function SdkCameraCard({ harness }: { harness: Harness }) {
  return (
    <Section title="SDK and camera" count={4}>
      <Note>
        Call camera(true) before your own scanner opens the camera and camera(false) after, so the kernel
        doesn't cancel a card read.
      </Note>
      <Action
        title="Borrow the camera"
        onPress={async () => {
          await halo.camera(true);
          harness.report('Camera borrowed: the kernel will let another component use it');
        }}
      />
      <Action
        title="Return the camera"
        onPress={async () => {
          await halo.camera(false);
          harness.report('Camera returned to the kernel');
        }}
      />
      <Action
        title="Prepare the SDK again"
        onPress={async () => {
          await halo.prepare();
          harness.report('Prepared: branding and artwork warmed');
        }}
      />
      <Action
        title="Refresh the status card"
        onPress={async () => {
          await harness.refreshStatus();
          await harness.checkPrinter();
          harness.report('Status refreshed');
        }}
      />
    </Section>
  );
}
