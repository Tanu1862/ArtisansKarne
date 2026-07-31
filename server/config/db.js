import mongoose from "mongoose";
import "./env.js";

const globalForMongoose = globalThis;

const cached =
  globalForMongoose.__artisansMongooseConnection ||
  {
    connection: null,
    promise: null,
  };

globalForMongoose.__artisansMongooseConnection = cached;

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    const error = new Error("MONGO_URI is not configured.");
    error.statusCode = 503;
    throw error;
  }

  if (cached.connection && mongoose.connection.readyState === 1) {
    return cached.connection;
  }

  if (mongoose.connection.readyState === 1) {
    cached.connection = mongoose.connection;
    return cached.connection;
  }

  if (!cached.promise || mongoose.connection.readyState === 0) {
    cached.promise = mongoose
      .connect(process.env.MONGO_URI)
      .then((mongooseInstance) => {
        cached.connection = mongooseInstance.connection;

        console.log(
          process.env.NODE_ENV === "production"
            ? "MongoDB connected."
            : `MongoDB Connected: ${cached.connection.host}`
        );

        return cached.connection;
      });
  }

  try {
    return await cached.promise;
  } catch (error) {
    cached.promise = null;

    console.error(
      process.env.NODE_ENV === "production"
        ? "Database connection failed."
        : `MongoDB Error: ${error.message}`
    );

    throw error;
  }
};

export default connectDB;
