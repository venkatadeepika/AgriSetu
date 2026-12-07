const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const { createApp } = require("../app");
const User = require("../models/User");
const Tool = require("../models/Tool");
const Crop = require("../models/Crop");
const Booking = require("../models/Booking");

let mongo, app, owner, renter, outsider;
const identities = {
  owner: { uid: "owner", phone_number: "+919000000001" },
  renter: { uid: "renter", phone_number: "+919000000002" },
  outsider: { uid: "outsider", phone_number: "+919000000003" }
};
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6zWQAAAAASUVORK5CYII=", "base64");
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const authorization = (role) => ({ Authorization: `Bearer ${role}` });
const tool = (overrides = {}) => Tool.create({
  owner: owner._id, name: "Test tractor", type: "Tractors", price: 7000,
  description: "Test equipment", city: "Pune", state: "Maharashtra",
  file: { data: png, contentType: "image/png" }, ...overrides
});
const book = (equipment, key, start = 7, end = 10, role = "renter") => request(app).post("/api/bookings")
  .set(authorization(role)).set("Idempotency-Key", key)
  .send({ toolId: String(equipment._id), startDate: day(start), endDate: day(end), totalPaise: 1, owner: renter._id });
const act = (booking, action, role = "owner") => request(app).patch(`/api/bookings/${booking._id}`)
  .set(authorization(role)).send({ action });

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri("agrisetu-tests"));
  await Promise.all([User, Tool, Crop, Booking].map((model) => model.createIndexes()));
  [owner, renter, outsider] = await User.create(Object.entries(identities).map(([name, identity]) => ({
    firebaseUid: identity.uid, number: Number(identity.phone_number.slice(3)), phoneNumber: identity.phone_number,
    name, city: "Pune", state: "Maharashtra"
  })));
  app = createApp({ verifyToken: async (token) => {
    if (!identities[token]) throw Object.assign(new Error("Bad token"), { code: "auth/invalid-id-token" });
    return identities[token];
  } });
}, { timeout: 240000 });
after(async () => { await mongoose.disconnect(); if (mongo) await mongo.stop(); });

test("requires verified tokens instead of browser login flags or supplied owner IDs", async () => {
  await request(app).post("/api/bookings").send({ loginStatus: true }).expect(401);
  await request(app).get("/api/me").set("Authorization", "Bearer invalid").expect(401);
  await request(app).get("/api/me").set(authorization("owner")).expect(200);
  await request(app).post("/api/order").send({ buyer: renter._id }).expect(410);
});

test("registers new verified identities and safely links legacy phone records", async () => {
  identities.newUser = { uid: "new-user", phone_number: "+919000000004" };
  const registered = await request(app).get("/api/me").set(authorization("newUser")).expect(200);
  assert.equal(registered.body.user.firebaseUid, "new-user");
  const legacy = await User.create({ number: 9000000005, city: "Pune" });
  identities.legacy = { uid: "legacy-user", phone_number: "+919000000005" };
  const linked = await request(app).get("/api/me").set(authorization("legacy")).expect(200);
  assert.equal(linked.body.user._id, String(legacy._id));
  identities.wrongOwner = { uid: "different-user", phone_number: identities.owner.phone_number };
  await request(app).get("/api/me").set(authorization("wrongOwner")).expect(403);
});

test("listing creation derives ownership and location from the authenticated user", async () => {
  const response = await request(app).post("/api/tool").set(authorization("owner"))
    .field("owner", String(renter._id)).field("name", "New tractor").field("type", "Tractors")
    .field("price", "3500").field("description", "A new listing").attach("file", png, "photo.png").expect(201);
  assert.equal(response.body.listing.owner, String(owner._id));
  assert.equal(response.body.listing.city, "Pune");
  assert.equal(response.body.listing.file, undefined);
  const image = await request(app).get(response.body.listing.imageUrl).expect(200).expect("Content-Type", /image\/png/);
  assert.deepEqual(image.body, png);
  await request(app).delete("/api/tool").query({ _id: response.body.listing._id }).set(authorization("renter")).expect(403);
  await request(app).delete("/api/tool").query({ _id: response.body.listing._id }).set(authorization("owner")).expect(200);
});

