import mongoose from 'mongoose';

// Shop order built from a user's cart. Named 'ShopOrder' (collection
// shoporders) so it does not clash with the ReUseHub Order model
// (models/orderModel.js), which belongs to the other app in this repo.
// NOTE: Product has no price field, so order items carry no price and the
// order has no totalPrice — only product snapshots (name/image).
const shopOrderItemSchema = mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'Product',
  },
  qty: {
    type: Number,
    required: true,
    default: 1,
    min: 1,
  },
  name: {
    type: String,
  },
  image: {
    type: String,
  },
});

const shopOrderSchema = mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    items: [shopOrderItemSchema],
    status: {
      type: String,
      required: true,
      enum: ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'],
      default: 'PENDING',
    },
  },
  {
    timestamps: true,
  }
);

const ShopOrder = mongoose.model('ShopOrder', shopOrderSchema);

export default ShopOrder;
