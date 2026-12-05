const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1 kg']
    },
    priceSnapshot: {
      type: Number,
      required: true,
      min: 0
    }
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    items: [cartItemSchema],
    subtotal: {
      type: Number,
      default: 0,
      min: 0
    },
    deliveryFee: {
      type: Number,
      default: 0,
      min: 0
    },
    total: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

/**
 * Recalculates cart totals strictly from live Product prices in MongoDB.
 */
cartSchema.methods.recalculateTotals = async function recalculateTotals() {
  await this.populate('items.product');

  const validItems = [];
  let subtotal = 0;

  for (const item of this.items) {
    if (!item.product || !item.product.isActive) continue;
    const livePrice = Number(item.product.price);
    const qty = Math.max(1, Math.floor(Number(item.quantity)));
    item.priceSnapshot = livePrice;
    item.quantity = qty;
    subtotal += livePrice * qty;
    validItems.push(item);
  }

  this.items = validItems;
  this.subtotal = Math.round(subtotal * 100) / 100;
  this.deliveryFee = this.items.length > 0 && this.subtotal < 1000 ? 50 : 0;
  this.total = Math.round((this.subtotal + this.deliveryFee) * 100) / 100;
};

module.exports = mongoose.model('Cart', cartSchema);
