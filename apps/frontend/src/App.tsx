import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from './reducers/store.js';
import { fetchNotifications } from './reducers/notificationReducer.js';
import socket from './services/socket.js';

import {
  appendAssignment,
  updateAssignment,
  deleteAssignment,
} from './reducers/assignmentReducer.js';

import LoginForm from './components/login/LoginForm.js';
import UsedCarAssignment from './components/assignment-form/UsedCarAssignment.js';
import AssignmentList from './components/assignment-list/AssignmentList.js';
import Navbar from './components/navbar/Navbar.js';
import Notification from './components/uiComponents/Notification.js';
import HandleRepairs from './components/handling-repairs/HandleRepairs.js';
import VehicleInfo from './components/vehicle-info/VehicleInfo.js';
import PaintAssignment from './components/assignment-paint/PaintAssignment.js';

import { Routes, Route, useLocation, Navigate } from 'react-router-dom';

import './App.css';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const user = useSelector((state: RootState) => state.user);

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

function App() {
  const user = useSelector((state: RootState) => state.user);

  const location = useLocation();
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    const handleAssignmentCreated = (assignment: any) => {
      dispatch(appendAssignment(assignment));
    };

    const handleAssignmentUpdated = (assignment: any) => {
      dispatch(updateAssignment(assignment));
    };

    const handleAssignmentDeleted = (data: { id: number }) => {
      dispatch(deleteAssignment(data.id));
    };

    socket.on('assignment:created', handleAssignmentCreated);
    socket.on('assignment:updated', handleAssignmentUpdated);
    socket.on('assignment:deleted', handleAssignmentDeleted);

    return () => {
      socket.off('assignment:created', handleAssignmentCreated);
      socket.off('assignment:updated', handleAssignmentUpdated);
      socket.off('assignment:deleted', handleAssignmentDeleted);
    };
  }, [dispatch]);

  useEffect(() => {
    const handleNotificationsUpdated = () => {
      dispatch(fetchNotifications());
    };

    const handleConnect = () => {
      dispatch(fetchNotifications());
    };

    window.addEventListener('notifications:updated', handleNotificationsUpdated);
    socket.on('connect', handleConnect);

    if (user) {
      dispatch(fetchNotifications());
    }

    return () => {
      window.removeEventListener('notifications:updated', handleNotificationsUpdated);
      socket.off('connect', handleConnect);
    };
  }, [dispatch, user]);

  return (
    <>
      {/* Navbar piilotetaan login sivulta */}
      <div className="no-print">{location.pathname !== '/' && <Navbar />}</div>
      <Notification />

      <Routes>
        <Route path="/" element={<LoginForm />} />

        <Route
          path="/toimeksianto-lomake"
          element={
            <ProtectedRoute>
              <UsedCarAssignment />
            </ProtectedRoute>
          }
        />

        <Route
          path="/toimeksiannot"
          element={
            <ProtectedRoute>
              <AssignmentList />
            </ProtectedRoute>
          }
        />

        <Route
          path="/toimeksiannot/:index"
          element={
            <ProtectedRoute>
              <HandleRepairs />
            </ProtectedRoute>
          }
        />

        <Route
          path="/ajoneuvon-tiedot/:index"
          element={
            <ProtectedRoute>
              <VehicleInfo />
            </ProtectedRoute>
          }
        />

        <Route
          path="/toimeksiannot/maalaus/:id"
          element={
            <ProtectedRoute>
              <PaintAssignment edit={true} />
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}

export default App;
