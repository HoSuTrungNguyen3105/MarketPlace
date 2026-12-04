import ProductReview from '../models/productReviewModel.js';
import Product from '../models/productModel.js';
import { badInput, forbidden, notFound, validateRating, isOwnerOrAdmin } from './helpers.js';

export const productReviews = async (productId) =>
  ProductReview.find({ product: productId }).sort({ createdAt: -1 });

export const createReview = async (user, { productId, rating, comment } = {}) => {
  const value = validateRating(rating);
  const product = await Product.findById(productId);
  if (!product) throw notFound('Product not found');

  const existing = await ProductReview.findOne({
    product: product._id,
    user: user._id,
  });
  if (existing) {
    throw badInput('You have already reviewed this product');
  }

  try {
    return await ProductReview.create({
      product: product._id,
      user: user._id,
      rating: value,
      comment: comment || '',
    });
  } catch (err) {
    if (err && err.code === 11000) {
      throw badInput('You have already reviewed this product');
    }
    throw err;
  }
};

export const updateReview = async (user, id, { rating, comment } = {}) => {
  const review = await ProductReview.findById(id);
  if (!review) throw notFound('Review not found');
  if (!isOwnerOrAdmin(user, review.user)) {
    throw forbidden("You cannot update another user's review");
  }
  if (rating !== undefined) review.rating = validateRating(rating);
  if (comment !== undefined) review.comment = comment;
  return review.save();
};

// Aggregate used by the Product.rating field resolver as a fallback when a
// product did not come through productService (which pre-attaches ratings).
export const ratingSummary = async (productId) => {
  const rows = await ProductReview.aggregate([
    { $match: { product: productId } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  if (rows.length === 0) return { rating: 0, numReviews: 0 };
  return { rating: rows[0].avg, numReviews: rows[0].count };
};
