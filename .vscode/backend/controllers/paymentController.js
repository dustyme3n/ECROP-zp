const Stripe = require('stripe');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function getStripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || key.startsWith('sk_test_your_')) {
    return null;
  }
  return new Stripe(key);
}

function isKhaltiConfigured() {
  const key = process.env.KHALTI_SECRET_KEY;
  return Boolean(key && !key.startsWith('your_khalti_'));
}

exports.getPaymentConfig = asyncHandler(async (req, res) => {
  const stripeEnabled = Boolean(getStripeClient());
  const khaltiEnabled = isKhaltiConfigured();

  res.status(200).json({
    success: true,
    data: {
      currency: 'NPR',
      codEnabled: true,
      khaltiEnabled,
      stripeEnabled,
      stripePublishableKey: stripeEnabled ? process.env.STRIPE_PUBLISHABLE_KEY || '' : ''
    }
  });
});

exports.confirmCodPayment = asyncHandler(async (req, res) => {
  const { orderId } = req.body;
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }
  if (String(order.user) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('Unauthorized payment access.', 403);
  }

  const payment = await Payment.findOneAndUpdate(
    { order: order._id },
    {
      gateway: 'cod',
      method: 'cod',
      transactionId: `COD-${order.orderNumber}`,
      amount: order.totalAmount,
      currency: 'NPR',
      status: 'pending'
    },
    { new: true, upsert: true }
  );

  res.status(200).json({
    success: true,
    message: 'Cash on Delivery confirmed for your order.',
    data: { order, payment }
  });
});

