import { QueryInterface, DataTypes } from 'sequelize';

export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.addColumn('used_car_forms', 'soldBy', {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id',
    },
    onUpdate: 'CASCADE',
    onDelete: 'SET NULL',
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.removeColumn('used_car_forms', 'soldBy');
}
