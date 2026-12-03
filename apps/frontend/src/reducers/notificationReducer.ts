import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AssignmentNotification } from '../services/notificationService.js';
import notificationService from '../services/notificationService.js';
import type { AppDispatch } from './store.js';

interface NotificationState {
  notifications: AssignmentNotification[];
  loading: boolean;
}

const initialState: NotificationState = {
  notifications: [],
  loading: false,
};

const notificationSlice = createSlice({
  name: 'notification',
  initialState,
  reducers: {
    setNotifications: (state, action: PayloadAction<AssignmentNotification[]>) => {
      state.notifications = action.payload;
    },
    setNotificationLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
  },
});

export const { setNotifications, setNotificationLoading } = notificationSlice.actions;
export const fetchNotifications = () => {
  return async (dispatch: AppDispatch) => {
    dispatch(setNotificationLoading(true));

    try {
      const notifications = await notificationService.getNotifications();
      dispatch(setNotifications(notifications));
    } catch (error) {
      console.error('Ilmoitusten hakeminen epäonnistui:', error);
    } finally {
      dispatch(setNotificationLoading(false));
    }
  };
};

export default notificationSlice.reducer;
