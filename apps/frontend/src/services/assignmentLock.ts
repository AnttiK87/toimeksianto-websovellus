import socket from './socket.js';

const REQUEST_TIMEOUT_MS = 5_000;

export interface AssignmentLockInfo {
  assignmentId: number;
  userId: number;
  expiresAt: string;
}

interface LockResponse {
  acquired: boolean;
  lock?: AssignmentLockInfo;
  message?: string;
}

interface HeartbeatResponse {
  renewed: boolean;
}

interface ReleaseResponse {
  released: boolean;
}

const emitWithTimeout = <T>(event: string, assignmentId: number): Promise<T> =>
  new Promise((resolve, reject) => {
    if (!socket.connected) {
      reject(new Error('Socket-yhteys ei ole muodostettu'));
      return;
    }

    const connectionId = socket.id;

    socket
      .timeout(REQUEST_TIMEOUT_MS)
      .emit(event, { assignmentId }, (error: Error | null, response: T) => {
        if (error) {
          reject(new Error('Palvelin ei vastannut lukituspyyntöön'));
          return;
        }

        if (!socket.connected || socket.id !== connectionId) {
          reject(new Error('Socket-yhteys vaihtui pyynnön aikana'));
          return;
        }

        resolve(response);
      });
  });

const acquireLock = (assignmentId: number): Promise<LockResponse> =>
  emitWithTimeout<LockResponse>('assignment-lock:acquire', assignmentId);

const heartbeatLock = (assignmentId: number): Promise<HeartbeatResponse> =>
  emitWithTimeout<HeartbeatResponse>('assignment-lock:heartbeat', assignmentId);

const releaseLock = async (assignmentId: number): Promise<ReleaseResponse> => {
  const response = await emitWithTimeout<ReleaseResponse>('assignment-lock:release', assignmentId);

  if (!response.released) {
    throw new Error('Lukituksen vapauttaminen epäonnistui');
  }

  return response;
};

export default {
  acquireLock,
  heartbeatLock,
  releaseLock,
};
