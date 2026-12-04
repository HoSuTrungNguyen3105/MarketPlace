import ShopOrder from '../models/shopOrderModel.js';
import Cart from '../models/cartModel.js';
import Product from '../models/productModel.js';
import { badInput, forbidden, notFound, isOwnerOrAdmin } from './helpers.js';

export const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];

// Creates an order from the user's current cart (snapshotting product
// name/image, since products can change later), then clears the cart.
export const createOrder = async (user) => {
  const cart = await Cart.findOne({ user: user._id });
  if (!cart || cart.items.length === 0) {
    throw badInput('Cart is empty');
  }

  const items = [];
  for (const item of cart.items) {
    const product = await Product.findById(item.product);
    if (!product) {
      throw notFound('A product in your cart no longer exists');
    }
    items.push({
      product: product._id,
      qty: item.qty,
      name: product.name,
      image: product.image,
    });
  }

  const order = await ShopOrder.create({
    user: user._id,
    items,
    status: 'PENDING',
  });

  cart.items = [];
  await cart.save();

  return order;
};

export const myOrders = async (user) =>
  ShopOrder.find({ user: user._id }).sort({ createdAt: -1 });

export const listOrders = async () => ShopOrder.find({}).sort({ createdAt: -1 });

export const orderById = async (user, id) => {
  const order = await ShopOrder.findById(id);
  if (!order) throw notFound('Order not found');
  if (!isOwnerOrAdmin(user, order.user)) {
    throw forbidden('Not authorized to view this order');
  }
  return order;
};

// Admins may set any status. The order's owner may only cancel their own
// order, and only while it is still PENDING.
export const updateOrderStatus = async (user, id, status) => {
  if (!ORDER_STATUSES.includes(status)) {
    throw badInput(`Status must be one of: ${ORDER_STATUSES.join(', ')}`);
  }
  const order = await ShopOrder.findById(id);
  if (!order) throw notFound('Order not found');

  if (user.isAdmin) {
    order.status = status;
    return order.save();
  }

  if (String(order.user) !== String(user._id)) {
    throw forbidden('Not authorized to update this order');
  }
  if (status !== 'CANCELLED' || order.status !== 'PENDING') {
    throw forbidden('You can only cancel your own order while it is PENDING');
  }
  order.status = 'CANCELLED';
  return order.save();
};
