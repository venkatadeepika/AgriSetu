const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { randomUUID } = require("crypto");
const mongoose = require("mongoose");
const { authentication } = require("./auth");
const { HttpError } = require("./errors");

function createApp({ verifyToken }) {
  const app = express();
  app.disable("x-powered-by");
  if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
  app.use(helmet({ contentSecurityPolicy: { directives: {
    "img-src": ["'self'", "data:", "blob:", "https://wallpaperaccess.com", "https://img.freepik.com", "https://img.magnific.com"],
    "script-src": ["'self'", "https://unpkg.com"]
  } } }));
  app.use((req, res, next) => {
    req.id = randomUUID();
    res.set("X-Request-ID", req.id);
    const started = Date.now();
    res.on("finish", () => console.log(JSON.stringify({
      event: "request", requestId: req.id, method: req.method,
      path: req.path, status: res.statusCode, durationMs: Date.now() - started
    })));
    next();
  });
  app.use(express.json({ limit: "64kb" }));
  app.use("/api", rateLimit({ windowMs: 60000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: "Too many requests. Please retry in a minute." }) }));
  app.get("/api/health", (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "unavailable" });
  });
  app.get("/api/config", (req, res) => res.json({ demo: false }));
  const auth = authentication(verifyToken);
  app.use(require("./router/user")(auth));
  app.use(require("./router/tool")(auth));
  app.use(require("./router/crop")(auth));
  app.use(require("./router/bookings")(auth));
  app.use(require("./router/orders"));
  app.use("/api", (req, res, next) => next(new HttpError(404, "API endpoint not found.")));
  app.use((error, req, res, next) => {
    console.error(JSON.stringify({ event: "request_error", requestId: req.id, message: error.message }));
    const status = error.status || (error.code === "LIMIT_FILE_SIZE" ? 413 : error.name === "MulterError" ? 400 : error.code === 11000 ? 409 : error.name === "ValidationError" ? 400 : 500);
    res.status(status).json({ error: status === 500 ? "The request could not be completed. Please retry." : error.message, requestId: req.id });
  });
  return app;
}

module.exports = { createApp };
