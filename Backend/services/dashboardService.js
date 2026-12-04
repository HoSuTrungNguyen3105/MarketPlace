import User from '../models/userModel.js';
import Product from '../models/productModel.js';
import Category from '../models/categoryModel.js';
import SubCategory from '../models/subcategoryModel.js';
import Application from '../models/applicationModel.js';
import ShopOrder from '../models/shopOrderModel.js';
import ProductReview from '../models/productReviewModel.js';

// Real counts only — no fabricated numbers.
export const dashboardStats = async () => {
  const [
    users,
    products,
    categories,
    subCategories,
    applications,
    orders,
    reviews,
    pendingOrders,
  ] = await Promise.all([
    User.countDocuments({}),
    Product.countDocuments({}),
    Category.countDocuments({}),
    SubCategory.countDocuments({}),
    Application.countDocuments({}),
    ShopOrder.countDocuments({}),
    ProductReview.countDocuments({}),
    ShopOrder.countDocuments({ status: 'PENDING' }),
  ]);

  return {
    users,
    products,
    categories,
    subCategories,
    applications,
    orders,
    reviews,
    pendingOrders,
  };
};
