const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const { createApp } = require("../app");
const User = require("../models/User");
const Tool = require("../models/Tool");

async function benchmark() {
  let mongo;
  try {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(mongo.getUri("agrisetu-benchmark"));
    await Tool.createIndexes();
    const user = await User.create({ number: 9000000099, city: "Pune", state: "Maharashtra" });
    await Tool.insertMany(Array.from({ length: 1000 }, (_, index) => ({
      owner: user._id, name: `Tractor ${index}`, type: "Tractors", price: 7000,
      description: "Benchmark fixture", city: index % 10 === 0 ? "Pune" : "Nashik", state: "Maharashtra",
      file: { data: Buffer.alloc(16384, 1), contentType: "image/png" }
    })));
    const app = createApp({ verifyToken: async () => { throw new Error("No authentication in benchmark"); } });
    const filter = { city: "Pune", type: "Tractors" };
    const legacy = await Tool.find(filter).collation({ locale: "en", strength: 2 })
      .select("_id owner type price description file createdAt updatedAt __v")
      .sort({ createdAt: -1, _id: -1 }).limit(12);
    const before = Buffer.byteLength(JSON.stringify({ savedTools: legacy }));
    const measurements = [];
    let response;
    for (let index = 0; index < 12; index++) {
      response = await request(app).get("/api/tool").query({ ...filter, limit: 12 }).expect(200);
      measurements.push(Number(response.headers["server-timing"].match(/dur=([\d.]+)/)[1]));
    }
    const after = Buffer.byteLength(JSON.stringify(response.body));
    const reduction = (1 - after / before) * 100;
    assert.ok(reduction > 90, "Metadata response must reduce same-page JSON by >90% for 16 KiB fixtures.");
    assert.equal(response.body.pagination.total, 100);
    measurements.sort((a, b) => a - b);
    const plan = await Tool.find(filter).collation({ locale: "en", strength: 2 }).sort({ createdAt: -1, _id: -1 }).limit(12).explain("executionStats");
    assert.match(JSON.stringify(plan.queryPlanner.winningPlan), /IXSCAN/);
    console.log(JSON.stringify({
      fixture: "1000 listings; 16 KiB image each; same 12-item page, excluding separate image downloads",
      previousPageJsonBytes: before, metadataPageJsonBytes: after, jsonReductionPercent: Number(reduction.toFixed(2)),
      previousCityFilterMetadataRequestsFor12Listings: 13, newMetadataRequests: 1,
      indexedDocumentsExamined: plan.executionStats.totalDocsExamined,
      searchP95Ms: measurements[Math.ceil(measurements.length * .95) - 1]
    }, null, 2));
  } finally { await mongoose.disconnect(); if (mongo) await mongo.stop(); }
}
benchmark().catch((error) => { console.error(error); process.exitCode = 1; });
