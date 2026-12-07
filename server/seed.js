const fs = require("fs");
const path = require("path");
const User = require("./models/User");
const Tool = require("./models/Tool");
const Crop = require("./models/Crop");

async function seed() {
  const [owner, renter, other] = await User.create([
    { firebaseUid: "demo-owner", number: 9000000001, phoneNumber: "+919000000001", name: "Demo equipment owner", city: "Pune", state: "Maharashtra" },
    { firebaseUid: "demo-renter", number: 9000000002, phoneNumber: "+919000000002", name: "Demo renter", city: "Pune", state: "Maharashtra" },
    { firebaseUid: "demo-other", number: 9000000003, phoneNumber: "+919000000003", name: "Demo grower", city: "Nashik", state: "Maharashtra" }
  ]);
  const file = { data: fs.readFileSync(path.join(__dirname, "..", "src", "assets", "trees.jpeg")), contentType: "image/jpeg" };
  const categories = ["Tractors", "Harvestor", "Plough", "Seed Drill"];
  const tools = await Tool.create(Array.from({ length: 28 }, (_, index) => ({
    owner: index % 4 === 3 ? other._id : owner._id,
    name: ["Field-ready tractor", "Precision harvester", "Heavy-duty plough", "Precision seed drill"][index % 4] + ` ${index + 1}`,
    type: categories[index % 4], price: 3500 + (index % 8) * 700,
    description: "Sample listing for the local demo. Well-maintained equipment for seasonal farm work. Request dates and wait for owner approval.",
    city: index % 4 === 3 ? "Nashik" : "Pune", state: "Maharashtra", file
  })));
  await Crop.create(["Wheat", "Rice", "Maize", "Cotton"].map((type, index) => ({
    owner: owner._id, name: `${type} harvest`, type, price: 12000 + index * 1000,
    description: "Sample crop listing. Contact the grower to discuss harvest details.",
    city: "Pune", state: "Maharashtra", file
  })));
  return { owner, renter, other, tools };
}

module.exports = { seed };
