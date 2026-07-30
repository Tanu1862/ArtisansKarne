import mongoose from "mongoose";
import "./env.js";

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);

    console.log(
      process.env.NODE_ENV === "production"
        ? "MongoDB connected."
        : `MongoDB Connected: ${conn.connection.host}`
    );

  } catch (error) {
    console.error(
      process.env.NODE_ENV === "production"
        ? "Database connection failed."
        : `MongoDB Error: ${error.message}`
    );
    process.exit(1);
  }
};

export default connectDB;
