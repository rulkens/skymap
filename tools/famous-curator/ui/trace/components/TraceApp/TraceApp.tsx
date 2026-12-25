import { useState, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import TraceAppContainer from '../../../containers/trace/TraceAppContainer';
import { createTraceStore } from '../../../store/createTraceStore';

/** The trace view and its store, made anew each time the view is opened. */
function TraceApp(): ReactNode {
  const [{ store, resources }] = useState(createTraceStore);
  return (
    <Provider store={store}>
      <TraceAppContainer resources={resources} />
    </Provider>
  );
}

export default TraceApp;
