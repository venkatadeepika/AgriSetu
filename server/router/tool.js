module.exports = (auth) => require("./listings").listingRouter(require("../models/Tool"), "tool", auth);
