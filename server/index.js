import "./config/env.js";

import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = Number(process.env.PORT) || 5000;

/*
|--------------------------------------------------------------------------
| Start server
|--------------------------------------------------------------------------
*/

let server;

const startServer = async () => {
  try {
    await connectDB();

    server = app.listen(PORT, () => {
      console.log(
        `Server running on port ${PORT}`
      );
    });
  } catch (error) {
    console.error(
      process.env.NODE_ENV === "production"
        ? "Failed to start server."
        : `Failed to start server: ${error.stack || error.message}`
    );

    process.exit(1);
  }
};

const shutdownServer = (signal) => {
  console.log(
    `${signal} received. Closing server...`
  );

  if (!server) {
    process.exit(0);
  }

  server.close(() => {
    console.log("Server closed successfully.");
    process.exit(0);
  });

  setTimeout(() => {
    console.error(
      "Forced shutdown after timeout."
    );
    process.exit(1);
  }, 10000).unref();
};

process.on("unhandledRejection", (error) => {
  console.error(
    process.env.NODE_ENV === "production"
      ? "Unhandled promise rejection."
      : `Unhandled promise rejection: ${error?.stack || error}`
  );

  if (server) {
    server.close(() => {
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
});

process.on("uncaughtException", (error) => {
  console.error(
    process.env.NODE_ENV === "production"
      ? "Uncaught exception."
      : `Uncaught exception: ${error?.stack || error}`
  );

  process.exit(1);
});

process.on("SIGTERM", () => {
  shutdownServer("SIGTERM");
});

process.on("SIGINT", () => {
  shutdownServer("SIGINT");
});

startServer();