test("rejects disguised uploads and unauthenticated writes", async () => {
  await request(app).post("/api/crop").expect(401);
  await request(app).post("/api/tool").set(authorization("owner"))
    .field("name", "Tractor").field("type", "Tractors").field("price", "100")
    .field("description", "A test").attach("file", Buffer.from("<svg/>"), { filename: "fake.png", contentType: "image/png" }).expect(400);
});

test("returns server-priced date-exclusive bookings and replays idempotent requests", async () => {
  const equipment = await tool();
  const response = await book(equipment, "priced-request").expect(201);
  const booking = response.body.booking;
  assert.equal(booking.dailyRatePaise, 100000);
  assert.equal(booking.totalPaise, 300000);
  assert.equal(booking.owner, String(owner._id));
  const replay = await book(equipment, "priced-request").expect(200);
  assert.equal(replay.body.booking._id, booking._id);
  assert.equal(await Booking.countDocuments({ idempotencyKey: "priced-request" }), 1);
  await book(equipment, "priced-request", 7, 11).expect(409);
  await request(app).delete("/api/tool").query({ _id: String(equipment._id) }).set(authorization("owner")).expect(409);
});

test("concurrent retries produce only one booking", async () => {
  const equipment = await tool();
  const responses = await Promise.all([book(equipment, "same-key"), book(equipment, "same-key")]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 201]);
  assert.equal(await Booking.countDocuments({ idempotencyKey: "same-key" }), 1);
});

test("rejects own-equipment bookings, invalid dates and missing request keys", async () => {
  const equipment = await tool();
  await book(equipment, "own", 7, 10, "owner").expect(403);
  await book(equipment, "past", -2, 1).expect(400);
  await book(equipment, "reversed", 10, 7).expect(400);
  await book(equipment, "long", 7, 100).expect(400);
  await request(app).post("/api/bookings").set(authorization("renter")).set("Idempotency-Key", "bad-date")
    .send({ toolId: String(equipment._id), startDate: "2099-02-30", endDate: "2099-03-05" }).expect(400);
  await request(app).post("/api/bookings").set(authorization("renter"))
    .send({ toolId: String(equipment._id), startDate: day(7), endDate: day(10) }).expect(400);
});

test("only owners approve and concurrent overlapping approvals cannot both succeed", async () => {
  const equipment = await tool();
  const first = (await book(equipment, "overlap-a")).body.booking;
  const second = (await book(equipment, "overlap-b", 8, 11, "outsider")).body.booking;
  await act(first, "approve", "renter").expect(403);
  await act(first, "cancel", "outsider").expect(403);
  const approvals = await Promise.all([act(first, "approve"), act(second, "approve")]);
  assert.deepEqual(approvals.map((response) => response.status).sort(), [200, 409]);
  assert.equal(await Booking.countDocuments({ tool: equipment._id, status: "approved" }), 1);
  await book(equipment, "blocked", 9, 10).expect(409);
});

test("allows adjacent rentals, cancellation releases dates, and terminal states cannot be reopened", async () => {
  const equipment = await tool();
  const first = (await book(equipment, "adjacent-a", 7, 10)).body.booking;
  await act(first, "approve").expect(200);
  const hidden = await request(app).get("/api/tool").query({ _id: String(equipment._id), availableFrom: day(8), availableTo: day(9) }).expect(200);
  assert.equal(hidden.body.pagination.total, 0);
  const available = await request(app).get("/api/tool").query({ _id: String(equipment._id), availableFrom: day(10), availableTo: day(12) }).expect(200);
  assert.equal(available.body.pagination.total, 1);
  const schedule = await request(app).get(`/api/tool/${equipment._id}/availability`).expect(200);
  assert.equal(schedule.body.reservations.length, 1);
  assert.equal(schedule.body.reservations[0].renter, undefined);
  const next = (await book(equipment, "adjacent-b", 10, 12)).body.booking;
  await act(next, "approve").expect(200);
  await act(next, "complete").expect(409);
  await act(first, "cancel", "renter").expect(200);
  await act(first, "approve").expect(409);
  const replacement = (await book(equipment, "replacement", 7, 10)).body.booking;
  await act(replacement, "approve").expect(200);
  const cancelled = await book(equipment, "to-reject", 13, 14);
  await act(cancelled.body.booking, "reject").expect(200);
  await act(cancelled.body.booking, "approve").expect(409);
});

