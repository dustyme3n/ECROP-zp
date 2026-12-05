const mongoose = require('mongoose');

const buyerRequestSchema = new mongoose.Schema(
  {
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true
    },
    buyerName: {
      type: String,
      required: [true, 'Buyer name is required'],
      trim: true
    },
    cropWanted: {
      type: String,
      required: [true, 'Crop name is required'],
      trim: true
    },
    quantityKg: {
      type: Number,
      required: [true, 'Quantity in kg is required'],
      min: [1, 'Quantity must be at least 1 kg']
    },
    contact: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true
    },
    status: {
      type: String,
      enum: ['open', 'accepted', 'rejected', 'fulfilled'],
      default: 'open',
      index: true
    },
    linkedOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order'
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('BuyerRequest', buyerRequestSchema);
