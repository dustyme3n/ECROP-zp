const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

async function loadOrCreateWishlist(userId) {
  let wishlist = await Wishlist.findOne({ user: userId }).populate({
    path: 'products',
    match: { isActive: true },
    populate: { path: 'category', select: 'name slug' }
  });

  if (!wishlist) {
    wishlist = await Wishlist.create({ user: userId, products: [] });
  }
  return wishlist;
}

exports.getWishlist = asyncHandler(async (req, res) => {
  const wishlist = await loadOrCreateWishlist(req.user._id);
  res.status(200).json({
    success: true,
    data: { wishlist }
  });
});

exports.addToWishlist = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.productId, isActive: true });
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  await Wishlist.findOneAndUpdate(
    { user: req.user._id },
    { $addToSet: { products: product._id } },
    { upsert: true, new: true }
  );

  const wishlist = await loadOrCreateWishlist(req.user._id);
  res.status(200).json({
    success: true,
    message: `${product.name} added to wishlist.`,
    data: { wishlist }
  });
});

exports.removeFromWishlist = asyncHandler(async (req, res) => {
  await Wishlist.findOneAndUpdate(
    { user: req.user._id },
    { $pull: { products: req.params.productId } },
    { new: true }
  );

  const wishlist = await loadOrCreateWishlist(req.user._id);
  res.status(200).json({
    success: true,
    message: 'Product removed from wishlist.',
    data: { wishlist }
  });
});
