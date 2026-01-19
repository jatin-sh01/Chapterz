import mongoose from 'mongoose';
import { config } from './config.js';

const connectDB = async () => {
  try {
    mongoose.connection.on('connected', () => {
      console.log('connected succesfully');
    });
    mongoose.connection.on('error', (error) => {
      console.log('error in connecting database', error);
    });
    mongoose.connect(config.databaseUrl);
  } catch (err) {
    console.error('failed to connect database', err);
    process.exit(1);
  }
};
export default connectDB;
