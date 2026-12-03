import { DataTypes, Model } from 'sequelize';
import { sequelize } from '../utils/db.js';

class AssignmentUserState extends Model {
  declare id: number;
  declare assignmentId: number;
  declare userId: number;
  declare lastViewedAt: Date | null;
  declare notificationType: 'new' | 'updated' | null;
  declare isNew: boolean;

  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;
}

AssignmentUserState.init(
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
      onDelete: 'CASCADE',
    },
    lastViewedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    notificationType: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    isNew: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    tableName: 'assignment_user_states',
    sequelize,
    timestamps: true,
  },
);

export default AssignmentUserState;
