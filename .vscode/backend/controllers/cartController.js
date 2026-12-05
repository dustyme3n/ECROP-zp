const Cart = require('../models/Cart');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

async function loadOrCreateCart(userId) {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) {
    cart = await Cart.create({ user: userId, items: [], subtotal: 0, deliveryFee: 0, total: 0 });
  }
  await cart.recalculateTotals();
  await cart.save();
  return cart;
}

exports.getCart = asyncHandler(async (req, res) => {
  const cart = await loadOrCreateCart(req.user._id);
  res.status(200).json({
    success: true,
    data: { cart }
  });
});

exports.addToCart = asyncHandler(async (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const qty = Math.max(1, Math.floor(Number(quantity)));

  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) {
    throw new AppError('Product not found or unavailable.', 404);
  }

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = new Cart({ user: req.user._id, items: [] });
  }

  const existingIndex = cart.items.findIndex((item) => String(item.product) === String(product._id));
  const nextQty = existingIndex >= 0 ? cart.items[existingIndex].quantity + qty : qty;

  if (nextQty > product.stockKg) {
    throw new AppError(`Only ${product.stockKg} kg of ${product.name} available in stock.`, 400);
  }

  if (existingIndex >= 0) {
    cart.items[existingIndex].quantity = nextQty;
    cart.items[existingIndex].priceSnapshot = product.price;
  } else {
    cart.items.push({
      product: product._id,
      quantity: nextQty,
      priceSnapshot: product.price
    });
  }

  await cart.recalculateTotals();
  await cart.save();

  res.status(200).json({
    success: true,
    message: `${product.name} added to cart.`,
    data: { cart }
  });
});

exports.updateCartItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const qty = Math.floor(Number(req.body.quantity));

  if (Number.isNaN(qty) || qty < 0) {
    throw new AppError('Quantity must be 0 or a positive integer.', 400);
  }

  const cart = await loadOrCreateCart(req.user._id);

  if (qty === 0) {
    cart.items = cart.items.filter((item) => String(item.product._id || item.product) !== String(productId));
  } else {
    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) {
      throw new AppError('Product not found or unavailable.', 404);
    }
    if (qty > product.stockKg) {
      throw new AppError(`Only ${product.stockKg} kg of ${product.name} available in stock.`, 400);
    }

    const existingIndex = cart.items.findIndex(
      (item) => String(item.product._id || item.product) === String(productId)
    );
    if (existingIndex >= 0) {
      cart.items[existingIndex].quantity = qty;
      cart.items[existingIndex].priceSnapshot = product.price;
    } else {
      cart.items.push({ product: product._id, quantity: qty, priceSnapshot: product.price });
    }
  }

  await cart.recalculateTotals();
  await cart.save();

  res.status(200).json({
    success: true,
    message: 'Cart updated successfully.',
    data: { cart }
  });
});

exports.bulkSyncCart = asyncHandler(async (req, res) => {
  const { items } = req.body;
  if (!Array.isArray(items)) {
    throw new AppError('items must be an array.', 400);
  }

  const positiveItems = items.filter((entry) => Number(entry.quantity) > 0);
  const productIds = positiveItems.map((entry) => entry.productId);
  const products = await Product.find({ _id: { $in: productIds }, isActive: true });
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  const nextItems = [];
  for (const entry of positiveItems) {
    const product = productMap.get(String(entry.productId));
    if (!product) {
      throw new AppError('One or more selected crops are unavailable.', 400);
    }
    const qty = Math.floor(Number(entry.quantity));
    if (qty > product.stockKg) {
      throw new AppError(`Only ${product.stockKg} kg of ${product.name} available in stock.`, 400);
    }
    nextItems.push({
      product: product._id,
      quantity: qty,
      priceSnapshot: product.price
    });
  }

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    cart = new Cart({ user: req.user._id });
  }
  cart.items = nextItems;

  await cart.recalculateTotals();
  await cart.save();

  res.status(200).json({
    success: true,
    message: 'Cart saved successfully.',
    data: { cart }
  });
});

exports.removeCartItem = asyncHandler(async (req, res) => {
  const cart = await loadOrCreateCart(req.user._id);
  cart.items = cart.items.filter(
    (item) => String(item.product._id || item.product) !== String(req.params.productId)
  );

  await cart.recalculateTotals();
  await cart.save();

  res.status(200).json({
    success: true,
    message: 'Item removed from cart.',
    data: { cart }
  });
});

exports.clearCart = asyncHandler(async (req, res) => {
  const cart = await loadOrCreateCart(req.user._id);
  cart.items = [];
  await cart.recalculateTotals();
  await cart.save();

  res.status(200).json({
    success: true,
    message: 'Cart cleared.',
    data: { cart }
  });
});
