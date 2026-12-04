import User from '../models/userModel.js';
import generateToken from '../utils/generateToken.js';
import {
  badInput,
  notFound,
  validateEmail,
  validatePassword,
  requireNonEmpty,
} from './helpers.js';

const authPayload = (user) => ({
  _id: user._id,
  name: user.name,
  phoneNo: user.phoneNo,
  email: user.email,
  isAdmin: user.isAdmin,
  token: generateToken(user._id),
});

export const registerUser = async ({ name, email, password, phoneNo }) => {
  requireNonEmpty(name, 'Name');
  const cleanEmail = validateEmail(email);
  validatePassword(password);
  requireNonEmpty(phoneNo, 'Phone number');

  const userExists = await User.findOne({ email: cleanEmail });
  if (userExists) {
    throw badInput('User already exists');
  }

  const user = await User.create({
    name: String(name).trim(),
    email: cleanEmail,
    password,
    phoneNo: String(phoneNo).trim(),
  });

  return authPayload(user);
};

export const loginUser = async ({ email, password }) => {
  const cleanEmail = validateEmail(email);
  if (!password) {
    throw badInput('Password is required');
  }
  const user = await User.findOne({ email: cleanEmail });
  if (user && (await user.matchPassword(password))) {
    return authPayload(user);
  }
  throw badInput('Invalid email or password');
};

export const updateProfile = async (currentUser, input = {}) => {
  const user = await User.findById(currentUser._id);
  if (!user) {
    throw notFound('User not found');
  }

  if (input.name !== undefined) user.name = requireNonEmpty(input.name, 'Name');
  if (input.phoneNo !== undefined)
    user.phoneNo = requireNonEmpty(input.phoneNo, 'Phone number');
  if (input.email !== undefined) {
    const cleanEmail = validateEmail(input.email);
    const clash = await User.findOne({
      email: cleanEmail,
      _id: { $ne: user._id },
    });
    if (clash) throw badInput('Email already in use');
    user.email = cleanEmail;
  }
  if (input.password) {
    validatePassword(input.password);
    user.password = input.password;
  }

  const updatedUser = await user.save();
  return authPayload(updatedUser);
};

export const listUsers = async () => User.find({}).select('-password');

export const getUserById = async (id) => {
  const user = await User.findById(id).select('-password');
  if (!user) throw notFound('User not found');
  return user;
};

// Admin update. NOTE: fixes the old resolver bug where
// `user.isAdmin = input.isAdmin || user.isAdmin` made it impossible to
// demote an admin back to a regular user.
export const updateUserByAdmin = async (id, input = {}) => {
  const user = await User.findById(id);
  if (!user) throw notFound('User not found');

  if (input.name !== undefined) user.name = requireNonEmpty(input.name, 'Name');
  if (input.phoneNo !== undefined)
    user.phoneNo = requireNonEmpty(input.phoneNo, 'Phone number');
  if (input.email !== undefined) user.email = validateEmail(input.email);
  if (input.isAdmin !== undefined && input.isAdmin !== null)
    user.isAdmin = Boolean(input.isAdmin);
  if (input.password) {
    validatePassword(input.password);
    user.password = input.password;
  }

  const updatedUser = await user.save();
  return updatedUser;
};

export const deleteUserByAdmin = async (id) => {
  const user = await User.findById(id);
  if (!user) throw notFound('User not found');
  await user.deleteOne();
  return { msg: 'User removed' };
};
