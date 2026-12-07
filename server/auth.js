const { getApps, initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const User = require("./models/User");
const { HttpError, asyncRoute } = require("./errors");

function firebaseVerifier() {
  if (!getApps().length) {
    initializeApp({
      credential: applicationDefault(),
      projectId: process.env.FIREBASE_PROJECT_ID
    });
  }
  return (token) => getAuth().verifyIdToken(token, true);
}

function authentication(verifyToken) {
  return asyncRoute(async (req, res, next) => {
    const header = req.get("authorization") || "";
    if (!/^Bearer \S+$/.test(header)) {
      throw new HttpError(401, "Please sign in to continue.");
    }
    let identity;
    try {
      identity = await verifyToken(header.slice(7));
    } catch (error) {
      console.warn(JSON.stringify({ event: "auth_rejected", requestId: req.id, code: error.code || "invalid-token" }));
      throw new HttpError(401, "Your session has expired. Please sign in again.");
    }
    if (!identity.uid || !/^\+91\d{10}$/.test(identity.phone_number || "")) {
      throw new HttpError(403, "A verified Indian phone number is required.");
    }
    const number = Number(identity.phone_number.slice(3));
    const existing = await User.findOne({ number });
    if (existing?.firebaseUid && existing.firebaseUid !== identity.uid) {
      throw new HttpError(403, "This phone number is linked to another account.");
    }
    // A verified phone identity can claim a legacy record with that exact number.
    req.user = await User.findOneAndUpdate(
      { number, $or: [{ firebaseUid: identity.uid }, { firebaseUid: { $exists: false } }] },
      { $set: { firebaseUid: identity.uid, phoneNumber: identity.phone_number }, $setOnInsert: { number } },
      { upsert: true, new: true, runValidators: true }
    );
    next();
  });
}

module.exports = { authentication, firebaseVerifier };
