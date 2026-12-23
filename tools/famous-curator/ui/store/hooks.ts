/** The typed react-redux hooks; only containers import them. */
import { useDispatch, useSelector, useStore } from 'react-redux';
import type { TraceDispatch } from '../../@types/trace/TraceDispatch';
import type { TraceRootState } from '../../@types/trace/TraceRootState';
import type { TraceStore } from '../../@types/trace/TraceStore';

export const useTraceDispatch = useDispatch.withTypes<TraceDispatch>();
export const useTraceSelector = useSelector.withTypes<TraceRootState>();
export const useTraceStore = useStore.withTypes<TraceStore>();
