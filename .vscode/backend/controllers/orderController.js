const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Payment = require('../models/Payment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

async function restoreOrderStock(items) {
  for (const item of items) {
    await Product.findByIdAndUpdate(item.product, { $inc: { stockKg: item.quantity } });
  }
}

exports.placeOrder = asyncHandler(async (req, res) => {
  const { fullName, phone, email, address, city, note, paymentMethod = 'cod', items: bodyItems } = req.body;

  let sourceItems = [];
  const cart = await Cart.findOne({ user: req.user._id });

  if (Array.isArray(bodyItems) && bodyItems.length > 0) {
    sourceItems = bodyItems.map((i) => ({ product: i.productId, quantity: Number(i.quantity) }));
  } else if (cart && cart.items.length > 0) {
    sourceItems = cart.items.map((i) => ({ product: i.product, quantity: Number(i.quantity) }));
  }

  if (sourceItems.length === 0) {
    throw new AppError('Your cart is empty. Add at least one crop before placing an order.', 400);
  }

  const orderItems = [];
  const decremented = [];
  let subtotal = 0;

  try {
    for (const entry of sourceItems) {
      const qty = Math.floor(Number(entry.quantity));
      if (!Number.isFinite(qty) || qty < 1) {
        throw new AppError('Invalid item quantity.', 400);
      }

      // Atomically validate stock & decrement to prevent race-condition overselling.
      const product = await Product.findOneAndUpdate(
        { _id: entry.product, isActive: true, stockKg: { $gte: qty } },
        { $inc: { stockKg: -qty } },
        { new: true }
      );

      if (!product) {
        const existing = await Product.findById(entry.product).lean();
        if (!existing || !existing.isActive) {
          throw new AppError('One of the crops in your order is no longer available.', 400);
        }
        throw new AppError(`Insufficient stock for ${existing.name}. Only ${existing.stockKg} kg remaining.`, 400);
      }

      decremented.push({ product: product._id, quantity: qty });
      const lineTotal = Math.round(product.price * qty * 100) / 100;
      subtotal += lineTotal;

      orderItems.push({
        product: product._id,
        name: product.name,
        sellerName: product.sellerName,
        sellerPhone: product.sellerPhone,
        pricePerKg: product.price,
        quantity: qty,
        lineTotal
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    const deliveryFee = subtotal < 1000 ? 50 : 0;
    const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;

    const order = await Order.create({
      user: req.user._id,
      items: orderItems,
      customerDetails: {
        fullName: fullName || req.user.name,
        phone: phone || req.user.phone || '',
        email: email || req.user.email
      },
      shippingInfo: {
        address,
        city: city || '',
        note: note || ''
      },
      subtotal,
      deliveryFee,
      totalAmount,
      paymentMethod,
      paymentStatus: 'pending',
      orderStatus: 'pending',
      statusHistory: [
        {
          status: 'pending',
          note: 'Order placed by customer',
          updatedBy: req.user._id
        }
      ]
    });

    const gateway = paymentMethod === 'card' ? 'stripe' : paymentMethod === 'khalti' ? 'khalti' : 'cod';
    const payment = await Payment.create({
      order: order._id,
      user: req.user._id,
      gateway,
      method: paymentMethod,
      transactionId: gateway === 'cod' ? `COD-${order.orderNumber}` : undefined,
      amount: totalAmount,
      currency: 'NPR',
      status: 'pending'
    });

    if (cart && (!Array.isArray(bodyItems) || bodyItems.length === 0)) {
      cart.items = [];
      await cart.recalculateTotals();
      await cart.save();
    }

    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      data: { order, payment }
    });
  } catch (err) {
    if (decremented.length > 0) {
      await restoreOrderStock(decremented);
    }
    throw err;
  }
});

exports.getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  res.status(200).json({
    success: true,
    data: { orders }
  });
});

exports.getSellerOrders = asyncHandler(async (req, res) => {
  let filter = {};
  if (req.user.role !== 'admin') {
    const sellerProductIds = await Product.find({ seller: req.user._id }).distinct('_id');
    filter = sellerProductIds.length > 0 ? { 'items.product': { $in: sellerProductIds } } : {};
  }

  const orders = await Order.find(filter)
    .populate('user', 'name email phone')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    success: true,
    data: { orders }
  });
});

