module.exports = function listingIndexes(schema) {
  const options = { collation: { locale: "en", strength: 2 } };
  schema.index({ state: 1, city: 1, type: 1, createdAt: -1, _id: -1 }, options);
  schema.index({ city: 1, type: 1, createdAt: -1, _id: -1 }, options);
  schema.index({ type: 1, createdAt: -1, _id: -1 }, options);
  schema.index({ createdAt: -1, _id: -1 }, options);
  schema.index({ price: 1, _id: 1 }, options);
  schema.index({ owner: 1, createdAt: -1, _id: -1 }, options);
};