exports.initiateKhaltiPayment = asyncHandler(async (req, res) => {
  if (!isKhaltiConfigured()) {
    throw new AppError(
      'Khalti gateway is not configured on this server. Set KHALTI_SECRET_KEY in .env or choose Cash on Delivery.',
      503
    );
  }

  const { orderId, returnUrl } = req.body;
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }
  if (String(order.user) !== String(req.user._id)) {
    throw new AppError('Unauthorized payment access.', 403);
  }
  if (order.paymentStatus === 'paid') {
    throw new AppError('Order is already paid.', 400);
  }

  const baseUrl = process.env.KHALTI_BASE_URL || 'https://a.khalti.com/api/v2';
  const frontendBase = process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`;
  const amountPaisa = Math.round(order.totalAmount * 100);

  const response = await fetch(`${baseUrl}/epayment/initiate/`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${process.env.KHALTI_SECRET_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      return_url: returnUrl || `${frontendBase}/payment.html?orderId=${order._id}&gateway=khalti`,
      website_url: frontendBase,
      amount: amountPaisa,
      purchase_order_id: order.orderNumber,
      purchase_order_name: `ECROP Order ${order.orderNumber}`,
      customer_info: {
        name: order.customerDetails.fullName,
        email: order.customerDetails.email || req.user.email,
        phone: order.customerDetails.phone || req.user.phone || '9800000000'
      }
    })
  });

  const result = await response.json();
  if (!response.ok || !result.pidx) {
    throw new AppError(result.detail || 'Failed to initiate Khalti payment.', 502);
  }

  const payment = await Payment.findOneAndUpdate(
    { order: order._id },
    {
      gateway: 'khalti',
      method: 'khalti',
      gatewayRef: result.pidx,
      amount: order.totalAmount,
      currency: 'NPR',
      status: 'initiated',
      metadata: { paymentUrl: result.payment_url }
    },
    { new: true, upsert: true }
  );

  res.status(200).json({
    success: true,
    message: 'Khalti payment initiated.',
    data: {
      pidx: result.pidx,
      paymentUrl: result.payment_url,
      payment
    }
  });
});

exports.verifyKhaltiPayment = asyncHandler(async (req, res) => {
  if (!isKhaltiConfigured()) {
    throw new AppError('Khalti gateway is not configured.', 503);
  }

  const { pidx, orderId } = req.body;
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }
  if (String(order.user) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('Unauthorized payment verification.', 403);
  }

  const baseUrl = process.env.KHALTI_BASE_URL || 'https://a.khalti.com/api/v2';
  const lookupRes = await fetch(`${baseUrl}/epayment/lookup/`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${process.env.KHALTI_SECRET_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ pidx })
  });

  const lookup = await lookupRes.json();
  const expectedPaisa = Math.round(order.totalAmount * 100);

  if (!lookupRes.ok || lookup.status !== 'Completed' || Number(lookup.total_amount) !== expectedPaisa) {
    await Payment.findOneAndUpdate(
      { order: order._id },
      { status: 'failed', metadata: lookup }
    );
    throw new AppError('Khalti payment verification failed or amount mismatch.', 400);
  }

  order.paymentStatus = 'paid';
  if (order.orderStatus === 'pending') {
    order.orderStatus = 'processing';
  }
  order.statusHistory.push({
    status: order.orderStatus,
    note: `Khalti payment verified (Txn: ${lookup.transaction_id})`,
    updatedBy: req.user._id
  });
  await order.save();

  const payment = await Payment.findOneAndUpdate(
    { order: order._id },
    {
      gateway: 'khalti',
      method: 'khalti',
      transactionId: lookup.transaction_id || pidx,
      gatewayRef: pidx,
      status: 'completed',
      verifiedAt: new Date(),
      metadata: lookup
    },
    { new: true, upsert: true }
  );

  res.status(200).json({
    success: true,
    message: 'Khalti payment verified successfully.',
    data: { order, payment }
  });
});

exports.createStripePaymentIntent = asyncHandler(async (req, res) => {
  const stripe = getStripeClient();
  if (!stripe) {
    throw new AppError(
      'Card payment gateway (Stripe) is not configured on this server. Set STRIPE_SECRET_KEY in .env or choose Cash on Delivery.',
      503
    );
  }

  const { orderId } = req.body;
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }
  if (String(order.user) !== String(req.user._id)) {
    throw new AppError('Unauthorized payment access.', 403);
  }
  if (order.paymentStatus === 'paid') {
    throw new AppError('Order is already paid.', 400);
  }

  const intent = await stripe.paymentIntents.create({
    amount: Math.round(order.totalAmount * 100),
    currency: 'npr',
    metadata: {
      orderId: String(order._id),
      orderNumber: order.orderNumber,
      userId: String(req.user._id)
    }
  });

  const payment = await Payment.findOneAndUpdate(
    { order: order._id },
    {
      gateway: 'stripe',
      method: 'card',
      gatewayRef: intent.id,
      amount: order.totalAmount,
      currency: 'NPR',
      status: 'initiated'
    },
    { new: true, upsert: true }
  );

  res.status(200).json({
    success: true,
    message: 'Card payment intent created.',
    data: {
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      payment
    }
  });
});

exports.verifyStripePayment = asyncHandler(async (req, res) => {
  const stripe = getStripeClient();
  if (!stripe) {
    throw new AppError('Stripe gateway is not configured.', 503);
  }

  const { paymentIntentId, orderId } = req.body;
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found.', 404);
  }
  if (String(order.user) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('Unauthorized payment verification.', 403);
  }

  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  const expectedMinor = Math.round(order.totalAmount * 100);

  if (
    !intent ||
    intent.status !== 'succeeded' ||
    intent.amount_received < expectedMinor ||
    intent.metadata?.orderId !== String(order._id)
  ) {
    throw new AppError('Stripe payment verification failed.', 400);
  }

  order.paymentStatus = 'paid';
  if (order.orderStatus === 'pending') {
    order.orderStatus = 'processing';
  }
  order.statusHistory.push({
    status: order.orderStatus,
    note: `Card payment verified (Stripe ${intent.id})`,
    updatedBy: req.user._id
  });
  await order.save();

  const payment = await Payment.findOneAndUpdate(
    { order: order._id },
    {
      gateway: 'stripe',
      method: 'card',
      transactionId: intent.id,
      gatewayRef: intent.id,
      status: 'completed',
      verifiedAt: new Date()
    },
    { new: true, upsert: true }
  );

  res.status(200).json({
    success: true,
    message: 'Card payment verified successfully.',
    data: { order, payment }
  });
});

exports.getMyPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ user: req.user._id })
    .populate('order', 'orderNumber totalAmount orderStatus paymentStatus')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    data: { payments }
  });
});

exports.getOrderPaymentStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.orderId).lean();
  if (!order) {
    throw new AppError('Order not found.', 404);
  }
  if (String(order.user) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('Unauthorized access.', 403);
  }

  const payment = await Payment.findOne({ order: order._id }).lean();
  res.status(200).json({
    success: true,
    data: {
      orderNumber: order.orderNumber,
      paymentStatus: order.paymentStatus,
      payment
    }
  });
});
