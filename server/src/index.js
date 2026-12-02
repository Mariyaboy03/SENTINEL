
import 'dotenv/config';

import app from './app.js';
import connectDB from './lib/db.js';

const PORT = Number(process.env.PORT) || 4000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(
      `Baxter Building Operations Server running on http://localhost:${PORT}`
    );
  });
};

startServer();