test("owners can complete returned rentals but active rentals cannot be cancelled", async () => {
  const equipment = await tool();
  const historical = await Booking.create({
    tool: equipment._id, owner: owner._id, renter: renter._id, toolName: equipment.name,
    startDate: new Date(day(-3)), endDate: new Date(day(-1)), status: "approved",
    dailyRatePaise: 100000, totalPaise: 200000, idempotencyKey: "historical"
  });
  await act(historical, "cancel", "renter").expect(409);
  await act(historical, "complete").expect(200);
  await act(historical, "complete").expect(409);
  const startingToday = (await book(equipment, "starting-today", 0, 1)).body.booking;
  await act(startingToday, "approve").expect(200);
  await act(startingToday, "cancel", "renter").expect(409);
});

test("booking history is scoped to the current user", async () => {
  const response = await request(app).get("/api/bookings").set(authorization("outsider")).expect(200);
  assert.ok(response.body.bookings.every((booking) => booking.renter._id === String(outsider._id) || booking.owner._id === String(outsider._id)));
  await request(app).get("/api/bookings").expect(401);
});

test("search filters and sorts on the server, bounds pages and excludes image buffers", async () => {
  await Tool.insertMany(Array.from({ length: 240 }, (_, index) => ({
    owner: owner._id, name: `Search ${index}`, type: index % 2 ? "Plough" : "Tractors", price: 1000 + index * 10,
    city: index % 3 ? "Nashik" : "Pune", state: "Maharashtra", description: "Search fixture",
    file: { data: Buffer.alloc(16384, 1), contentType: "image/png" }
  })));
  const response = await request(app).get("/api/tool").query({ city: "nashik", type: "Plough", minPrice: 1500, maxPrice: 3000, sort: "priceAsc", limit: 6 }).expect(200);
  assert.equal(response.body.savedTools.length, 6);
  assert.ok(response.body.savedTools.every((item) => item.city === "Nashik" && item.type === "Plough" && item.price >= 1500 && item.price <= 3000 && !item.file && item.imageUrl));
  assert.ok(response.body.savedTools.every((item, index, list) => index === 0 || item.price >= list[index - 1].price));
  assert.ok(response.body.pagination.total > 6);
  assert.ok(response.headers["server-timing"]);
  assert.ok(Buffer.byteLength(JSON.stringify(response.body)) < 10000);
  const next = await request(app).get("/api/tool").query({ city: "nashik", type: "Plough", minPrice: 1500, maxPrice: 3000, sort: "priceAsc", limit: 6, page: 2 }).expect(200);
  assert.ok(next.body.savedTools.every((item) => !response.body.savedTools.some((previous) => previous._id === item._id)));
  const plan = await Tool.find({ city: "Nashik", type: "Plough" }).collation({ locale: "en", strength: 2 }).select("_id city type").sort({ createdAt: -1, _id: -1 }).limit(6).explain("executionStats");
  assert.match(JSON.stringify(plan.queryPlanner.winningPlan), /IXSCAN/);
  assert.ok(plan.executionStats.totalDocsExamined < 30);
});

test("rejects query operators, malformed identifiers and unbounded search", async () => {
  for (const query of [{ limit: 49 }, { page: -1 }, { minPrice: 10, maxPrice: 1 }, { "owner[$ne]": "x" }, { _id: "not-an-id" }, { sort: "invalid" }, { sort: "toString" }, { availableFrom: day(1) }, { "city[$ne]": "x" }]) {
    await request(app).get("/api/tool").query(query).expect(400);
  }
});

test("profile changes update the authenticated user's listing locations", async () => {
  const equipment = await tool();
  await request(app).put("/api/user").set(authorization("owner"))
    .send({ number: outsider.number, city: "Mumbai", state: "Maharashtra" }).expect(200);
  assert.equal((await Tool.findById(equipment._id)).city, "Mumbai");
  assert.equal((await User.findById(outsider._id)).city, "Pune");
  await request(app).get("/api/crop").query({ limit: 6 }).expect(200);
});
