const mongoose = require("mongoose")

const CropSchema = new mongoose.Schema(
    {
        name: { type: String, trim: true, maxlength: 120 },
        city: { type: String, default: "" },
        state: { type: String, default: "" },
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "USER",
            required: true
        },
        type: {
            type: String,
            required: true
        },
        price: {
            type: Number,
            required: true
        },
        description: {
            type: String,
            required: true
        },
        file: {
            data: Buffer,
            contentType: String,
        }
    },
    { timestamps: true }
)

require("./listing-indexes")(CropSchema);
const Crop = mongoose.model("CROP", CropSchema)
module.exports = Crop