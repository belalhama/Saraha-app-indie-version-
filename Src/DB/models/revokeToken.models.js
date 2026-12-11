import mongoose from "mongoose";

/**
 * RevokeToken Schema
 * Stores revoked JWT token IDs (jti) until their natural expiration time.
 * MongoDB automatically purges expired documents via the TTL index on expiresAt.
 */
const revokeTokenSchema = new mongoose.Schema(
    {
        tokenId: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        expiresAt: {
            type: Date,
            required: true,
            index: { expires: 0 },
        },
    },
    {
        timestamps: true,
    }
);

const revokeTokenModel =
    mongoose.models.RevokeToken ||
    mongoose.model("RevokeToken", revokeTokenSchema);

export default revokeTokenModel;
