require('dotenv').config();

const createApp = require('./app');
const { connectDatabase } = require('./config/db');
const { configureCloudinary } = require('./config/cloudinary');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set in backend/.env before starting the server.');
  }

  configureCloudinary();
  await connectDatabase();

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`ECROP-zp server listening on http://localhost:${PORT}`);
  });

  process.on('unhandledRejection', (err) => {
    console.error('Unhandled Promise Rejection:', err.message);
    server.close(() => process.exit(1));
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
