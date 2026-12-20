import { runTournament } from './tournament.js';

self.onmessage = async (event) => {
  const { runId, matchups } = event.data || {};
  try {
    const result = await runTournament(matchups, {
      onProgress(progress) {
        // Game results are compact; full states stay inside the report files.
        self.postMessage({ runId, type: 'progress', progress });
      },
    });
    const { archive, ...report } = result;
    self.postMessage({ runId, type: 'complete', report, archive }, [archive]);
  } catch (error) {
    self.postMessage({
      runId,
      type: 'error',
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
