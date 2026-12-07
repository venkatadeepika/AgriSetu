const express = require("express");
const path = require("path");
const fs = require("fs");
const { randomBytes } = require("crypto");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const { createApp } = require("./app");
const { seed } = require("./seed");
let mongo;

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Demo login is forbidden in production.");
  const build = path.join(__dirname, "..", "build");
  if (!fs.existsSync(path.join(build, "index.html"))) throw new Error("Run npm run build before npm run demo.");
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri("agrisetu-demo"));
  await Promise.all(["User", "Tool", "Crop", "Booking"].map((name) => require(`./models/${name}`).createIndexes()));
  const { owner, renter } = await seed();
  const sessions = new Map();
  const verifyToken = async (token) => {
    const session = sessions.get(token);
    if (!session || session.expires < Date.now()) throw new Error("Invalid demo session");
    return session.identity;
  };
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "4kb" }));
  app.get("/api/config", (req, res) => res.json({ demo: true }));
  app.post("/api/demo/login", (req, res) => {
    if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) ||
        !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.get("origin") || "") ||
        !["owner", "renter"].includes(req.body.role)) {
      return res.status(403).json({ error: "Demo login is restricted to this local browser." });
    }
    if (sessions.size >= 100) {
      for (const [key, value] of sessions) if (value.expires < Date.now()) sessions.delete(key);
      if (sessions.size >= 100) return res.status(429).json({ error: "Demo session limit reached. Restart the demo." });
    }
    const user = req.body.role === "owner" ? owner : renter;
    const token = randomBytes(32).toString("hex");
    sessions.set(token, { identity: { uid: user.firebaseUid, phone_number: user.phoneNumber }, expires: Date.now() + 3600000 });
    res.json({ token });
  });
  app.use(createApp({ verifyToken }));
  app.use(express.static(build));
  app.get("*", (req, res) => res.sendFile(path.join(build, "index.html")));
  const port = Number(process.env.PORT || 4173);
  const server = app.listen(port, "127.0.0.1", () => console.log(`LOCAL DEMO: http://127.0.0.1:${port}/share (temporary sample data; no real SMS or payments)`));
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close(async () => {
    await mongoose.disconnect();
    await mongo.stop();
    process.exit(0);
  }));
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
  process.exitCode = 1;
});
