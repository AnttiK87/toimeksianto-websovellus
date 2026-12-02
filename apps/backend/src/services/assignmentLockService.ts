import { Op } from 'sequelize';
import AssignmentLock from '../models/assignmentLock.js';

const LOCK_DURATION_MS = 60 * 1000;

const getExpirationDate = (): Date => new Date(Date.now() + LOCK_DURATION_MS);

export const acquireAssignmentLock = async (
  assignmentId: number,
  userId: number,
  socketId: string,
) => {
  const now = new Date();

  // Poistetaan mahdollinen vanhentunut lukitus.
  await AssignmentLock.destroy({
    where: {
      assignmentId,
      expiresAt: {
        [Op.lte]: now,
      },
    },
  });

  // Tarkistetaan, onko toimeksianto jo lukittu.
  const existingLock = await AssignmentLock.findOne({
    where: { assignmentId },
  });

  if (existingLock) {
    // Sama yhteys voi uusia oman lukituksensa.
    if (existingLock.userId === userId && existingLock.socketId === socketId) {
      await existingLock.update({
        expiresAt: getExpirationDate(),
      });

      return {
        acquired: true,
        lock: existingLock,
      };
    }

    return {
      acquired: false,
      lock: existingLock,
    };
  }

  try {
    const lock = await AssignmentLock.create({
      assignmentId,
      userId,
      socketId,
      expiresAt: getExpirationDate(),
    });

    return {
      acquired: true,
      lock,
    };
  } catch (error) {
    // Uniikki tietokantarajoite estää samanaikaiset lukitukset.
    const currentLock = await AssignmentLock.findOne({
      where: {
        assignmentId,
        expiresAt: {
          [Op.gt]: new Date(),
        },
      },
    });

    if (currentLock) {
      return {
        acquired: false,
        lock: currentLock,
      };
    }

    throw error;
  }
};

export const heartbeatAssignmentLock = async (
  assignmentId: number,
  userId: number,
  socketId: string,
): Promise<boolean> => {
  const [updatedRows] = await AssignmentLock.update(
    {
      expiresAt: getExpirationDate(),
    },
    {
      where: {
        assignmentId,
        userId,
        socketId,
        expiresAt: {
          [Op.gt]: new Date(),
        },
      },
    },
  );

  return updatedRows > 0;
};

export const releaseAssignmentLock = async (
  assignmentId: number,
  userId: number,
  socketId: string,
): Promise<boolean> => {
  const deletedRows = await AssignmentLock.destroy({
    where: {
      assignmentId,
      userId,
      socketId,
    },
  });

  return deletedRows > 0;
};

export const releaseLocksBySocket = async (socketId: string): Promise<void> => {
  await AssignmentLock.destroy({
    where: { socketId },
  });
};

export const getActiveAssignmentLocks = async () => {
  await AssignmentLock.destroy({
    where: {
      expiresAt: {
        [Op.lte]: new Date(),
      },
    },
  });

  return AssignmentLock.findAll({
    where: {
      expiresAt: {
        [Op.gt]: new Date(),
      },
    },
    attributes: ['assignmentId', 'userId', 'socketId', 'expiresAt'],
  });
};

export const releaseLocksBySocketAndGetIds = async (socketId: string): Promise<number[]> => {
  const locks = await AssignmentLock.findAll({
    where: { socketId },
    attributes: ['assignmentId'],
  });

  await AssignmentLock.destroy({
    where: { socketId },
  });

  return locks.map((lock) => lock.assignmentId);
};
