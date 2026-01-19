import { v2 as cloudinary } from 'cloudinary';
import { config } from './config.js';

cloudinary.config({
  cloud_name: config.cloudinaryCloud,
  api_key: config.cloudinaryKey,
  api_secret: config.cloudinarySecret,
  secure: true,
});

export default cloudinary;
