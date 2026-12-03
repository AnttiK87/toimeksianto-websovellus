import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../utils/db.js';

class AssignmentChangeHistory extends Model {
  declare id: number;
  declare assignmentId: number;
  declare userId: number;
  declare type:
    | 'repair_added'
    | 'repair_completed'
    | 'repair_reopened'
    | 'repair_scheduled'
    | 'repair_workordered';
  declare description: string;
  declare readonly createdAt: Date;
}

AssignmentChangeHistory.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    assignmentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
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
      onDelete: 'RESTRICT',
    },
    type: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  },
  {
    tableName: 'assignment_change_history',
    sequelize,
    timestamps: true,
    updatedAt: false,
  },
);

export default AssignmentChangeHistory;
