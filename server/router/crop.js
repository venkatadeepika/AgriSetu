module.exports = (auth) => require("./listings").listingRouter(require("../models/Crop"), "crop", auth);
