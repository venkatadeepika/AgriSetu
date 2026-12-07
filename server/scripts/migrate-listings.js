const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../models/User");
const Tool = require("../models/Tool");
const Crop = require("../models/Crop");

async function migrate() {
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL is required.");
  await mongoose.connect(process.env.MONGO_URL);
  let users = 0;
  for await (const user of User.find().select("city state").cursor()) {
    const location = { city: user.city || "", state: user.state || "" };
    await Tool.updateMany({ owner: user._id }, { $set: location });
    await Crop.updateMany({ owner: user._id }, { $set: location });
    users++;
  }
  await Promise.all([Tool.createIndexes(), Crop.createIndexes(), User.createIndexes()]);
  console.log(`Backfilled listing locations for ${users} users; search indexes created. No records deleted.`);
}

migrate().catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
