import express, { Request, Response } from 'express';
import models from '../models/index.js';
import { asyncHandler } from '../middleware/errorHandlers.js';
import { AppError } from '../errors/AppError.js';
import { patchRepair } from '../utils/editRepair.js';

import {
  createNewAssignmentNotifications,
  createUpdatedAssignmentNotifications,
  markAssignmentAsViewed,
  createAssignmentChangeHistory,
} from '../services/assignmentNotificationService.js';
import { getAssignmentRepairChanges } from '../utils/assignmentRepairChanges.js';

import { tokenExtractor } from '../middleware/tokenExtractor.js';
import { userExtractor } from '../middleware/userExtractor.js';

import { getIO } from '../utils/socket.js';
import { Op } from 'sequelize';

import type { RepairPatch } from '@assignment/shared';

const {
  UsedCarAssignment,
  PaintAssignment,
  AssignmentLock,
  AssignmentUserState,
  User,
  AssignmentChangeHistory,
} = models;

const router = express.Router();
router.use(tokenExtractor, userExtractor);

const requireAssignmentLock = async (req: Request, assignmentId: number) => {
  const userId = req.user?.id;
  const socketId = req.get('X-Socket-ID');

  if (!userId || !socketId) {
    throw new AppError('Lukituksen tarkistaminen epäonnistui', 423);
  }

  const lock = await AssignmentLock.findOne({
    where: {
      assignmentId,
      userId,
      socketId,
      expiresAt: {
        [Op.gt]: new Date(),
      },
    },
  });

  if (!lock) {
    throw new AppError(
      'Sinulla ei ole voimassa olevaa muokkauslukitusta tähän toimeksiantoon',
      423,
    );
  }
};

// GET /api/assignments
router.get(
  '/',
  asyncHandler(async (_req: Request, res: Response) => {
    const assignments = await UsedCarAssignment.findAll({});
    res.json(assignments);
  }),
);

// GET /api/assignments/notifications
router.get(
  '/notifications',
  asyncHandler(async (req: Request, res: Response) => {
    const notifications = await AssignmentUserState.findAll({
      where: {
        userId: req.user!.id,
        notificationType: {
          [Op.ne]: null,
        },
      },
      order: [['updatedAt', 'DESC']],
    });

    res.json(notifications);
  }),
);

// GET /api/assignments/:id/notifications
router.get(
  '/:id/notifications',
  asyncHandler(async (req: Request, res: Response) => {
    const assignmentId = Number(req.params.id);
    const userId = req.user!.id;

    const userState = await AssignmentUserState.findOne({
      where: {
        assignmentId,
        userId,
      },
    });

    const lastViewedAt = userState?.lastViewedAt ? new Date(userState.lastViewedAt).getTime() : 0;

    const history = await AssignmentChangeHistory.findAll({
      where: {
        assignmentId,
      },
      attributes: ['id', 'assignmentId', 'userId', 'type', 'description', 'createdAt'],
      include: [
        {
          model: User,
          attributes: ['id', 'name'],
        },
      ],
      order: [['createdAt', 'ASC']],
    });

    const result = history.map((item) => {
      const plainItem = item.get({ plain: true });

      return {
        ...plainItem,
        isUnread: new Date(item.createdAt).getTime() > lastViewedAt,
      };
    });

    res.json(result);
  }),
);

// GET /api/assignments/:id
router.get(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (isNaN(id)) throw new AppError('Invalid ID', 400);

    const assignment = await UsedCarAssignment.findOne({
      where: { id },
    });

    if (!assignment) {
      throw new AppError('Assignment not found', 404);
    }

    // Merkitään tämän käyttäjän ilmoitus luetuksi.
    await markAssignmentAsViewed(id, req.user!.id);

    // Ilmoitetaan käyttöliittymille, että ilmoitustila on muuttunut.
    getIO().emit('notifications:updated');

    res.json(assignment);
  }),
);

// POST /api/assignments
router.post(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const formData = req.body;

    // Luo uusi toimeksianto
    const newAssignment = await UsedCarAssignment.create(formData);

    // Luodaan uuden toimeksiannon ilmoitus kaikille käyttäjille.
    await createNewAssignmentNotifications(newAssignment.id);

    getIO().emit('notifications:updated');
    getIO().emit('assignment:created', newAssignment);

    res.status(201).json({ data: newAssignment, message: 'toimeksianto lisätty' });
  }),
);

