const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Review = require('../models/Review');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadProductImage, deleteProductImage } = require('../middleware/upload');

function buildSortOption(sortParam) {
  switch (sortParam) {
    case 'price_asc':
      return { price: 1, createdAt: -1 };
    case 'price_desc':
      return { price: -1, createdAt: -1 };
    case 'rating':
      return { ratingsAverage: -1, ratingsCount: -1 };
    case 'name_asc':
      return { name: 1 };
    case 'newest':
    default:
      return { isFeatured: -1, createdAt: -1 };
  }
}

exports.getProducts = asyncHandler(async (req, res) => {
  const {
    search,
    category,
    location,
    minPrice,
    maxPrice,
    featured,
    sort,
    page = 1,
    limit = 20,
    includeInactive
  } = req.query;

  const filter = {};
  if (includeInactive !== 'true') {
    filter.isActive = true;
  }

  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { description: regex }, { location: regex }, { sellerName: regex }];
  }

  if (category && String(category).trim()) {
    const catValue = String(category).trim();
    if (mongoose.Types.ObjectId.isValid(catValue)) {
      filter.category = catValue;
    } else {
      const catDoc = await Category.findOne({ slug: catValue.toLowerCase() }).lean();
      if (!catDoc) {
        return res.status(200).json({
          success: true,
          data: {
            products: [],
            pagination: { total: 0, page: 1, limit: Number(limit) || 20, totalPages: 1 }
          }
        });
      }
      filter.category = catDoc._id;
    }
  }

  if (location && String(location).trim()) {
    const escapedLoc = String(location).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.location = new RegExp(escapedLoc, 'i');
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined && minPrice !== '') filter.price.$gte = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== '') filter.price.$lte = Number(maxPrice);
  }

  if (featured === 'true') {
    filter.isFeatured = true;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort(buildSortOption(sort))
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Product.countDocuments(filter)
  ]);

  res.status(200).json({
    success: true,
    data: {
      products,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum))
      }
    }
  });
});

exports.getFeaturedProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({ isActive: true, isFeatured: true })
    .populate('category', 'name slug')
    .sort({ createdAt: -1 })
    .limit(12)
    .lean();

  res.status(200).json({
    success: true,
    data: { products }
  });
});

exports.getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('category', 'name slug').lean();
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  const reviews = await Review.find({ product: product._id })
    .populate('user', 'name')
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  res.status(200).json({
    success: true,
    data: { product, reviews }
  });
});

exports.createProduct = asyncHandler(async (req, res) => {
  const { name, description, category, sellerName, sellerPhone, location, price, stockKg, isFeatured } = req.body;

  const categoryExists = await Category.findById(category);
  if (!categoryExists) {
    throw new AppError('Selected category does not exist.', 400);
  }

  let image = { url: '', publicId: '' };
  if (req.file) {
    image = await uploadProductImage(req.file);
  }

  const product = await Product.create({
    name,
    description: description || '',
    category,
    seller: req.user._id,
    sellerName: sellerName || req.user.name,
    sellerPhone: sellerPhone || req.user.phone || '9800000000',
    location: location || req.user.location || 'Kathmandu',
    price: Number(price),
    stockKg: stockKg !== undefined ? Number(stockKg) : 100,
    isFeatured: isFeatured === true || isFeatured === 'true',
    image
  });

  await product.populate('category', 'name slug');

  res.status(201).json({
    success: true,
    message: 'Product created successfully.',
    data: { product }
  });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  const isOwner = product.seller && String(product.seller) === String(req.user._id);
  if (req.user.role !== 'admin' && !isOwner) {
    throw new AppError('You do not have permission to edit this product.', 403);
  }

  const updatable = ['name', 'description', 'category', 'sellerName', 'sellerPhone', 'location', 'price', 'stockKg', 'isFeatured', 'isActive'];
  for (const field of updatable) {
    if (req.body[field] !== undefined) {
      if (field === 'price' || field === 'stockKg') {
        product[field] = Number(req.body[field]);
      } else if (field === 'isFeatured' || field === 'isActive') {
        product[field] = req.body[field] === true || req.body[field] === 'true';
      } else {
        product[field] = req.body[field];
      }
    }
  }

  if (req.file) {
    const oldPublicId = product.image?.publicId;
    product.image = await uploadProductImage(req.file);
    if (oldPublicId) {
      await deleteProductImage(oldPublicId);
    }
  }

  await product.save();
  await product.populate('category', 'name slug');

  res.status(200).json({
    success: true,
    message: 'Product updated successfully.',
    data: { product }
  });
});

exports.deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  const isOwner = product.seller && String(product.seller) === String(req.user._id);
  if (req.user.role !== 'admin' && !isOwner) {
    throw new AppError('You do not have permission to delete this product.', 403);
  }

  if (product.image?.publicId) {
    await deleteProductImage(product.image.publicId);
  }

  await product.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Product deleted successfully.'
  });
});

exports.upsertReview = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  const { rating, comment } = req.body;
  const review = await Review.findOneAndUpdate(
    { product: product._id, user: req.user._id },
    { rating: Number(rating), comment: comment || '' },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  ).populate('user', 'name');

  await Review.recalculateProductRating(product._id);

  res.status(200).json({
    success: true,
    message: 'Review saved successfully.',
    data: { review }
  });
});

exports.getProductReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ product: req.params.id })
    .populate('user', 'name')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    data: { reviews }
  });
});
