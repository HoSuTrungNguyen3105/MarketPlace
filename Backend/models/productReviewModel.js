import mongoose from 'mongoose';

// Review of a shop Product. Named 'ProductReview' so it does not clash with
// the ReUseHub Review model (models/reviewModel.js).
// Product.rating / numReviews are NOT stored on Product; they are computed
// with an aggregate over this collection in productService.
const productReviewSchema = mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'Product',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

productReviewSchema.index({ product: 1, user: 1 }, { unique: true });

const ProductReview = mongoose.model('ProductReview', productReviewSchema);

export default ProductReview;
