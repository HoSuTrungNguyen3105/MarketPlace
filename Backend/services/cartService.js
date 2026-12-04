import Cart from '../models/cartModel.js';
import Product from '../models/productModel.js';
import { notFound, validateQty } from './helpers.js';

const getOrCreateCart = async (user) => {
  let cart = await Cart.findOne({ user: user._id });
  if (!cart) {
    cart = await Cart.create({ user: user._id, items: [] });
  }
  return cart;
};

export const getMyCart = async (user) => getOrCreateCart(user);

export const addToCart = async (user, { productId, qty = 1 } = {}) => {
  const quantity = validateQty(qty);
  const product = await Product.findById(productId);
  if (!product) throw notFound('Product not found');

  const cart = await getOrCreateCart(user);
  const existing = cart.items.find(
    (item) => String(item.product) === String(product._id)
  );
  if (existing) {
    existing.qty += quantity;
  } else {
    cart.items.push({ product: product._id, qty: quantity });
  }
  return cart.save();
};

export const updateCartItem = async (user, { productId, qty } = {}) => {
  const quantity = validateQty(qty);
  const cart = await getOrCreateCart(user);
  const item = cart.items.find(
    (i) => String(i.product) === String(productId)
  );
  if (!item) throw notFound('Product not in cart');
  item.qty = quantity;
  return cart.save();
};

export const removeFromCart = async (user, { productId } = {}) => {
  const cart = await getOrCreateCart(user);
  cart.items = cart.items.filter(
    (i) => String(i.product) !== String(productId)
  );
  return cart.save();
};

export const clearCart = async (user) => {
  const cart = await getOrCreateCart(user);
  cart.items = [];
  return cart.save();
};
