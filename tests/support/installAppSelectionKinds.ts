import { APP_SELECTION_KINDS } from '../../src/compositions/appSelectionKinds';
import { installSelectionKinds } from '../../src/services/engine/selection/selectionKindOf';

/** What `createLayers` installs when it boots the app composition, for tests that boot no engine. Pinned by tests/compositions/appSelectionKinds.test.ts. */
export function installAppSelectionKinds(): void {
  installSelectionKinds(APP_SELECTION_KINDS);
}
