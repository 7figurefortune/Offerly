import mongoose from "mongoose";
import logger from "./logger.js";

export const connectDB = async (uri) => {
  const mongoUri = uri || process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI is not defined");
  }
  try {
    await mongoose.connect(mongoUri);
    logger.info("MongoDB Connected");
    return mongoose.connection;
  } catch (error) {
    logger.error("MongoDB Connection failed:", error.message);
    throw error;
  }
};