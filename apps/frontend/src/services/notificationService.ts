import api from './api.js';

export interface AssignmentNotification {
  id: number;
  assignmentId: number;
  userId: number;
  lastViewedAt: string | null;
  notificationType: 'new' | 'updated' | null;
  isNew: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentHistoryItem {
  id: number;
  assignmentId: number;
  userId: number;
  type: string;
  description: string;
  createdAt: string;
  isUnread: boolean;
  User?: {
    id: number;
    name: string;
  };
  user?: {
    id: number;
    name: string;
  };
}

const getNotifications = async (): Promise<AssignmentNotification[]> => {
  const response = await api.get<AssignmentNotification[]>('/api/assignments/notifications');

  return response.data;
};

const getAssignmentHistory = async (assignmentId: number): Promise<AssignmentHistoryItem[]> => {
  const response = await api.get<AssignmentHistoryItem[]>(
    `/api/assignments/${assignmentId}/notifications`,
  );

  return response.data;
};

export default {
  getNotifications,
  getAssignmentHistory,
};
