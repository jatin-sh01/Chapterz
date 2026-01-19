import { config } from './src/config/config.js';
import app from './src/app.js';
import connectDB from './src/config/db.js';

const startServer = async () => {
  await connectDB();
  const port = config.port;
  app.listen(port, () => {
    console.log(`server start on ${port}`);
  });
};
startServer();