exports.getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone').lean();
  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  const isOwner = String(order.user._id || order.user) === String(req.user._id);
  const isPrivileged = ['admin', 'seller'].includes(req.user.role);
  if (!isOwner && !isPrivileged) {
    throw new AppError('You do not have permission to view this order.', 403);
  }

  const payment = await Payment.findOne({ order: order._id }).lean();

  res.status(200).json({
    success: true,
    data: { order, payment }
  });
});

exports.trackOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ orderNumber: req.params.orderNumber.trim().toUpperCase() }).lean();
  if (!order) {
    throw new AppError('Order not found with that order number.', 404);
  }

  const isOwner = String(order.user) === String(req.user._id);
  const isPrivileged = ['admin', 'seller'].includes(req.user.role);
  if (!isOwner && !isPrivileged) {
    throw new AppError('You do not have permission to track this order.', 403);
  }

  res.status(200).json({
    success: true,
    data: { order }
  });
});

exports.cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  const isOwner = String(order.user) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to cancel this order.', 403);
  }

  if (!['pending', 'accepted'].includes(order.orderStatus)) {
    throw new AppError(`Cannot cancel order with status "${order.orderStatus}".`, 400);
  }

  order.orderStatus = 'cancelled';
  order.statusHistory.push({
    status: 'cancelled',
    note: req.body.reason || 'Cancelled by customer',
    updatedBy: req.user._id
  });

  await restoreOrderStock(order.items);
  await order.save();

  res.status(200).json({
    success: true,
    message: 'Order cancelled successfully.',
    data: { order }
  });
});

exports.sellerDecision = asyncHandler(async (req, res) => {
  const { decision, deadline, deliveryTime, note } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  if (!['pending', 'accepted'].includes(order.orderStatus)) {
    throw new AppError(`Order cannot be modified when status is "${order.orderStatus}".`, 400);
  }

  if (!['accept', 'reject'].includes(decision)) {
    throw new AppError('Decision must be "accept" or "reject".', 400);
  }

  if (decision === 'reject') {
    if (order.orderStatus !== 'rejected') {
      await restoreOrderStock(order.items);
    }
    order.orderStatus = 'rejected';
  } else {
    order.orderStatus = 'accepted';
  }

  order.sellerDecision = {
    decision,
    deadline: deadline ? new Date(deadline) : undefined,
    deliveryTime: deliveryTime || '',
    note: note || '',
    decidedBy: req.user._id,
    decidedAt: new Date()
  };

  order.statusHistory.push({
    status: order.orderStatus,
    note: note || `Order ${decision}ed by seller`,
    updatedBy: req.user._id
  });

  await order.save();

  res.status(200).json({
    success: true,
    message: `Order ${decision}ed successfully.`,
    data: { order }
  });
});

exports.updateOrderStatus = asyncHandler(async (req, res) => {
  const { orderStatus, note } = req.body;
  const allowedStatuses = ['pending', 'accepted', 'rejected', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!allowedStatuses.includes(orderStatus)) {
    throw new AppError('Invalid order status.', 400);
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }

  const wasActive = !['cancelled', 'rejected'].includes(order.orderStatus);
  const nowCancelledOrRejected = ['cancelled', 'rejected'].includes(orderStatus);

  if (wasActive && nowCancelledOrRejected) {
    await restoreOrderStock(order.items);
  }

  order.orderStatus = orderStatus;
  if (orderStatus === 'delivered' && order.paymentMethod === 'cod') {
    order.paymentStatus = 'paid';
    await Payment.findOneAndUpdate(
      { order: order._id },
      { status: 'completed', verifiedAt: new Date() }
    );
  }

  order.statusHistory.push({
    status: orderStatus,
    note: note || `Status updated to ${orderStatus}`,
    updatedBy: req.user._id
  });

  await order.save();

  res.status(200).json({
    success: true,
    message: 'Order status updated.',
    data: { order }
  });
});
