/**
 * App — the eye bench shell. Builds the store once (seeded from the link) and mounts the redux
 * `<Provider>` here, the store's construction site. The parameter panel owns the left column and
 * the stage (canvas and scale bar) fills the rest, so the eye and its labels lay out beside the
 * panel, never under it.
 */
import { useMemo, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import type { EyeBenchResources } from '../../../@types/render/EyeBenchResources';
import { installShotHook } from '../../automation/installShotHook';
import { createEyeBenchStore } from '../../store/createEyeBenchStore';
import { initialAppState } from '../../store/initialAppState';
import ParamPanelContainer from '../containers/params/ParamPanelContainer';
import ScaleBarContainer from '../containers/scale/ScaleBarContainer';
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
      <div className={styles.root}>
        <ParamPanelContainer />
        <div className={styles.stage}>
          <Viewport store={store} resources={resources} />
          <ScaleBarContainer className={styles.scaleBar} />
        </div>
      </div>
    </Provider>
  );
}

export default App;
