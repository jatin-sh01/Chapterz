import createHttpError from 'http-errors';
import userModel from './userModel.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../src/config/config.js';

const createUser = async (req, res, next) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    const error = createHttpError(400, 'all fields are required');
    return next(error);
  }
  try {
    const user = await userModel.findOne({ email });
    if (user) {
      const error = createHttpError(409, 'user already exist with this email');
      return next(error);
    }
  } catch (err) {
    console.error('error while getting user.', err);

    return next(createHttpError(500, 'error while getting user'));
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  let newUser;
  try {
    newUser = await userModel.create({
      name,
      email,
      password: hashedPassword,
    });
  } catch (err) {
    console.error('error while creating user.', err);
    return next(createHttpError(500, 'error while creating user.'));
  }
  try {
    const token = jwt.sign({ sub: newUser._id }, config.JWT_SECRET, {
      expiresIn: '7d',
      algorithm: 'HS256',
    });
    res.status(201).json({ accessToken: token });
  } catch (err) {
    console.error(err);
    return next(createHttpError(500, 'error while signing the jwt token'));
  }
};

const loginUser = async (req, res, next) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return next(createHttpError(400, 'All fields are requrid'));
  }
  let user;
  try {
    user = await userModel.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
  } catch (err) {
    console.error(err, 'user not found');
    return next(createHttpError(404, 'user not found'));
  }
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return next(createHttpError(400, 'username or password incorrect'));
  }
  try {
    const token = jwt.sign({ sub: user._id }, config.JWT_SECRET, {
      expiresIn: '7d',
      algorithm: 'HS256',
    });
    res.status(200).json({ accessToken: token });
  } catch (err) {
    console.error(err);
    return next(createHttpError(500, 'error while signing the jwt token'));
  }
};

export { createUser, loginUser };
