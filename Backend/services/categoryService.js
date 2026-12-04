import Category from '../models/categoryModel.js';
import SubCategory from '../models/subcategoryModel.js';
import { badInput, notFound, requireNonEmpty } from './helpers.js';

export const listCategories = async () => Category.find({}).sort({ name: 1 });

export const createCategory = async ({ name } = {}) => {
  const clean = requireNonEmpty(name, 'Category name');
  const exists = await Category.findOne({ name: clean });
  if (exists) throw badInput('Category already exists');
  return Category.create({ name: clean });
};

export const updateCategory = async (id, { name } = {}) => {
  const category = await Category.findById(id);
  if (!category) throw notFound('Category not found');
  category.name = requireNonEmpty(name, 'Category name');
  return category.save();
};

export const deleteCategory = async (id) => {
  const category = await Category.findById(id);
  if (!category) throw notFound('Category not found');
  await category.deleteOne();
  return { msg: 'Category removed' };
};

export const listSubCategories = async (categoryId) => {
  const query = categoryId ? { category: categoryId } : {};
  return SubCategory.find(query).sort({ name: 1 });
};

export const createSubCategory = async ({ name, categoryId } = {}) => {
  const clean = requireNonEmpty(name, 'Subcategory name');
  if (!categoryId) throw badInput('categoryId is required');
  const category = await Category.findById(categoryId);
  if (!category) throw notFound('Category not found');
  const exists = await SubCategory.findOne({ name: clean, category: categoryId });
  if (exists) throw badInput('Subcategory already exists in given category');
  return SubCategory.create({ name: clean, category: categoryId });
};

export const updateSubCategory = async (id, { name, categoryId } = {}) => {
  const subCategory = await SubCategory.findById(id);
  if (!subCategory) throw notFound('Subcategory not found');
  if (name !== undefined)
    subCategory.name = requireNonEmpty(name, 'Subcategory name');
  if (categoryId !== undefined) subCategory.category = categoryId;
  return subCategory.save();
};

export const deleteSubCategory = async (id) => {
  const subCategory = await SubCategory.findById(id);
  if (!subCategory) throw notFound('Subcategory not found');
  await subCategory.deleteOne();
  return { msg: 'Subcategory removed' };
};
