const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const mongoose = require("mongoose");
const { createApp } = require("./app");
const { firebaseVerifier } = require("./auth");

async function main() {
  if (process.env.DEMO_MODE === "true") throw new Error("Use npm run demo for the isolated local demo. Production cannot enable demo authentication.");
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL is required.");
  if (!process.env.FIREBASE_PROJECT_ID) throw new Error("FIREBASE_PROJECT_ID and Application Default Credentials are required.");
  await mongoose.connect(process.env.MONGO_URL, { serverSelectionTimeoutMS: 10000 });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") throw new Error("Bookings require a MongoDB replica set or sharded cluster.");
  await Promise.all(["User", "Tool", "Crop", "Booking"].map((name) => require(`./models/${name}`).createIndexes()));
  const app = createApp({ verifyToken: firebaseVerifier() });
  const server = app.listen(Number(process.env.PORT || 6000), () => console.log("AgriSetu API ready"));
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    }));
  }
}

main().catch(async (error) => { console.error(error); await mongoose.disconnect(); process.exitCode = 1; });
