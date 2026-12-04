import DataLoader from 'dataloader';
import mongoose from 'mongoose';
import User from '../models/userModel.js';
import Category from '../models/categoryModel.js';
import SubCategory from '../models/subcategoryModel.js';
import Brand from '../models/brandModel.js';
import Product from '../models/productModel.js';

// Generic batch loader: find { _id: { $in: ids } } and re-align to the
// requested order, returning null for missing ids.
const batchById = (Model) => async (ids) => {
  const objectIds = ids
    .map((id) => {
      try {
        return new mongoose.Types.ObjectId(String(id));
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  const docs = await Model.find({ _id: { $in: objectIds } });
  const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
  return ids.map((id) => byId.get(String(id)) || null);
};

// Loaders are created per-request in the Apollo context (see server.js).
export const createLoaders = () => ({
  userById: new DataLoader(batchById(User)),
  categoryById: new DataLoader(batchById(Category)),
  subCategoryById: new DataLoader(batchById(SubCategory)),
  brandById: new DataLoader(batchById(Brand)),
  productById: new DataLoader(batchById(Product)),
});

export default createLoaders;
