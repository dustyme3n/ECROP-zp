const User = require('../models/User');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

exports.getDashboardStats = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalProducts,
    totalCategories,
    totalOrders,
    pendingOrders,
    revenueAgg,
    statusBreakdown,
    recentOrders,
    monthlySales
  ] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments(),
    Category.countDocuments(),
    Order.countDocuments(),
    Order.countDocuments({ orderStatus: 'pending' }),
    Order.aggregate([
      { $match: { orderStatus: { $nin: ['cancelled', 'rejected'] } } },
      { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } }
    ]),
    Order.aggregate([
      { $group: { _id: '$orderStatus', count: { $sum: 1 }, amount: { $sum: '$totalAmount' } } }
    ]),
    Order.find()
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    Order.aggregate([
      { $match: { orderStatus: { $nin: ['cancelled', 'rejected'] } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          orders: { $sum: 1 },
          revenue: { $sum: '$totalAmount' }
        }
      },
      { $sort: { _id: -1 } },
      { $limit: 14 }
    ])
  ]);

  const totalRevenue = revenueAgg.length > 0 ? Math.round(revenueAgg[0].totalRevenue * 100) / 100 : 0;

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalUsers,
        totalProducts,
        totalCategories,
        totalOrders,
        pendingOrders,
        totalRevenue
      },
      statusBreakdown,
      recentOrders,
      dailySales: monthlySales.reverse()
    }
  });
});

exports.getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).lean();
  res.status(200).json({
    success: true,
    data: { users }
  });
});

exports.updateUserByAdmin = asyncHandler(async (req, res) => {
  const { role, isActive } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (String(user._id) === String(req.user._id) && isActive === false) {
    throw new AppError('You cannot deactivate your own admin account.', 400);
  }

  if (role && ['customer', 'seller', 'admin'].includes(role)) {
    user.role = role;
  }
  if (isActive !== undefined) {
    user.isActive = Boolean(isActive);
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'User updated successfully.',
    data: { user: user.toSafeJSON() }
  });
});

exports.getAllOrders = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) {
    filter.orderStatus = req.query.status;
  }

  const orders = await Order.find(filter)
    .populate('user', 'name email phone')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.status(200).json({
    success: true,
    data: { orders }
  });
});

exports.getAllPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find()
    .populate('order', 'orderNumber orderStatus')
    .populate('user', 'name email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.status(200).json({
    success: true,
    data: { payments }
  });
});
