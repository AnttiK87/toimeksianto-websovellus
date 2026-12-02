import { createServer } from 'node:http';

import app from './app.js';
import { PORT } from './utils/config.js';
import logger from './utils/logger.js';
import { initializeSocket } from './utils/socket.js';

const httpServer = createServer(app);

initializeSocket(httpServer);

httpServer.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});
