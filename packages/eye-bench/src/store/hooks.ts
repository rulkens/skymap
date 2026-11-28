/**
 * Typed react-redux hooks. `react-redux` is imported HERE, in App.tsx (the `<Provider>`) and
 * nowhere else in this package: components reach the store through the containers.
 */
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import type { AppDispatch } from '../../@types/store/AppDispatch';
import type { RootState } from '../../@types/store/RootState';

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
