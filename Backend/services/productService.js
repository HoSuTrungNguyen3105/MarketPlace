import Product from '../models/productModel.js';
import Brand from '../models/brandModel.js';
import ProductReview from '../models/productReviewModel.js';
import {
  badInput,
  forbidden,
  notFound,
  clampPage,
  requireNonEmpty,
  isOwnerOrAdmin,
} from './helpers.js';

// Attach rating / numReviews computed from ProductReview aggregates.
// Products themselves never store rating fields.
export const attachRatings = async (products) => {
  const docs = products.filter(Boolean);
  if (docs.length === 0) return docs;
  const ids = docs.map((p) => p._id);
  const rows = await ProductReview.aggregate([
    { $match: { product: { $in: ids } } },
    {
      $group: {
        _id: '$product',
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);
  const byId = new Map(
    rows.map((r) => [String(r._id), { rating: r.avg, numReviews: r.count }])
  );
  return docs.map((p) => {
    const plain = typeof p.toObject === 'function' ? p.toObject() : { ...p };
    const stats = byId.get(String(p._id)) || { rating: 0, numReviews: 0 };
    return { ...plain, rating: stats.rating, numReviews: stats.count };
  });
};

const paginateResult = async (query, page, limit) => {
  const total = await Product.countDocuments(query);
  const docs = await Product.find(query)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  const items = await attachRatings(docs);
  return { items, total, page, pages: Math.ceil(total / limit) || 0 };
};

export const listProducts = async ({
  page,
  limit,
  categoryId,
  subCategoryId,
} = {}) => {
  const p = clampPage(page, limit);
  const query = {};
  if (categoryId) query.category = categoryId;
  if (subCategoryId) query.subcategory = subCategoryId;
  return paginateResult(query, p.page, p.limit);
};

export const productsByCategory = async (categoryId, { page, limit } = {}) => {
  const p = clampPage(page, limit);
  return paginateResult({ category: categoryId }, p.page, p.limit);
};

export const getProduct = async (id) => {
  const product = await Product.findById(id);
  if (!product) throw notFound('Product not found');
  const [enriched] = await attachRatings([product]);
  return enriched;
};

// Reuses the mongoose-fuzzy-searching plugin from the old search resolver:
// keep only results with confidenceScore > 7, then paginate in memory.
export const searchProducts = async (term, { page, limit } = {}) => {
  const p = clampPage(page, limit);
  const clean = term ? String(term).trim() : '';
  if (!clean) {
    return paginateResult({}, p.page, p.limit);
  }
  // The fuzzy-search plugin relies on a Mongo text index; make sure it
  // exists (no-op once built) so search also works on a fresh database.
  await Product.ensureIndexes();
  const prods = await Product.fuzzySearch(clean);
  const related = prods.filter(
    (prod) => (prod.confidenceScore ?? prod._doc?.confidenceScore ?? 0) > 7
  );
  const total = related.length;
  const slice = related.slice((p.page - 1) * p.limit, p.page * p.limit);
  const items = await attachRatings(slice);
  return { items, total, page: p.page, pages: Math.ceil(total / p.limit) || 0 };
};

// Old flow: the client sends a brand NAME and a fresh Brand document is
// created for the product. Also accepts an existing brandId.
const resolveBrand = async (input) => {
  if (input.brandId) return input.brandId;
  if (input.brand) {
    const brand = await Brand.create({
      name: requireNonEmpty(input.brand, 'Brand'),
    });
    return brand._id;
  }
  return undefined;
};

// The Product model defaults location.type to 'Point' even when no
// coordinates are given, and the model's 2dsphere index then rejects the
// insert ("Can't extract geo keys"). So: only store a location when real
// [lng, lat] coordinates are supplied, otherwise omit the field entirely.
const normalizeLocation = (location) => {
  if (location === undefined || location === null) return undefined;
  const coords = location.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2 || coords.some((c) => !Number.isFinite(Number(c)))) {
    throw badInput('Location coordinates must be [longitude, latitude]');
  }
  return { type: location.type || 'Point', coordinates: coords.map(Number) };
};

export const createProduct = async (user, input = {}) => {
  requireNonEmpty(input.name, 'Product name');
  requireNonEmpty(input.image, 'Product image');
  requireNonEmpty(input.description, 'Product description');

  const brandId = await resolveBrand(input);
  const location = normalizeLocation(input.location);

  const product = new Product({
    user: user._id,
    name: String(input.name).trim(),
    image: input.image,
    brand: brandId,
    category: input.categoryId || input.category || undefined,
    subcategory: input.subCategoryId || input.subcategory || undefined,
    questions: input.questions || [],
    description: input.description,
  });
  // Assigning undefined explicitly stops the schema default ('Point'
  // without coordinates) from producing an invalid GeoJSON value.
  product.location = location;
  await product.save();

  const [enriched] = await attachRatings([product]);
  return enriched;
};

export const updateProduct = async (user, id, input = {}) => {
  const product = await Product.findById(id);
  if (!product) throw notFound('Product not found');
  if (!isOwnerOrAdmin(user, product.user)) {
    throw forbidden("You cannot update another user's product");
  }

  if (input.name !== undefined)
    product.name = requireNonEmpty(input.name, 'Product name');
  if (input.image !== undefined)
    product.image = requireNonEmpty(input.image, 'Product image');
  if (input.description !== undefined)
    product.description = requireNonEmpty(input.description, 'Product description');
  if (input.categoryId !== undefined || input.category !== undefined)
    product.category = input.categoryId || input.category;
  if (input.subCategoryId !== undefined || input.subcategory !== undefined)
    product.subcategory = input.subCategoryId || input.subcategory;
  if (input.questions !== undefined) product.questions = input.questions;
  if (input.location !== undefined)
    product.location = normalizeLocation(input.location);

  if (input.brandId !== undefined || input.brand !== undefined) {
    const oldBrandId = product.brand;
    product.brand = await resolveBrand(input);
    // Old resolver removed the replaced Brand document.
    if (oldBrandId && String(oldBrandId) !== String(product.brand)) {
      await Brand.deleteOne({ _id: oldBrandId });
    }
  }

  const saved = await product.save();
  const [enriched] = await attachRatings([saved]);
  return enriched;
};

export const deleteProduct = async (user, id) => {
  const product = await Product.findById(id);
  if (!product) throw notFound('Product not found');
  if (!isOwnerOrAdmin(user, product.user)) {
    throw forbidden("You cannot delete another user's product");
  }
  const brandId = product.brand;
  await product.deleteOne();
  if (brandId) {
    await Brand.deleteOne({ _id: brandId });
  }
  return { msg: 'Product removed' };
};

export const listBrands = async () => Brand.find({}).sort({ name: 1 });
