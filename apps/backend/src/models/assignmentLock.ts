import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../utils/db.js';

class AssignmentLock extends Model {
  declare id: number;
  declare assignmentId: number;
  declare userId: number;
  declare socketId: string;
  declare expiresAt: Date;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

AssignmentLock.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    assignmentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
      references: {
        model: 'used_car_forms',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    socketId: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  },
  {
    tableName: 'assignment_locks',
    sequelize,
    timestamps: true,
  },
);

export default AssignmentLock;
