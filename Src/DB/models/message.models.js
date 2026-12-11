import mongoose from "mongoose";

/**
 * Anonymous Message Schema (Sarahah style)
 * No senderId or sender metadata is stored so messages remain strictly anonymous.
 */
const messageSchema = new mongoose.Schema(
    {
        content: {
            type: String,
            trim: true,
            minlength: 2,
            maxlength: 2000,
            required: function () {
                return !this.attachments || this.attachments.length === 0;
            },
        },
        attachments: {
            type: [String],
            default: [],
        },
        receiverId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
    },
    {
        timestamps: true,
        strict: true,
        strictQuery: true,
    }
);

const messageModel =
    mongoose.models.Message || mongoose.model("Message", messageSchema);

export default messageModel;
