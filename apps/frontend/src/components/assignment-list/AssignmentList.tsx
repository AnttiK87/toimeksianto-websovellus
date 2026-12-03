import { useEffect, useState, useMemo } from 'react';
import { Table, Card, Spinner } from 'react-bootstrap';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';

import UsedCarAssignment from '../assignment-form/UsedCarAssignment.js';
import { initialUsedCarForm } from '../assignment-form/initialUsedCarForm.js';

import { useAppDispatch, useAppSelector } from '../../hooks/useRedux.js';
import { fetchAllAssignments, removeAssignrment } from '../../reducers/assignmentReducer.js';
import { useSelector } from 'react-redux';
import type { RootState } from '../../reducers/store.js';

import type { UsedCarForm } from '../../../../../packages/shared/src/index.js';
import type { AssignmentNotification } from '../../services/notificationService.js';

import { useNavigate } from 'react-router-dom';

import TableRow from './TableRow.js';
import QuickLocationEdit from '../location-edit/QuickLocationEdit.js';

import socket from '../../services/socket.js';
import assignmentLockService from '../../services/assignmentLock.js';

import './AssignmentList.css';

const AssignmentList = () => {
  const dispatch = useAppDispatch();

  const user = useSelector((state: RootState) => state.user);

  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate('/');
    }
  }, [user]);

  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [edit, setEdit] = useState(false);
  const [selected, setSelected] = useState<UsedCarForm>(initialUsedCarForm);
  const [search, setSearch] = useState('');

  const [locationEdit, setLocationEdit] = useState<null | UsedCarForm>(null);
  const [show, setShow] = useState(false);

  interface AssignmentLockInfo {
    assignmentId: number;
    userId: number;
    userName?: string;
  }

  const [assignmentLocks, setAssignmentLocks] = useState<Record<number, AssignmentLockInfo>>({});

  const openLocationEdit = (assignment: UsedCarForm) => {
    setLocationEdit(assignment);
    setShow(true);
  };

  const closeLocationEdit = () => {
    setLocationEdit(null);
    setShow(false);
  };

  const allAssignments = useAppSelector((state) => state.assignment.allAssignments);
  const notifications = useAppSelector(
    (state) => state.notification.notifications,
  ) as AssignmentNotification[];

  const getAssignmentNotification = (assignmentId: number) => {
    return notifications.find((notification) => notification.assignmentId === assignmentId);
  };

  useEffect(() => {
    if (!user) {
      return;
    }

    setIsLoading(true);
    setIsError(false);

    dispatch(fetchAllAssignments())
      .then(() => setIsLoading(false))
      .catch(() => {
        setIsLoading(false);
        setIsError(true);
      });
  }, [dispatch, user]);

  useEffect(() => {
    const handleInitialLocks = (locks: AssignmentLockInfo[]) => {
      const lockMap: Record<number, AssignmentLockInfo> = {};

      locks.forEach((lock) => {
        lockMap[lock.assignmentId] = lock;
      });

      setAssignmentLocks(lockMap);
    };

    const handleLockUpdate = (data: AssignmentLockInfo & { locked: boolean }) => {
      setAssignmentLocks((prev) => {
        const updated = { ...prev };

        if (data.locked) {
          updated[data.assignmentId] = data;
        } else {
          delete updated[data.assignmentId];
        }

        return updated;
      });
    };

    socket.on('assignment-locks:initial', handleInitialLocks);
    socket.on('assignment-lock:updated', handleLockUpdate);

    // Pyydetään nykyiset lukitukset myös silloin,
    // kun Socket-yhteys on muodostettu jo ennen sivun avaamista.
    if (socket.connected) {
      socket.emit('assignment-locks:request');
    }

    socket.on('connect', () => {
      socket.emit('assignment-locks:request');
    });

    return () => {
      socket.off('assignment-locks:initial', handleInitialLocks);
      socket.off('assignment-lock:updated', handleLockUpdate);
    };
  }, []);

  const editAssignment = (assignment: UsedCarForm) => {
    setSelected(assignment);
    setEdit(true);
  };

  const deleteAssignment = async (assignment: UsedCarForm) => {
    const confirmed = window.confirm(
      `Haluatko varmasti poistaa toimeksiannon rekisterinumerolla: ${assignment.regNum}?`,
    );

    if (!confirmed || !assignment.id) return;

    try {
      const lockResponse = await assignmentLockService.acquireLock(assignment.id);

      if (!lockResponse.acquired) {
        window.alert(lockResponse.message || 'Toinen käyttäjä muokkaa tätä toimeksiantoa.');
        return;
      }

      await dispatch(removeAssignrment(assignment));
    } catch (error) {
      console.error('Toimeksiannon poistaminen epäonnistui:', error);
      window.alert('Toimeksiannon lukitseminen tai poistaminen epäonnistui.');
    }
  };

  const editRepairs = (id: number | undefined) => {
    navigate(`/toimeksiannot/${id}`);
  };

  const showInfo = (id: number | undefined) => {
    navigate(`/ajoneuvon-tiedot/${id}`);
  };

  const filteredAssignments = useMemo(() => {
    const query = search.toLowerCase();

    return [...allAssignments]
      .filter((a: UsedCarForm) => {
        return a.regNum?.toLowerCase().startsWith(query) || a.vin?.toLowerCase().startsWith(query);
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [allAssignments, search]);

  if (edit) {
    return <UsedCarAssignment assignment={selected} edit={edit} setEdit={setEdit} />;
  }

  return (
    <div className="assignment-container">
      <Card className="assignment-card">
        <Card.Body>
          <div className="headerAndSearch">
            <h2 className="assignment-title">Toimeksiannot</h2>
            <div className="searchCont">
              <input
                className="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                type="text"
                placeholder="Haku rek.nro tai VIN..."
              />
              <FontAwesomeIcon icon={faMagnifyingGlass} />
            </div>
          </div>

          <Table hover>
            <thead>
              <tr>
                <th className="centerItem">Tila</th>
                <th>Rek.nro</th>
                <th>Merkki ja malli</th>
                <th>Sijainti</th>
                <th className="centerItem">Käsitelty</th>
                <th className="centerItem">Valmiit</th>
                <th className="centerItem">Korjaukset</th>
                <th className="centerItem">Muokkaa</th>
              </tr>
            </thead>

            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={2} className="table-message">
                    <Spinner animation="border" size="sm" /> Ladataan...
                  </td>
                </tr>
              )}

              {isError && (
                <tr>
                  <td colSpan={2} className="table-error">
                    Virhe toimeksiantoja ladattaessa
                  </td>
                </tr>
              )}

              {!isLoading && !isError && allAssignments.length === 0 && (
                <tr>
                  <td colSpan={2} className="table-message">
                    Ei toimeksiantoja
                  </td>
                </tr>
              )}

              {!isLoading &&
                !isError &&
                filteredAssignments.map((assignment, index) => (
                  <>
                    <TableRow
                      index={index}
                      assignment={assignment}
                      editAssignment={editAssignment}
                      editRepair={editRepairs}
                      deleteAssignment={deleteAssignment}
                      openLocationEdit={openLocationEdit}
                      showInfo={showInfo}
                      isLocked={Boolean(assignmentLocks[assignment.id])}
                      lockUserName={assignmentLocks[assignment.id]?.userName}
                      notificationType={
                        getAssignmentNotification(assignment.id)?.notificationType ?? null
                      }
                      isNew={getAssignmentNotification(assignment.id)?.isNew ?? false}
                    />
                  </>
                ))}
            </tbody>
          </Table>
        </Card.Body>
      </Card>
      {locationEdit && (
        <QuickLocationEdit
          show={show}
          currentAssignment={locationEdit}
          closeLocationEdit={closeLocationEdit}
        />
      )}
    </div>
  );
};

export default AssignmentList;
