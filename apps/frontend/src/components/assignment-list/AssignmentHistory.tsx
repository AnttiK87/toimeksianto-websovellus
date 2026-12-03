import { useEffect, useState } from 'react';
import notificationService, {
  type AssignmentHistoryItem,
} from '../../services/notificationService.js';

import './AssignmentHistory.css';

interface Props {
  assignmentId: number;
}

const AssignmentHistory = ({ assignmentId }: Props) => {
  const [history, setHistory] = useState<AssignmentHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isOpen, setIsOpen] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchHistory = async () => {
      setLoading(true);
      setError('');

      try {
        const data = await notificationService.getAssignmentHistory(assignmentId);

        if (active) {
          setHistory(data);
        }
      } catch {
        if (active) {
          setError('Muutoshistorian hakeminen epäonnistui.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void fetchHistory();

    return () => {
      active = false;
    };
  }, [assignmentId]);

  const unreadCount = history.filter((item) => item.isUnread).length;

  if (loading) {
    return <p>Haetaan muutoshistoriaa...</p>;
  }

  if (error) {
    return <p className="text-danger">{error}</p>;
  }

  return (
    <div className="assignment-history mt-3">
      <button
        type="button"
        className="btn-history btn btn-light w-100 d-flex justify-content-between align-items-center border"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
      >
        <span className="d-flex align-items-center gap-2">
          <strong>Muutoshistoria </strong>
          {unreadCount > 0 && (
            <span className="badge rounded-pill bg-primary">{unreadCount} uutta muutosta</span>
          )}
        </span>

        <span className="ms-auto">{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className="border border-top-0 rounded-bottom p-3">
          {history.length === 0 ? (
            <p className="mb-0 text-muted">Ei vielä kirjattuja muutoksia.</p>
          ) : (
            <div className="assignment-history-list">
              {history.map((item) => (
                <div
                  key={item.id}
                  className={`assignment-history-item ${
                    item.isUnread ? 'assignment-history-item-unread' : ''
                  }`}
                >
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    {item.isUnread && (
                      <span className="badge-item">
                        <strong>UUSI</strong>
                      </span>
                    )}
                    <div className="assignment-history-description">{item.description}</div>
                  </div>

                  <small className="text-muted d-block mt-1">
                    {item.User?.name ?? item.user?.name ?? 'Tuntematon käyttäjä'}
                    {' · '}
                    {new Date(item.createdAt).toLocaleString('fi-FI')}
                  </small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AssignmentHistory;
