import User from './user.js';
import Session from './session.js';
import UsedCarAssignment from './assignment.js';
import PaintAssignment from './paintAssignment.js';
import AssignmentLock from './assignmentLock.js';
import AssignmentUserState from './assignmentUserState.js';
import AssignmentChangeHistory from './assignmentChangeHistory.js';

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

UsedCarAssignment.hasMany(AssignmentUserState, {
  foreignKey: 'assignmentId',
  onDelete: 'CASCADE',
});

AssignmentUserState.belongsTo(UsedCarAssignment, {
  foreignKey: 'assignmentId',
});

AssignmentUserState.belongsTo(User, {
  foreignKey: 'userId',
  onDelete: 'CASCADE',
});

User.hasMany(AssignmentUserState, {
  foreignKey: 'userId',
  onDelete: 'CASCADE',
});

UsedCarAssignment.hasMany(AssignmentChangeHistory, {
  foreignKey: 'assignmentId',
  onDelete: 'CASCADE',
});

AssignmentChangeHistory.belongsTo(UsedCarAssignment, {
  foreignKey: 'assignmentId',
});

User.hasMany(AssignmentChangeHistory, {
  foreignKey: 'userId',
});

AssignmentChangeHistory.belongsTo(User, {
  foreignKey: 'userId',
});

export default {
  User,
  Session,
  UsedCarAssignment,
  PaintAssignment,
  AssignmentLock,
  AssignmentUserState,
  AssignmentChangeHistory,
};
