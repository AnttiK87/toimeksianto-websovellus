import { Op } from 'sequelize';
import models from '../models/index.js';

export interface AssignmentChangeDetail {
  type:
    | 'repair_added'
    | 'repair_completed'
    | 'repair_reopened'
    | 'repair_scheduled'
    | 'repair_workordered'
    | 'repair_removed';
  description: string;
  createdAt: string;
}

const { User, AssignmentUserState, AssignmentChangeHistory } = models;

type NotificationType = 'new' | 'updated';

// Luodaan uuden toimeksiannon ilmoitus kaikille käyttäjille.
export const createNewAssignmentNotifications = async (assignmentId: number): Promise<void> => {
  const users = await User.findAll({
    attributes: ['id'],
  });

  await AssignmentUserState.bulkCreate(
    users.map((user) => ({
      assignmentId,
      userId: user.id,
      lastViewedAt: null,
      notificationType: 'new' as NotificationType,
      isNew: true,
      changeDetails: null,
    })),
    {
      ignoreDuplicates: true,
    },
  );
};

// Tallennetaan muutostapahtumat yhteiseen historiatauluun.
export const createAssignmentChangeHistory = async (
  assignmentId: number,
  userId: number,
  changeDetails: AssignmentChangeDetail[],
): Promise<void> => {
  if (changeDetails.length === 0) return;

  await AssignmentChangeHistory.bulkCreate(
    changeDetails.map((detail) => ({
      assignmentId,
      userId,
      type: detail.type,
      description: detail.description,
      createdAt: detail.createdAt,
    })),
  );
};

// Luodaan muutosilmoitukset käyttäjille, jotka ovat aiemmin katsoneet toimeksiantoa.
export const createUpdatedAssignmentNotifications = async (
  assignmentId: number,
  excludedUserId: number,
  changeDetails: AssignmentChangeDetail[],
): Promise<void> => {
  if (changeDetails.length === 0) return;

  const states = await AssignmentUserState.findAll({
    where: {
      assignmentId,
      userId: {
        [Op.ne]: excludedUserId,
      },
    },
  });

  for (const state of states) {
    await state.update({
      notificationType: 'updated',
    });
  }
};

// Tallennetaan, että käyttäjä on nähnyt toimeksiannon uusimman version.
export const markAssignmentAsViewed = async (
  assignmentId: number,
  userId: number,
): Promise<void> => {
  const [state] = await AssignmentUserState.findOrCreate({
    where: {
      assignmentId,
      userId,
    },
    defaults: {
      assignmentId,
      userId,
      lastViewedAt: new Date(),
      notificationType: null,
      isNew: false,
      changeDetails: null,
    },
  });

  await state.update({
    lastViewedAt: new Date(),
    notificationType: null,
    isNew: false,
    changeDetails: null,
  });
};
