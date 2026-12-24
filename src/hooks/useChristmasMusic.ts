import { useSyncExternalStore } from 'react';
import { getMusicState, subscribeMusic, type MusicState } from '../lib/christmasMusic';

/** Live view of the single app-wide music player. */
export function useChristmasMusic(): MusicState {
  return useSyncExternalStore(subscribeMusic, getMusicState, getMusicState);
}
