import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import logger from "./config/logger.js";
import { connectDB } from "./config/db.js";
import { connectRedis } from "./config/redis.js";
import router from "./routes/index.js";
import morganMiddleware from "./config/morgan.js";
import errorHandler from "./middleware/error.middleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 5000;

const requiredEnvVars = ["MONGO_URI", "REDIS_URI"];
const envFilePath = path.resolve(".env");

const isInstallMode = !fs.existsSync(envFilePath) || 
  !requiredEnvVars.every(key => process.env[key]);

const app = express();
app.set("trust proxy", 1);

const allowedOrigins = ["http://localhost:5173", process.env.CLIENT_URL].filter(Boolean);

const corsOptions = {
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
};

app.use(
  helmet({
    crossOriginResourcePolicy: false,
  })
);
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morganMiddleware);

// Serve static files from public directory
app.use(express.static(path.join(__dirname, "public")));

// Always serve Documentation.html
app.get("/Documentation.html", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "Documentation.html"));
});

if (isInstallMode) {
  logger.info("Starting in INSTALL MODE");
  
  // Mount install routes with permissive CORS
  import("./modules/install/install.routes.js").then(({ default: installRoutes }) => {
    app.use("/api/install", installRoutes);
  });

  // Serve install page at /install and /
  app.get(["/install", "/"], (req, res) => {
    res.sendFile(path.join(__dirname, "public", "install.html"));
  });

  // Redirect /login to /install in install mode
  app.get("/login", (req, res) => {
    res.redirect("/install");
  });

  app.use(errorHandler);

  app.listen(PORT, () => {
    logger.info(`Install server running on port ${PORT}`);
    logger.info(`Visit http://localhost:${PORT}/install to configure the application`);
    logger.info(`Documentation available at http://localhost:${PORT}/Documentation.html`);
  });
} else {
  // Normal startup
  const startServer = async () => {
    try {
      await connectDB();
      await connectRedis();

      // Mount all app routes
      app.use("/api", router);
      app.use(errorHandler);

      app.listen(PORT, () => logger.info(`Server running on port ${PORT}`));
    } catch (error) {
      logger.error("Failed to start server:", error.message);
      process.exit(1);
    }
  };

  startServer();
}