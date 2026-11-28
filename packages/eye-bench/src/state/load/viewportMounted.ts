import { createAction } from '@reduxjs/toolkit';

/** The canvas is in `resources.canvas`: the load saga's cue to start (a canvas cannot ride an action). */
export const viewportMounted = createAction('eye-bench/viewportMounted');
