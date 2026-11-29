// Central error handling + validation helpers.
// Every API error goes through this shape: { error: "human message", details? }
function errorHandler(err, req, res, _next) {
  // Multer upload rejections carry no status, so without this they surface
  // as a vague 500. A wrong file type or an oversized file is really a 400,
  // and the file-type message is already plain English.
  if (!err.status && err.code === 'LIMIT_FILE_SIZE') { err.status = 400; err.message = 'This file is too large. Please upload a smaller file.'; }
  if (!err.status && /only \.csv/i.test(err.message || '')) err.status = 400;
  const status = err.status || err.statusCode || 500;
  const message = status >= 500 ? 'Something went wrong on the server.' : (err.message || 'Request failed.');
  console.error(`[error] ${req.method} ${req.path} -> ${status}: ${err.message}`);
  res.status(status).json({ error: message, ...(err.details ? { details: err.details } : {}) });
}

function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
}

// Joi validation middleware: validate req.body against a schema.
function validateBody(schema) {
  return (req, res, next) => {
    const { value, error } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      const err = new Error('Validation failed.');
      err.status = 400;
      err.details = error.details.map((d) => d.message);
      return next(err);
    }
    req.body = value;
    return next();
  };
}

// Small input sanitiser: trim strings, strip NUL bytes.
function sanitise(obj) {
  if (typeof obj === 'string') return obj.replace(/\0/g, '').trim();
  if (Array.isArray(obj)) return obj.map(sanitise);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) out[k] = sanitise(v);
    return out;
  }
  return obj;
}

module.exports = { errorHandler, notFound, validateBody, sanitise };
