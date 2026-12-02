import User from './user.js';
import Session from './session.js';
import UsedCarAssignment from './assignment.js';
import PaintAssignment from './paintAssignment.js';
import AssignmentLock from './assignmentLock.js';

UsedCarAssignment.hasOne(PaintAssignment, { foreignKey: 'assignmentId', onDelete: 'CASCADE' });

PaintAssignment.belongsTo(UsedCarAssignment, { foreignKey: 'assignmentId' });

UsedCarAssignment.hasMany(AssignmentLock, {
  foreignKey: 'assignmentId',
  onDelete: 'CASCADE',
});

AssignmentLock.belongsTo(UsedCarAssignment, {
  foreignKey: 'assignmentId',
});

AssignmentLock.belongsTo(User, {
  foreignKey: 'userId',
  onDelete: 'CASCADE',
});

export default {
  User,
  Session,
  UsedCarAssignment,
  PaintAssignment,
  AssignmentLock,
};
