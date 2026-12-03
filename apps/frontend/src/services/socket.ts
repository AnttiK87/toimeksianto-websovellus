import { io } from 'socket.io-client';

import loginService from './login.js';

const socket = io({
  autoConnect: false,
  auth: (callback) => {
    callback({
      token: loginService.getToken(),
    });
  },
});

socket.on('connect', () => {
  console.log('SOCKET CONNECTED:', socket.id);
});

socket.on('connect_error', (error) => {
  console.error('SOCKET CONNECT ERROR:', error.message);
});

socket.on('disconnect', (reason) => {
  console.log('SOCKET DISCONNECTED:', reason);
});

socket.on('notifications:updated', () => {
  window.dispatchEvent(new Event('notifications:updated'));
});

export default socket;
