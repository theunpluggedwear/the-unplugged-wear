'use client';

import React, { useRef } from 'react';
import { useToast } from '@/components/providers/ToastProvider';
import { asyncReducer, initialAsyncState, isAsyncBusy } from './asyncMachine';
import type { SaveAction } from './asyncMachine';

export type RunSaveGuarded = <T>(
  action: SaveAction,
  run: () => Promise<T>,
  failureTitle: string
) => Promise<T | null>;

export function useSaveGuards() {
  const { showToast } = useToast();
  const [asyncState, dispatchAsync] = React.useReducer(asyncReducer, initialAsyncState);
  const asyncRequestRef = useRef(0);
  const saving = isAsyncBusy(asyncState);

  const withGuard = async <T,>(
    setFlag: (value: boolean) => void,
    run: () => Promise<T>,
    failureTitle: string
  ): Promise<T | null> => {
    setFlag(true);
    try {
      return await run();
    } catch {
      showToast({ type: 'warning', title: failureTitle, description: 'The request failed. Please try again.' });
      return null;
    } finally {
      setFlag(false);
    }
  };

  const runSaveGuarded: RunSaveGuarded = async <T,>(
    action: SaveAction,
    run: () => Promise<T>,
    failureTitle: string
  ): Promise<T | null> => {
    const requestId = ++asyncRequestRef.current;
    dispatchAsync({ type: 'START', action, id: requestId });
    try {
      return await run();
    } catch {
      showToast({ type: 'warning', title: failureTitle, description: 'The request failed. Please try again.' });
      return null;
    } finally {
      dispatchAsync({ type: 'FINISH', id: requestId });
    }
  };

  return { saving, withGuard, runSaveGuarded };
}
