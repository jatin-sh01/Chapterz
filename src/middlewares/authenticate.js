import createHttpError from 'http-errors';
import jwt from 'jsonwebtoken';
import { config } from '../config/config.js';
const authenticate = (req, res, next) => {
  const token = req.header('Authorization');
  if (!token) {
    return next(createHttpError(400, 'Authorization token is require'));
  }

  try {  const parsedToken = token.split(' ')[1];
    const decoded = jwt.verify(parsedToken, config.JWT_SECRET);
    console.log('deco', decoded);
    req.userId = decoded.sub;
  } catch (err) {
    console.log(err);
    return next(createHttpError(401, 'token expired'));
  }
  next();
};

export default authenticate;
