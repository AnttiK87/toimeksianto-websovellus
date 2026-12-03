import { QueryInterface, DataTypes } from 'sequelize';

export async function up({ context }: { context: QueryInterface }): Promise<void> {
  await context.addColumn('assignment_user_states', 'isNew', {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  });
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  await context.removeColumn('assignment_user_states', 'isNew');
}
