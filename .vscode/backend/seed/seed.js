require('dotenv').config();
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const BuyerRequest = require('../models/BuyerRequest');
const Order = require('../models/Order');
const Payment = require('../models/Payment');

async function seedDatabase() {
  await connectDatabase();

  const existingProducts = await Product.countDocuments();
  if (existingProducts > 0) {
    console.log('Database already contains products. Skipping duplicate seed.');
    await mongoose.disconnect();
    return;
  }

  const [adminUser, sellerUser, buyerUser] = await User.create([
    {
      name: 'ECROP Admin',
      email: 'admin@ecrop-zp.local',
      password: 'AdminPassword123!',
      role: 'admin',
      phone: '9800000000',
      location: 'Kathmandu',
      address: 'Kathmandu, Nepal'
    },
    {
      name: 'Ram Bahadur',
      email: 'seller@ecrop-zp.local',
      password: 'SellerPassword123!',
      role: 'seller',
      phone: '9800000001',
      location: 'Dhading',
      address: 'Dhading, Nepal'
    },
    {
      name: 'Anil Shrestha',
      email: 'buyer@ecrop-zp.local',
      password: 'BuyerPassword123!',
      role: 'customer',
      phone: '9810000001',
      location: 'Kathmandu',
      address: 'Koteshwor, Kathmandu'
    }
  ]);

  const [rootVegCat, leafyCat, spicesCat, seasonalCat] = await Category.create([
    { name: 'Root Vegetables', description: 'Potatoes, carrots, onions, radishes' },
    { name: 'Leafy Greens', description: 'Spinach, cabbage, cauliflower' },
    { name: 'Spices & Herbs', description: 'Fresh ginger and aromatic spices' },
    { name: 'Seasonal Vegetables', description: 'Tomatoes, brinjal, green peas' }
  ]);

  const crops = [
    {
      name: 'Potato',
      category: rootVegCat._id,
      seller: sellerUser._id,
      sellerName: 'Ram Bahadur',
      sellerPhone: '9800000001',
      location: 'Dhading',
      price: 60,
      stockKg: 500,
      isFeatured: true,
      description: 'Fresh farm-harvested Dhading potatoes.'
    },
    {
      name: 'Tomato',
      category: seasonalCat._id,
      seller: sellerUser._id,
      sellerName: 'Sita Devi',
      sellerPhone: '9800000002',
      location: 'Kavre',
      price: 80,
      stockKg: 350,
      isFeatured: true,
      description: 'Ripe red tomatoes directly from Kavre farms.'
    },
    {
      name: 'Ginger',
      category: spicesCat._id,
      seller: sellerUser._id,
      sellerName: 'Hari Prasad',
      sellerPhone: '9800000003',
      location: 'Palpa',
      price: 150,
      stockKg: 200,
      isFeatured: true,
      description: 'Aromatic organic ginger from Palpa.'
    },
    {
      name: 'Cauliflower',
      category: leafyCat._id,
      seller: sellerUser._id,
      sellerName: 'Gita Kumari',
      sellerPhone: '9800000004',
      location: 'Bhaktapur',
      price: 70,
      stockKg: 300,
      isFeatured: true,
      description: 'Crisp Bhaktapur white cauliflower.'
    },
    {
      name: 'Cabbage',
      category: leafyCat._id,
      seller: sellerUser._id,
      sellerName: 'Krishna Thapa',
      sellerPhone: '9800000005',
      location: 'Nuwakot',
      price: 45,
      stockKg: 400,
      isFeatured: false,
      description: 'Fresh green cabbage from Nuwakot.'
    },
    {
      name: 'Onion',
      category: rootVegCat._id,
      seller: sellerUser._id,
      sellerName: 'Ram Bahadur',
      sellerPhone: '9800000001',
      location: 'Dhading',
      price: 90,
      stockKg: 320,
      isFeatured: false,
      description: 'Dry red onions ready for bulk or retail purchase.'
    },
    {
      name: 'Carrot',
      category: rootVegCat._id,
      seller: sellerUser._id,
      sellerName: 'Sita Devi',
      sellerPhone: '9800000002',
      location: 'Kavre',
      price: 75,
      stockKg: 250,
      isFeatured: false,
      description: 'Sweet crunchy orange carrots.'
    },
    {
      name: 'Spinach',
      category: leafyCat._id,
      seller: sellerUser._id,
      sellerName: 'Gita Kumari',
      sellerPhone: '9800000004',
      location: 'Bhaktapur',
      price: 50,
      stockKg: 180,
      isFeatured: false,
      description: 'Morning-picked fresh green spinach.'
    },
    {
      name: 'Brinjal',
      category: seasonalCat._id,
      seller: sellerUser._id,
      sellerName: 'Krishna Thapa',
      sellerPhone: '9800000005',
      location: 'Nuwakot',
      price: 65,
      stockKg: 220,
      isFeatured: false,
      description: 'Tender purple brinjal.'
    },
    {
      name: 'Radish',
      category: rootVegCat._id,
      seller: sellerUser._id,
      sellerName: 'Hari Prasad',
      sellerPhone: '9800000003',
      location: 'Palpa',
      price: 40,
      stockKg: 300,
      isFeatured: false,
      description: 'Fresh white radish.'
    },
    {
      name: 'Green Peas',
      category: seasonalCat._id,
      seller: sellerUser._id,
      sellerName: 'Sita Devi',
      sellerPhone: '9800000002',
      location: 'Kavre',
      price: 120,
      stockKg: 160,
      isFeatured: true,
      description: 'Sweet garden green peas.'
    }
  ];

  const createdProducts = await Product.create(crops);

  await BuyerRequest.create([
    {
      buyer: buyerUser._id,
      buyerName: 'Anil Shrestha',
      cropWanted: 'Potato',
      quantityKg: 100,
      contact: '9810000001',
      address: 'Koteshwor, Kathmandu'
    },
    {
      buyerName: 'Binita Karki',
      cropWanted: 'Tomato',
      quantityKg: 50,
      contact: '9810000002',
      address: 'Baneshwor, Kathmandu'
    },
    {
      buyerName: 'Dipak Rai',
      cropWanted: 'Ginger',
      quantityKg: 20,
      contact: '9810000003',
      address: 'Lalitpur'
    },
    {
      buyerName: 'Mina Gurung',
      cropWanted: 'Cauliflower',
      quantityKg: 40,
      contact: '9810000004',
      address: 'Bhaktapur'
    }
  ]);

  const potato = createdProducts[0];
  const sampleOrder = await Order.create({
    user: buyerUser._id,
    items: [
      {
        product: potato._id,
        name: potato.name,
        sellerName: potato.sellerName,
        sellerPhone: potato.sellerPhone,
        pricePerKg: potato.price,
        quantity: 100,
        lineTotal: potato.price * 100
      }
    ],
    customerDetails: {
      fullName: 'Anil Shrestha',
      phone: '9810000001',
      email: buyerUser.email
    },
    shippingInfo: {
      address: 'Koteshwor, Kathmandu',
      city: 'Kathmandu'
    },
    subtotal: 6000,
    deliveryFee: 0,
    totalAmount: 6000,
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    orderStatus: 'pending',
    statusHistory: [
      {
        status: 'pending',
        note: 'Initial seeded sample order',
        updatedBy: buyerUser._id
      }
    ]
  });

  await Payment.create({
    order: sampleOrder._id,
    user: buyerUser._id,
    gateway: 'cod',
    method: 'cod',
    transactionId: `COD-${sampleOrder.orderNumber}`,
    amount: 6000,
    currency: 'NPR',
    status: 'pending'
  });

  console.log('Seed completed successfully.');
  console.log('Demo accounts:');
  console.log(`  Admin:  ${adminUser.email} / AdminPassword123!`);
  console.log(`  Seller: ${sellerUser.email} / SellerPassword123!`);
  console.log(`  Buyer:  ${buyerUser.email} / BuyerPassword123!`);
  await mongoose.disconnect();
}

seedDatabase().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
