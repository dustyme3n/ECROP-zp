const Category = require('../models/Category');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

exports.getCategories = asyncHandler(async (req, res) => {
  const filter = req.query.includeInactive === 'true' ? {} : { isActive: true };
  const categories = await Category.find(filter).sort({ name: 1 }).lean();

  res.status(200).json({
    success: true,
    data: { categories }
  });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const category = await Category.create({ name, description });

  res.status(201).json({
    success: true,
    message: 'Category created successfully.',
    data: { category }
  });
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const { name, description, isActive } = req.body;
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  if (name !== undefined) category.name = name;
  if (description !== undefined) category.description = description;
  if (isActive !== undefined) category.isActive = Boolean(isActive);

  await category.save();

  res.status(200).json({
    success: true,
    message: 'Category updated successfully.',
    data: { category }
  });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  const linkedProducts = await Product.countDocuments({ category: req.params.id, isActive: true });
  if (linkedProducts > 0) {
    throw new AppError('Cannot delete a category that still has active products.', 400);
  }

  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  res.status(200).json({
    success: true,
    message: 'Category deleted successfully.'
  });
});
