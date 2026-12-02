import { Server } from 'socket.io';
import type { Server as HttpServer } from 'node:http';

import { verifyToken } from '../middleware/tokenExtractor.js';
import { AppError } from '../errors/AppError.js';
import logger from './logger.js';

import User from '../models/user.js';

import {
  acquireAssignmentLock,
  heartbeatAssignmentLock,
  releaseAssignmentLock,
  getActiveAssignmentLocks,
  releaseLocksBySocketAndGetIds,
} from '../services/assignmentLockService.js';

let io: Server | null = null;

const isValidAssignmentId = (id: unknown): id is number =>
  typeof id === 'number' && Number.isInteger(id) && id > 0;

const getUserName = async (userId: number): Promise<string> => {
  const user = await User.findByPk(userId, {
    attributes: ['name'],
  });

  return user?.name ?? 'Tuntematon käyttäjä';
};

export const initializeSocket = (httpServer: HttpServer): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: true,
      methods: ['GET', 'POST'],
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      const decoded = await verifyToken(token || '');

      socket.data.user = decoded;

      next();
    } catch (error) {
      const message =
        error instanceof AppError ? error.message : 'Socket-yhteyden autentikointi epäonnistui';

      next(new Error(message));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.data.user.id as number;

    logger.info(`Socket connected: ${socket.id}`);

    // Lähetetään uudelle yhteydelle aktiiviset lukitukset.
    try {
      const locks = await getActiveAssignmentLocks();

      socket.emit(
        'assignment-locks:initial',
        await Promise.all(
          locks.map(async (lock) => ({
            assignmentId: lock.assignmentId,
            userId: lock.userId,
            userName: await getUserName(lock.userId),
            expiresAt: lock.expiresAt,
          })),
        ),
      );
    } catch (error) {
      logger.error(
        `Aktiivisten lukitusten hakeminen epäonnistui: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    // Lähetetään aktiiviset lukitukset pyynnöstä.
    socket.on('assignment-locks:request', async () => {
      try {
        const locks = await getActiveAssignmentLocks();

        socket.emit(
          'assignment-locks:initial',
          await Promise.all(
            locks.map(async (lock) => ({
              assignmentId: lock.assignmentId,
              userId: lock.userId,
              userName: await getUserName(lock.userId),
              expiresAt: lock.expiresAt,
            })),
          ),
        );
      } catch (error) {
        logger.error(
          `Lukitusten hakeminen epäonnistui: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    });

    // Toimeksiannon lukituksen varaaminen.
    socket.on('assignment-lock:acquire', async (data, acknowledge) => {
      try {
        console.log('LOCK ACQUIRE RECEIVED:', data);
        const assignmentId = data?.assignmentId;

        if (!isValidAssignmentId(assignmentId)) {
          acknowledge?.({ acquired: false, message: 'Virheellinen toimeksiannon ID' });
          return;
        }

        const result = await acquireAssignmentLock(assignmentId, userId, socket.id);
        console.log('LOCK ACQUIRE RESULT:', result.acquired);

        if (result.acquired) {
          const lockData = {
            assignmentId,
            userId,
            userName: await getUserName(userId),
            expiresAt: result.lock.expiresAt,
          };

          io?.emit('assignment-lock:updated', {
            ...lockData,
            locked: true,
          });

          acknowledge?.({
            acquired: true,
            lock: lockData,
          });
        } else {
          const userName = await getUserName(result.lock.userId);

          acknowledge?.({
            acquired: false,
            lock: {
              assignmentId: result.lock.assignmentId,
              userId: result.lock.userId,
              userName,
              expiresAt: result.lock.expiresAt,
            },
            message: `Käyttäjä ${userName} muokkaa tätä toimeksiantoa`,
          });
        }
      } catch (error) {
        logger.error(
          `Toimeksiannon lukitseminen epäonnistui: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        acknowledge?.({
          acquired: false,
          message: 'Lukituksen varaaminen epäonnistui',
        });
      }
    });

    // Lukituksen heartbeat.
    socket.on('assignment-lock:heartbeat', async (data, acknowledge) => {
      try {
        const assignmentId = data?.assignmentId;

        if (!isValidAssignmentId(assignmentId)) {
          acknowledge?.({ renewed: false });
          return;
        }

        const renewed = await heartbeatAssignmentLock(assignmentId, userId, socket.id);

        acknowledge?.({ renewed });

        if (!renewed) {
          socket.emit('assignment-lock:lost', { assignmentId });
        }
      } catch (error) {
        logger.error(
          `Lukituksen heartbeat epäonnistui:${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        acknowledge?.({ renewed: false });
      }
    });

    // Lukituksen vapauttaminen.
    socket.on('assignment-lock:release', async (data, acknowledge) => {
      try {
        const assignmentId = data?.assignmentId;

        if (!isValidAssignmentId(assignmentId)) {
          acknowledge?.({ released: false });
          return;
        }

        const released = await releaseAssignmentLock(assignmentId, userId, socket.id);

        if (released) {
          io?.emit('assignment-lock:updated', {
            assignmentId,
            userId,
            locked: false,
          });
        }

        acknowledge?.({ released });
      } catch (error) {
        logger.error(
          `Lukituksen vapauttaminen epäonnistui: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        acknowledge?.({ released: false });
      }
    });

    // Vapautetaan yhteyden omistamat lukitukset yhteyden katketessa.
    socket.on('disconnect', async () => {
      logger.info(`Socket disconnected: ${socket.id}`);

      try {
        const assignmentIds = await releaseLocksBySocketAndGetIds(socket.id);

        for (const assignmentId of assignmentIds) {
          io?.emit('assignment-lock:updated', {
            assignmentId,
            userId,
            locked: false,
          });
        }
      } catch (error) {
        logger.error(
          `Yhteyden lukitusten vapauttaminen epäonnistui: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    });
  });

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error('Socket.IO-palvelinta ei ole alustettu');
  }

  return io;
};
