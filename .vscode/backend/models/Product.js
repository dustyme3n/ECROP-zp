const mongoose = require('mongoose');

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters'],
      maxlength: [100, 'Product name cannot exceed 100 characters']
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: ''
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true
    },
    sellerName: {
      type: String,
      required: [true, 'Seller name is required'],
      trim: true
    },
    sellerPhone: {
      type: String,
      required: [true, 'Seller phone is required'],
      trim: true
    },
    location: {
      type: String,
      required: [true, 'Crop location is required'],
      trim: true,
      index: true
    },
    price: {
      type: Number,
      required: [true, 'Price per kg is required'],
      min: [1, 'Price must be at least 1 Rs/kg']
    },
    unit: {
      type: String,
      default: 'kg',
      trim: true
    },
    stockKg: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      default: 100
    },
    image: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' }
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    ratingsAverage: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    ratingsCount: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

productSchema.index({ name: 'text', description: 'text', location: 'text', sellerName: 'text' });
productSchema.index({ price: 1, createdAt: -1 });

productSchema.pre('validate', function setSlug(next) {
  if (this.name && (!this.slug || this.isModified('name'))) {
    const base = slugify(this.name);
    const suffix = this._id ? String(this._id).slice(-4) : Math.floor(1000 + Math.random() * 9000);
    this.slug = `${base}-${suffix}`;
  }
  next();
});

module.exports = mongoose.model('Product', productSchema);
