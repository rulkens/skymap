/**
 * App — the eye bench shell. Builds the store once (seeded from the link) and mounts the redux
 * `<Provider>` here, the store's construction site. The canvas fills the window and the parameter
 * panel floats over its left edge; the panel reports how far it reaches, so the eye centres and
 * its labels lay out in what it leaves free, never under it.
 */
import { useMemo, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import type { EyeBenchResources } from '../../../@types/render/EyeBenchResources';
import { installShotHook } from '../../automation/installShotHook';
import { createEyeBenchStore } from '../../store/createEyeBenchStore';
import { initialAppState } from '../../store/initialAppState';
import CellStatusContainer from '../containers/cell/CellStatusContainer';
import ParamPanelContainer from '../containers/params/ParamPanelContainer';
import ScaleBarContainer from '../containers/scale/ScaleBarContainer';
import Viewport from '../Viewport/Viewport';
import styles from './App.module.css';

function App(): ReactNode {
  const { store, resources } = useMemo(() => {
    const resources: EyeBenchResources = {
      canvas: null,
      gpu: null,
      cells: { cell: null, chain: null },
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
        <div className={styles.stage}>
          <Viewport store={store} resources={resources} />
        </div>
        <ParamPanelContainer />
        <ScaleBarContainer className={styles.scaleBar} />
        <CellStatusContainer className={styles.cellStatus} />
      </div>
    </Provider>
  );
}

export default App;
