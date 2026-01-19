import { config as conf } from 'dotenv';
conf({ quiet: true }); // suppress dotenv logs in dev

const _config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.MONGO_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  cloudinaryCloud: process.env.CLOUDINARY_CLOUD_NAME,
  cloudinaryKey: process.env.CLOUDINARY_API_KEY,
  cloudinarySecret: process.env.CLOUDINARY_API_SECRET,
};

export const config = Object.freeze(_config);