// PATCH /api/assignments/:id
router.patch(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const patches = req.body;
    if (isNaN(id)) throw new AppError('Invalid ID', 400);

    const assignment = await UsedCarAssignment.findByPk(id);
    if (!assignment) throw new AppError('Assignment not found', 404);

    await requireAssignmentLock(req, id);

    const oldAssignment = structuredClone(assignment.get({ plain: true }));

    for (const patch of patches) {
      patchRepair(assignment, patch.path, patch.value);
    }

    // Tunnistetaan korjaustarpeisiin liittyvät muutokset.
    const changeDetails = getAssignmentRepairChanges(oldAssignment, patches);

    const updatedAssignment = await assignment.save();

    // Luodaan ilmoitukset vasta onnistuneen tallennuksen jälkeen.
    if (changeDetails.length > 0) {
      await createAssignmentChangeHistory(id, req.user!.id, changeDetails);

      await createUpdatedAssignmentNotifications(id, req.user!.id, changeDetails);

      getIO().emit('notifications:updated');
    }

    getIO().emit('assignment:updated', assignment);

    res.status(200).json({
      data: updatedAssignment,
      message: 'Toimeksianto päivitetty onnistuneesti',
    });
  }),
);

// GET /api/assignments/paint/:id
router.get(
  '/paint/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (isNaN(id)) throw new AppError('Invalid ID', 400);

    const assignment = await PaintAssignment.findOne({
      where: { assignmentId: id },
    });

    res.json(assignment);
  }),
);

// POST /api/assignments/paint
router.post(
  '/paint',
  asyncHandler(async (req: Request, res: Response) => {
    const formData = req.body;

    await requireAssignmentLock(req, Number(formData.assignmentId));

    const savedAssignment = await PaintAssignment.create(formData);

    res.status(201).json(savedAssignment);
  }),
);

// PUT /api/assignments/paint/:id
router.put(
  '/paint/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (isNaN(id)) throw new AppError('Invalid ID', 400);

    const formData = req.body;

    const assignment = await PaintAssignment.findOne({
      where: { assignmentId: id },
    });
    if (!assignment) {
      throw new AppError('Assignment not found', 404);
    }

    await requireAssignmentLock(req, id);

    await assignment.update(formData);

    res.status(200).json({
      message: 'Maalaustoimeksianto päivitetty onnistuneesti',
    });
  }),
);

router.patch(
  '/repairs/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const patches = req.body as RepairPatch[];

    const assignment = await UsedCarAssignment.findByPk(id);
    if (!assignment) throw new AppError('Assignment not found', 404);

    await requireAssignmentLock(req, id);

    // Otetaan alkuperäinen tila talteen ennen muutoksia.
    const oldAssignment = structuredClone(assignment.get({ plain: true }));

    for (const patch of patches) {
      patchRepair(assignment, patch.path, patch.value);
    }

    // Tunnistetaan korjausten tilamuutokset.
    const changeDetails = getAssignmentRepairChanges(oldAssignment, patches);

    const soldPatch = patches.find((patch) => patch.path === 'sold');

    if (soldPatch) {
      if (soldPatch.value === true) {
        assignment.soldBy = req.user!.id;
      } else if (soldPatch.value === false) {
        assignment.soldBy = null;
      }
    }

    const updatedAssignment = await assignment.save();

    // Luodaan ilmoitukset vasta onnistuneen tallennuksen jälkeen.
    if (changeDetails.length > 0) {
      await createAssignmentChangeHistory(id, req.user!.id, changeDetails);

      await createUpdatedAssignmentNotifications(id, req.user!.id, changeDetails);

      getIO().emit('notifications:updated');
    }

    getIO().emit('assignment:updated', assignment);

    res
      .status(200)
      .json({ data: updatedAssignment, message: 'Toimeksianto päivitetty onnistuneesti' });
  }),
);

// DELETE /api/assignments/:id
router.delete(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (isNaN(id)) throw new AppError('Invalid ID', 400);

    const assignment = await UsedCarAssignment.findOne({
      where: { id: id },
    });

    if (!assignment) throw new AppError('Assignment not found', 404);
    await requireAssignmentLock(req, id);

    await assignment.destroy();

    getIO().emit('assignment:deleted', { id: assignment.id });

    res.status(200).json({ message: 'Toimeksianto poistettu onnistuneesti' });
  }),
);

// GET /api/assignments/paint/:id
router.delete(
  '/paint/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (isNaN(id)) throw new AppError('Invalid ID', 400);

    const paintAssignment = await PaintAssignment.findOne({
      where: { assignmentId: id },
    });

    if (!paintAssignment) throw new AppError('Maalaustoimeksiantoa ei löytynyt!', 404);
    await requireAssignmentLock(req, id);

    await paintAssignment.destroy();

    res.status(200).json({ message: 'Maalaustoimeksianto poistettu onnistuneesti!' });
  }),
);

// PATCH /api/assignments/location/:id
router.patch(
  '/location/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const patches = req.body;
    if (isNaN(id)) throw new AppError('Invalid ID', 400);

    const assignment = await UsedCarAssignment.findByPk(id);
    if (!assignment) throw new AppError('Assignment not found', 404);

    await requireAssignmentLock(req, id);

    for (const patch of patches) {
      patchRepair(assignment, patch.path, patch.value);
    }

    const updatedAssignment = await assignment.save();
    getIO().emit('assignment:updated', assignment);

    res.status(200).json({
      data: updatedAssignment,
      message: 'Sijainti päivitetty onnistuneesti',
    });
  }),
);

export default router;
