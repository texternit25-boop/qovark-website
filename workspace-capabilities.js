(function (root) {
  async function loadWorkspaceCapabilities(apiBase, expectedMode = 'production', fetcher = root.fetch) {
    const features = ['analysis', 'reports', 'texter'];
    const result = {
      mode: null, analysis: false, reports: false, texter: false,
      processing: {analysis: false, reports: false, texter: false}
    };
    try {
      const response = await fetcher(apiBase + '/api/workspace/capabilities', {
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3500)
      });
      if (!response.ok) return result;
      const data = await response.json();
      if (data?.version !== 1 || data.mode !== expectedMode) return result;
      result.mode = data.mode;
      for (const feature of features) {
        result[feature] = data[feature] === true;
        result.processing[feature] = result[feature] && expectedMode === 'test' &&
          data.credits === 'simulated' && data.processing?.[feature] === true;
      }
      result.texter = result.reports && result.texter;
      result.processing.texter = result.texter && result.processing.texter;
    } catch {
      // Older or unavailable API. Keep the existing workspace usable.
    }
    return result;
  }

  if (typeof module === 'object' && module.exports) module.exports = loadWorkspaceCapabilities;
  else root.loadWorkspaceCapabilities = loadWorkspaceCapabilities;
})(globalThis);
