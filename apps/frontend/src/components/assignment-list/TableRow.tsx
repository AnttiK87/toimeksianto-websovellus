import { locations } from '../../utils/formOptions.js';
import { collectRepairs, getRepairStats, groupRepairsByCategory } from '../../utils/repairs.js';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faWrench,
  faCar,
  faCircleDot,
  faPen,
  faTrash,
  faMoneyBillWave,
  faLock,
  faBell,
  faRotate,
  faCircleCheck,
} from '@fortawesome/free-solid-svg-icons';

import type { UsedCarForm, StatsGeneral } from '../../../../../packages/shared/src/index.js';

const IconTooltip = ({ text, children }: { text: string; children: React.ReactNode }) => {
  return (
    <span className="custom-tooltip">
      {children}
      <span className="custom-tooltip-content">{text}</span>
    </span>
  );
};

interface TableRowProps {
  index: number;
  assignment: UsedCarForm;
  editAssignment: (assignment: UsedCarForm) => void;
  deleteAssignment: (assignment: UsedCarForm) => void;
  editRepair: (id: number | undefined) => void;
  openLocationEdit: (assignment: UsedCarForm) => void;
  showInfo: (id: number | undefined) => void;
  isLocked: boolean;
  lockUserName?: string;
  notificationType?: 'new' | 'updated' | null;
  isNew?: boolean;
}

const TableRow: React.FC<TableRowProps> = ({
  index,
  assignment,
  editAssignment,
  editRepair,
  deleteAssignment,
  openLocationEdit,
  showInfo,
  isLocked,
  lockUserName,
  notificationType,
  isNew,
}) => {
  const repairs = collectRepairs(assignment);
  const stats = getRepairStats(repairs);
  const grouped = groupRepairsByCategory(repairs);

  const statsTyres = getRepairStats(grouped.tyres);
  const statsBody = getRepairStats(grouped.body);
  const statsGeneral = getRepairStats(grouped.general);

  const allRepairsReady = stats.total > 0 && stats.ready === stats.total;

  const getRepairColor = (stats: StatsGeneral) => {
    if (stats.total === 0) return 'grey';
    if (stats.handled < stats.total) return 'red';
    if (stats.ready === stats.total) return 'green';
    return 'orange';
  };

  const getChangeDescription = (detail: { type: string; description: string }) => {
    switch (detail.type) {
      case 'repair_added':
        return `${detail.description} lisätty`;
      case 'repair_completed':
        return `${detail.description} korjattu`;
      case 'repair_reopened':
        return `${detail.description} avattu uudelleen`;
      default:
        return detail.description;
    }
  };

  const formatFiDate = (dateStr?: string | null) => {
    if (!dateStr) return 'Ei määritetty';

    const date = new Date(dateStr);

    if (isNaN(date.getTime())) return 'Ei määritetty';

    return new Intl.DateTimeFormat('fi-FI').format(date);
  };

  const repairTypeIcons = [
    {
      icon: faWrench,
      color: getRepairColor(statsGeneral),
    },
    {
      icon: faCircleDot,
      color: getRepairColor(statsTyres),
    },
    {
      icon: faCar,
      color: getRepairColor(statsBody),
    },
  ].filter(Boolean);

  return (
    <tr
      className={
        isLocked
          ? 'table-secondary'
          : assignment.sold && allRepairsReady
            ? 'table-success'
            : assignment.sold
              ? 'table-danger'
              : 'table-normal'
      }
      key={index}
    >
      <td className="centerItem status-cell">
        {isNew && (
          <IconTooltip text="Uusi toimeksianto">
            <FontAwesomeIcon
              icon={faBell}
              style={{
                color: 'orange',
                fontSize: '18px',
              }}
            />
          </IconTooltip>
        )}

        {notificationType === 'updated' && (
          <IconTooltip text={'Muokattu'}>
            <FontAwesomeIcon
              icon={faRotate}
              style={{
                color: 'orange',
                fontSize: '18px',
              }}
            />
          </IconTooltip>
        )}

        {isLocked && (
          <IconTooltip
            text={lockUserName ? `${lockUserName}: Muokkaus käynnissä` : 'Toimeksianto on lukittu'}
          >
            <FontAwesomeIcon
              icon={faLock}
              style={{
                color: 'orange',
                fontSize: '18px',
              }}
            />
          </IconTooltip>
        )}

        <IconTooltip text={'Kaikki työt valmiit'}>
          <FontAwesomeIcon
            icon={faCircleCheck}
            style={{
              display: allRepairsReady ? 'inline-block' : 'none',
              color: 'green',
              fontSize: '18px',
            }}
          />
        </IconTooltip>

        {assignment.sold && (
          <IconTooltip text={'Auto myyty, lähtee: ' + formatFiDate(assignment.handOverDate)}>
            <FontAwesomeIcon
              icon={faMoneyBillWave}
              style={{
                color: 'green',
                fontSize: '18px',
              }}
            />
          </IconTooltip>
        )}
      </td>
      <td style={{ cursor: 'pointer' }} onClick={() => showInfo(assignment.id)}>
        {assignment.regNum}
      </td>
      <td>{assignment.car.makeAndModel}</td>
      <td onClick={() => openLocationEdit(assignment)} style={{ cursor: 'pointer' }}>
        {locations.find((l) => l.id === assignment.location)?.label ?? '-'}
      </td>
      <td className="centerItem">
        {stats.handled} / {stats.total}
      </td>
      <td className="centerItem">
        {stats.ready} / {stats.total}
      </td>
      <td
        className="centerItem"
        onClick={() => editRepair(assignment.id)}
        style={{ cursor: 'pointer' }}
      >
        {repairTypeIcons.map((item, idx) => (
          <FontAwesomeIcon
            key={idx}
            icon={item!.icon}
            style={{
              marginRight: 8,
              color: item!.color,
            }}
          />
        ))}
      </td>
      <td className="centerItem">
        <FontAwesomeIcon
          icon={faPen}
          onClick={() => editAssignment(assignment)}
          style={{ cursor: 'pointer' }}
        />
        <FontAwesomeIcon
          icon={faTrash}
          onClick={() => {
            if (!isLocked) deleteAssignment(assignment);
          }}
          style={{
            cursor: isLocked ? 'not-allowed' : 'pointer',
            color: isLocked ? 'gray' : 'red',
            marginLeft: '10px',
            opacity: isLocked ? 0.4 : 1,
          }}
        />
      </td>
    </tr>
  );
};

export default TableRow;
