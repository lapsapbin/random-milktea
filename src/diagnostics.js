export function createDiagnosticsSnapshot({
  auth,
  submission,
  environment,
}) {
  let authStatus = "unavailable";

  if (!auth.initialized) {
    authStatus = "initializing";
  } else if (auth.userId) {
    authStatus = "anonymous";
  } else if (auth.error) {
    authStatus = "local-fallback";
  }

  return Object.freeze({
    authStatus,
    submissionStatus: submission.status,
    environment: Object.freeze({
      mode: environment.mode,
      isProduction: environment.isProduction,
      hostname: environment.hostname,
      supabaseConfigured: environment.supabaseConfigured,
    }),
  });
}

export function installDiagnostics({
  state,
  windowObject = window,
  environment = {},
}) {
  const resolvedEnvironment = {
    mode: environment.mode ?? import.meta.env?.MODE ?? "unknown",
    isProduction:
      environment.isProduction ?? import.meta.env?.PROD ?? false,
    hostname: environment.hostname ?? windowObject.location.hostname,
    supabaseConfigured:
      environment.supabaseConfigured ??
      Boolean(
        import.meta.env?.VITE_SUPABASE_URL &&
          import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY,
      ),
  };

  return function refreshDiagnostics() {
    const snapshot = createDiagnosticsSnapshot({
      auth: state.auth,
      submission: state.submission,
      environment: resolvedEnvironment,
    });

    windowObject.__RANDOM_MILKTEA_DIAGNOSTICS__ = snapshot;
    return snapshot;
  };
}
