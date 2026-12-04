import Application from '../models/applicationModel.js';
import Product from '../models/productModel.js';
import { forbidden, notFound, isOwnerOrAdmin } from './helpers.js';

// "Application" is the borrow/receive flow of the booted app: a user applies
// for a product, an admin later marks it returned.

export const createApplication = async (user, { productId, questions } = {}) => {
  const product = await Product.findById(productId);
  if (!product) throw notFound('Product not found');
  const application = await Application.create({
    user: user._id,
    product: product._id,
    isReturned: false,
    questions: questions || [],
  });
  return application;
};

export const myApplications = async (user) =>
  Application.find({ user: user._id }).sort({ createdAt: -1 });

export const listApplications = async () =>
  Application.find({}).sort({ createdAt: -1 });

// Fixes the old resolver bug: it compared application._id with the user id,
// so owners could never read their own application.
export const applicationById = async (user, id) => {
  const application = await Application.findById(id);
  if (!application) throw notFound('Application not found');
  if (!isOwnerOrAdmin(user, application.user)) {
    throw forbidden('Not authorized to view this application');
  }
  return application;
};

// Old resolver was admin-only; kept that way.
export const updateApplicationReturned = async (id) => {
  const application = await Application.findById(id);
  if (!application) throw notFound('Application not found');
  application.isReturned = true;
  application.returnedAt = Date.now();
  return application.save();
};
