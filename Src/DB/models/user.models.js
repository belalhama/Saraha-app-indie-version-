import mongoose from "mongoose";
import { genderEnum, providerEnum, roleEnum } from "../../enums/index.enum.js";

const userSchema = new mongoose.Schema(
    {
        firstName: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 25,
        },
        lastName: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 25,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: function () {
                return this.provider === providerEnum.system;
            },
        },
        phone: {
            type: String,
            trim: true,
            default: null,
        },
        age: {
            type: Number,
            min: 13,
            max: 100,
            required: function () {
                return this.provider === providerEnum.system;
            },
        },
        gender: {
            type: String,
            enum: Object.values(genderEnum),
            default: genderEnum.male,
        },
        role: {
            type: String,
            enum: Object.values(roleEnum),
            default: roleEnum.user,
        },
        provider: {
            type: String,
            enum: Object.values(providerEnum),
            default: providerEnum.system,
        },
        isConfirmed: {
            type: Boolean,
            default: false,
        },
        profilePicture: {
            type: String,
            default: null,
        },
        coverPictures: {
            type: [String],
            default: [],
        },
        profileViews: {
            type: Number,
            default: 0,
        },
        changeCredentialTime: {
            type: Date,
            default: null,
        },
        deletedAt: {
            type: Date,
            default: null,
        },
        deletedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
    },
    {
        timestamps: true,
        strict: true,
        strictQuery: true,
        toObject: { virtuals: true },
        toJSON: { virtuals: true },
    }
);

userSchema
    .virtual("fullName")
    .set(function (v) {
        if (!v || typeof v !== "string") return;
        const parts = v.trim().split(/\s+/);
        const firstName = parts[0] || "";
        const lastName = parts.slice(1).join(" ") || parts[0] || "";
        this.set({ firstName, lastName });
    })
    .get(function () {
        return `${this.firstName || ""} ${this.lastName || ""}`.trim();
    });

userSchema.virtual("messages", {
    ref: "Message",
    localField: "_id",
    foreignField: "receiverId",
});

const userModel = mongoose.models.User || mongoose.model("User", userSchema);

export default userModel;
