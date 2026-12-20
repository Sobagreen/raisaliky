import { findBestAction } from './ai.js';

self.onmessage = (event) => {
  const { state, options = {}, requestId } = event.data || {};
  try {
    const result = findBestAction(state, { maxDepth: 4, timeMs: 3500, ...options });
    self.postMessage({ requestId, result });
  } catch (error) {
    self.postMessage({ requestId, error: error instanceof Error ? error.message : String(error) });
  }
};
