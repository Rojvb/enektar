import { useContext } from 'react';
import { DataContext } from './dataContext';
import type { DataState } from './dataContext';

export type { DataState } from './dataContext';

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>');
  return ctx;
}
