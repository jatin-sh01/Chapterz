import express from 'express';
import globalErrorHandler from './middlewares/globalErrorHandler.js';
import userRouter from '../user/userRouter.js';
import bookRouter from './book/bookRouter.js';
const app = express();

app.get('/', (req, res) => {
  res.json({ message: 'welcome to Chapterz API' });
});
app.use(express.json());
app.use('/api/user',userRouter)
app.use('/api/books',bookRouter)

// Global error handler must be last
app.use(globalErrorHandler);

export default app;
