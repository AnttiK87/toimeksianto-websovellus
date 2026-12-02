import { useState, useEffect } from 'react';
import assignmentLockService from '../services/assignmentLock.js';
import socket from '../services/socket.js';

const useAssignmentLock = (assignmentId: number | undefined, enabled: boolean) => {
  const [lockAcquired, setLockAcquired] = useState(false);
  const [lockMessage, setLockMessage] = useState('');

  useEffect(() => {
    if (!enabled || !assignmentId) {
      setLockAcquired(false);
      setLockMessage('');
      return;
    }

    let active = true;
    let acquired = false;
    let acquiring = false;
    let heartbeatInterval: ReturnType<typeof setInterval> | undefined;
    let releaseWhenAcquired = false;

    const stopHeartbeat = () => {
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = undefined;
      }
    };

    const release = async () => {
      if (!acquired || !socket.connected) return;

      acquired = false;
      stopHeartbeat();

      try {
        await assignmentLockService.releaseLock(assignmentId);
      } catch (error) {
        console.error('Lukituksen vapauttaminen epäonnistui:', error);
      }
    };

    const startLock = async () => {
      if (!active || acquiring || !socket.connected) return;

      acquiring = true;
      stopHeartbeat();

      try {
        const response = await assignmentLockService.acquireLock(assignmentId);

        if (!response.acquired) {
          if (active) {
            setLockAcquired(false);
            setLockMessage(response.message || 'Toinen käyttäjä muokkaa tätä toimeksiantoa.');
          }
          return;
        }

        acquired = true;

        if (!active || releaseWhenAcquired || !socket.connected) {
          await release();
          return;
        }

        setLockAcquired(true);
        setLockMessage('');

        heartbeatInterval = setInterval(async () => {
          try {
            const heartbeat = await assignmentLockService.heartbeatLock(assignmentId);

            if (!heartbeat.renewed) {
              acquired = false;
              setLockAcquired(false);
              setLockMessage('Muokkauslukitus on menetetty.');
              stopHeartbeat();
            }
          } catch {
            acquired = false;
            setLockAcquired(false);
            setLockMessage('Lukituksen uusiminen epäonnistui.');
            stopHeartbeat();
          }
        }, 20_000);
      } catch {
        if (active) {
          setLockAcquired(false);
          setLockMessage('Lukituksen hankkiminen epäonnistui.');
        }
      } finally {
        acquiring = false;
      }
    };

    const handleDisconnect = () => {
      acquired = false;
      stopHeartbeat();
      setLockAcquired(false);
      setLockMessage('Yhteys palvelimeen katkesi. Muokkaaminen on estetty.');
    };

    const handleConnect = () => {
      if (!active) return;

      setLockAcquired(false);
      setLockMessage('Yhteys palautui. Tarkistetaan muokkauslukitus...');
      void startLock();
    };

    socket.on('disconnect', handleDisconnect);
    socket.on('connect', handleConnect);

    const acquireTimeout = setTimeout(() => {
      void startLock();
    }, 0);

    return () => {
      clearTimeout(acquireTimeout);
      active = false;
      stopHeartbeat();

      socket.off('disconnect', handleDisconnect);
      socket.off('connect', handleConnect);

      if (acquiring) {
        releaseWhenAcquired = true;
      } else {
        void release();
      }
    };
  }, [assignmentId, enabled]);

  return {
    lockAcquired,
    lockMessage,
  };
};

export default useAssignmentLock;
