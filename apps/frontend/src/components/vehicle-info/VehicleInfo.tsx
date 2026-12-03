import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card } from 'react-bootstrap';

import { locations } from '../../utils/formOptions.js';

import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch } from '../../reducers/store.js';
import type { RootState } from '../../reducers/store.js';

import {
  fetchAssignment,
  editRepairs,
  fetchPaintAssignment,
} from '../../reducers/assignmentReducer.js';

import useAssignmentLock from '../../hooks/useAssignmentLock.js';

import { fetchSalesUsers } from '../../reducers/usersReducer.js';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faX, faInfoCircle } from '@fortawesome/free-solid-svg-icons';

import Button from '../uiComponents/Button.js';
import SelectField from '../uiComponents/SelectField.js';
import AnimatedCheckbox from '../uiComponents/AnimatedCheckbox.js';
import DateField from '../uiComponents/DateField.js';
import TextAreaField from '../uiComponents/TextAreaField.js';

import AssignmentHistory from '../assignment-list/AssignmentHistory.js';

import type { RepairPatch, User } from '../../../../../packages/shared/src/index.js';

import './VehicleInfo.css';

const VehicleInfo = () => {
  const today = new Date().toISOString().split('T')[0];
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const { index } = useParams<{ index: string }>();
  const id = Number(index);

  const { lockAcquired, lockMessage } = useAssignmentLock(id, Boolean(true));

  const user = useSelector((state: RootState) => state.user);

  const savedAssignment = useSelector((state: RootState) => state.assignment.selectedAssignment);
  const paintAssignment = useSelector((state: RootState) => state.assignment.paintAssignment);

  const salesUsers: User[] = useSelector((state: RootState) => state.users.salesUsers);

  const [localRepairs, setLocalRepairs] = useState<RepairPatch[]>([]);
  const [location, setLocation] = useState(savedAssignment.location);
  const [handOverDate, setHandOverDate] = useState(savedAssignment.handOverDate);
  const [sold, setSold] = useState(savedAssignment.sold);

  const [additionalInfo, setAdditionalInfo] = useState(savedAssignment.additionalInfo || '');

  useEffect(() => {
    setLocation(savedAssignment.location);
    setAdditionalInfo(savedAssignment.additionalInfo || '');
  }, [savedAssignment]);

  useEffect(() => {
    setLocation(savedAssignment.location);
    setHandOverDate(savedAssignment.handOverDate);
    setSold(savedAssignment.sold);
  }, [savedAssignment]);

  useEffect(() => {
    if (!user) navigate('/');
  }, [user]);

  useEffect(() => {
    if (!isNaN(id)) dispatch(fetchAssignment(id));
  }, [id, dispatch]);

  useEffect(() => {
    if (!isNaN(id)) {
      dispatch(fetchPaintAssignment(id));
    }
  }, [id, dispatch]);

  useEffect(() => {
    dispatch(fetchSalesUsers());
  }, [dispatch]);

  useEffect(() => {
    setLocation(savedAssignment.location);
  }, [savedAssignment.location]);

  const salesMap = useMemo(() => {
    return Object.fromEntries(salesUsers.map((u) => [u.id, u.name]));
  }, [salesUsers]);

  const formatFiDate = (dateStr?: string | null) => {
    if (!dateStr) return 'Ei määritetty';

    const date = new Date(dateStr);

    if (isNaN(date.getTime())) return 'Ei määritetty';

    return new Intl.DateTimeFormat('fi-FI').format(date);
  };

  const isInspectionSoon = (dateStr?: string | null) => {
    if (!dateStr) return false;

    const today = new Date();
    const inspectionDate = new Date(dateStr);

    if (isNaN(inspectionDate.getTime())) return false;

    const diffMs = inspectionDate.getTime() - today.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    return diffDays <= 30;
  };

  const updatePatch = (
    setLocalRepairs: React.Dispatch<React.SetStateAction<RepairPatch[]>>,
    path: string,
    value: RepairPatch['value'],
  ) => {
    setLocalRepairs((prev) => {
      const filtered = prev.filter((p) => p.path !== path);
      return [...filtered, { path, value }];
    });
  };

  const handleSave = async () => {
    if (!id || localRepairs.length === 0) return;

    await dispatch(editRepairs(id, localRepairs));
    setLocalRepairs([]);
  };

  const close = () => {
    if (localRepairs.length === 0) {
      navigate('/toimeksiannot');
      setLocalRepairs([]);
      return;
    }

    const confirmed = window.confirm(
      'Sinulla on tallentamattomia muutoksia. Haluatko varmasti poistua?',
    );

    if (confirmed) navigate('/toimeksiannot');
  };

  return (
    <div className="handle-repair-container">
      <Card className="handle-repair-card">
        <Card.Body>
          {!lockAcquired && (
            <div className="lock-message">
              <h3 className="text-danger">
                {lockMessage
                  ? 'Toimeksianto on lukittu! Voit tarkastella tietoja, mutta et muokata niitä.'
                  : 'Odotetaan muokkauslukitusta...'}
              </h3>
              <h5 className="text-danger">{lockMessage}</h5>
            </div>
          )}
          <div className="same-row-repair">
            <h1>Ajoneuvon tiedot:</h1>
            <FontAwesomeIcon className="close-icon" onClick={() => close()} icon={faX} />
          </div>
          <h2 className="noMargin">{savedAssignment.car.makeAndModel}</h2>
          <h3 className="noMargin">Rekisteritunnus: {savedAssignment.regNum}</h3>
          <div className="same-row">
            <p className="noMargin">
              <strong>Alustanumero:</strong> {savedAssignment.vin}
            </p>
            <p className="noMargin">
              <strong>Ajomäärä:</strong> {savedAssignment.car.mileage} km
            </p>
          </div>
          <div className="same-row">
            <p className="noMargin">
              <strong>Rek.pvm:</strong> {formatFiDate(savedAssignment.car.regDate)}
            </p>
            {savedAssignment.warranty.enabled && (
              <>
                <p className="noMargin bold red">TEHDAS TAKUU ON VOIMASSA</p>
                <p className="noMargin">
                  {savedAssignment.warranty.until
                    ? formatFiDate(savedAssignment.warranty.until) + ' asti'
                    : 'Päättymispäivää ei ole merkattu'}
                </p>
              </>
            )}
          </div>
          <div className="same-row">
            <p
              className="noMargin"
              style={{
                color: isInspectionSoon(savedAssignment.inspection.date) ? 'red' : undefined,
                fontWeight: isInspectionSoon(savedAssignment.inspection.date) ? 'bold' : undefined,
              }}
            >
              <strong style={{ color: 'black' }}>Seuraava katsastus:</strong>{' '}
              {formatFiDate(savedAssignment.inspection.date)}
            </p>
          </div>
          <div className="same-row">
            <p className="noMargin">
              <strong style={{ color: 'black' }}>Seuraava huolto:</strong>{' '}
              {formatFiDate(savedAssignment.serviceHistory.nextServiceDate)} tai{' '}
              {savedAssignment.serviceHistory.nextService} tkm
            </p>
          </div>
          <div className="same-row">
            <p className="noMargin">
              <strong style={{ color: 'black' }}>Kesärenkaat: </strong>
              {savedAssignment.tyres.summer} mm,{' '}
              <strong style={{ color: 'black' }}>Talvirenkaat: </strong>{' '}
              {savedAssignment.tyres.winter}mm ja{' '}
              {savedAssignment.tyres.winterType === 1 ? 'kitkat' : 'nastat'}
            </p>
          </div>
          {savedAssignment.sold && (
            <div className="same-row">
              <p className="noMargin bold" style={{ color: 'red' }}>
                TÄMÄ AUTO ON MYYTY!
              </p>
              <p className="noMargin" style={{ color: 'red' }}>
                <strong>Luovutus päivä:</strong> {formatFiDate(savedAssignment.handOverDate)}
              </p>
            </div>
          )}
          <div className="same-row">
            <p className="noMargin">
              <strong>Ottanut vastaan:</strong>{' '}
              {salesUsers.find((u) => u.id === savedAssignment.salesMan)?.name}
            </p>

            {savedAssignment.sold && (
              <p className="noMargin">
                <strong>Myynyt:</strong>{' '}
                {salesUsers.find((u) => u.id === savedAssignment.soldBy)?.name}
              </p>
            )}
          </div>
          <div className="same-row">
            <p className="noMargin">
              <strong>Toimeksianto:</strong> {formatFiDate(savedAssignment.date)},{' '}
              {savedAssignment.assigneer}
            </p>
          </div>
          <AssignmentHistory assignmentId={id} />
          <div className="border-top">
            <fieldset
              disabled={!lockAcquired}
              style={{ border: 'none', padding: 0, margin: 0, minWidth: 0 }}
            >
              <div className="same-row">
                <p className="bold noMargin">Myyty:</p>
                <AnimatedCheckbox
                  checked={sold}
                  onChange={(v) => {
                    setSold(v);
                    updatePatch(setLocalRepairs, 'sold', v);
                  }}
                />
                <DateField
                  label="Luovutuspäivä"
                  value={handOverDate}
                  min={today}
                  onChange={(v) => {
                    setHandOverDate(v);
                    updatePatch(setLocalRepairs, 'handOverDate', v);
                  }}
                />
                <SelectField
                  label="Ajoneuvon sijainti"
                  options={locations}
                  value={location}
                  classSelect="location-select"
                  classLabel="location-label"
                  onChange={(v) => {
                    setLocation(v);
                    updatePatch(setLocalRepairs, 'location', v);
                  }}
                />
              </div>
              <div>
                <h3 className="additional-info">
                  {' '}
                  <FontAwesomeIcon className="info-icon" icon={faInfoCircle} />
                  Lisätietoja:
                </h3>
                <TextAreaField
                  label="Muita tietoa ajoneuvosta tai korjauksista"
                  value={additionalInfo}
                  onChange={(v) => {
                    setAdditionalInfo(v);
                    setLocalRepairs((prev) => {
                      const filtered = prev.filter((p) => p.path !== 'additionalInfo');

                      return [
                        ...filtered,
                        {
                          path: 'additionalInfo',
                          value: v,
                        },
                      ];
                    });
                  }}
                  rows={10}
                  custom="text-area info-text info-text-repair"
                  customLabel="info-label-repair"
                  customGroup="paint-description-top"
                />
              </div>
            </fieldset>
            <div className="save-button buttons margin-top">
              {paintAssignment.id && (
                <Button
                  variant="primary"
                  type="button"
                  onClick={() => navigate(`/toimeksiannot/maalaus/${savedAssignment.id}`)}
                >
                  Katso auton maalauslomake
                </Button>
              )}
              <Button variant="danger" type="button" onClick={() => close()}>
                Sulje
              </Button>
              <Button variant="primary" type="button" onClick={() => handleSave()}>
                Tallenna
              </Button>
            </div>
          </div>
        </Card.Body>
      </Card>
    </div>
  );
};

export default VehicleInfo;
