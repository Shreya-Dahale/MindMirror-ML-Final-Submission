export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  // Never log raw request bodies or private journal text (Project Plan 6.2 & API Contract)
  const status = err.statusCode || err.status || 500;
  if (status >= 500) {
    console.error(`[server-error] ${req.method} ${req.path} -> ${err.message}`);
  }
  res.status(status).json({
    error: status >= 500 ? "Internal server error" : err.message,
  });
}
