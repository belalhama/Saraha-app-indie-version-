import mongoose from "mongoose";
import envConfig from "../config/env.config.js";

const connectDB = async () => {
    try {
        await mongoose.connect(envConfig.DB_URI);
        console.log(`[MongoDB] Connected successfully to ${envConfig.DB_URI}`);
    } catch (error) {
        console.error("[MongoDB] Connection failed:", error.message);
        throw error;
    }
};

export default connectDB;
