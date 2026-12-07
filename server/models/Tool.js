const mongoose = require("mongoose")

const ToolSchema = new mongoose.Schema(
    {
        name: { type: String, trim: true, maxlength: 120 },
        city: { type: String, default: "" },
        state: { type: String, default: "" },
        bookingVersion: { type: Number, default: 0 },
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
            required: true,
            min: 1,
            max: 10000000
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

require("./listing-indexes")(ToolSchema);
const Tool = mongoose.model("TOOL", ToolSchema)

module.exports = Tool