const mongoose = require("mongoose")

const UserSchema = new mongoose.Schema(
    {
        firebaseUid: { type: String, unique: true, sparse: true },
        phoneNumber: { type: String },
        name: { type: String, default: "Farmer" },
        number: {
            type: Number,
            required: true,
            unique: true
        },
        state: {
            type: String
        },
        city: {
            type: String
        }
    },
    { timestamps: true }
)

const User = mongoose.model("USER", UserSchema)

module.exports = User