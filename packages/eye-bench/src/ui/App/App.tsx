/**
 * App — the eye bench shell. Builds the store once (seeded from the link) and mounts the redux
 * `<Provider>` here, the store's construction site. The canvas fills the window; the parameter
 * panel floats over it.
 */
import { useMemo, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import type { EyeBenchResources } from '../../../@types/render/EyeBenchResources';
import { installShotHook } from '../../automation/installShotHook';
import { createEyeBenchStore } from '../../store/createEyeBenchStore';
import { initialAppState } from '../../store/initialAppState';
import ParamPanelContainer from '../containers/params/ParamPanelContainer';
import Viewport from '../Viewport/Viewport';
import styles from './App.module.css';

function App(): ReactNode {
  const { store, resources } = useMemo(() => {
    const resources: EyeBenchResources = {
      canvas: null,
      gpu: null,
      panel: null,
      environment: null,
      frameWaiters: [],
    };
    const store = createEyeBenchStore(resources, initialAppState(window.location.search));
    installShotHook(resources, store);
    return { store, resources };
  }, []);

  return (
    <Provider store={store}>
      <Viewport store={store} resources={resources} />
      <div
        className={styles.panelCorner}
        ref={(element) => {
          resources.panel = element;
        }}
      >
        <ParamPanelContainer />
      </div>
    </Provider>
  );
}

export default App;
