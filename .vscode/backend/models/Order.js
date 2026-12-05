const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    name: { type: String, required: true },
    sellerName: { type: String, default: '' },
    sellerPhone: { type: String, default: '' },
    pricePerKg: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      unique: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    items: {
      type: [orderItemSchema],
      validate: [(arr) => arr.length > 0, 'Order must contain at least one item']
    },
    customerDetails: {
      fullName: { type: String, required: true, trim: true },
      phone: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' }
    },
    shippingInfo: {
      address: { type: String, required: true, trim: true },
      city: { type: String, trim: true, default: '' },
      note: { type: String, trim: true, default: '' }
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0
    },
    deliveryFee: {
      type: Number,
      default: 0,
      min: 0
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },
    paymentMethod: {
      type: String,
      enum: ['cod', 'khalti', 'card'],
      required: true,
      default: 'cod'
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
      index: true
    },
    orderStatus: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'pending',
      index: true
    },
    sellerDecision: {
      decision: { type: String, enum: ['pending', 'accept', 'reject'], default: 'pending' },
      deadline: Date,
      deliveryTime: { type: String, default: '' },
      note: { type: String, default: '' },
      decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      decidedAt: Date
    },
    statusHistory: [statusHistorySchema]
  },
  {
    timestamps: true
  }
);

orderSchema.index({ createdAt: -1 });

orderSchema.pre('validate', function generateOrderNumber(next) {
  if (!this.orderNumber) {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randPart = Math.random().toString(36).substring(2, 7).toUpperCase();
    this.orderNumber = `ECP-${datePart}-${randPart}`;
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema);
