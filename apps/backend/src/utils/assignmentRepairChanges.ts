import type { UsedCarForm, Repair } from '@assignment/shared';

import type { AssignmentChangeDetail } from '../services/assignmentNotificationService.js';

const repairNames: Record<string, string> = {
  'inspection.inspection.ready': 'Katsastus',
  'tyres.balancingNeeded.repair': 'Renkaiden tasapainotus',
  'tyres.newTyres.repair': 'Uudet renkaat',
  'service.repair': 'Huolto',
  'timing.repair': 'Jakopää',
  'otherServiceWork.heater.repair': 'Lisälämmitin',
  'otherServiceWork.ac.repair': 'Ilmastointi',
  'otherServiceWork.bulbChange.repair': 'Polttimoiden vaihto',
  'otherServiceWork.wheelAlignment.repair': 'Nelipyöräsuuntaus',
  'windshield.repair': 'Tuulilasi',
  'damage.repair': 'Vauriokorjaus',
  'bodyWarranty.repair': 'Koritakuu',
};

const repairNeededFields: Record<string, string> = {
  'inspection.needed': 'Katsastus',
  'tyres.balancingNeeded.balancingNeeded': 'Renkaiden tasapainotus',
  'tyres.newTyres.newTyres': 'Uudet renkaat',
  'service.needed': 'Huolto',
  'timing.beltChangeNeeded': 'Jakohihna',
  'timing.chainChangeNeeded': 'Jakoketju',
  'otherServiceWork.heater.heaterRepair': 'Lisälämmitin',
  'otherServiceWork.ac.acRepair': 'Ilmastointi',
  'otherServiceWork.bulbChange.bulbChange': 'Polttimoiden vaihto',
  'otherServiceWork.wheelAlignment.wheelAlignment': 'Nelipyöräsuuntaus',
  'windshield.change': 'Tuulilasi',
  'damage.damaged': 'Vauriokorjaus',
  'bodyWarranty.enabled': 'Koritakuu',
};

export const getAssignmentRepairChanges = (
  oldAssignment: UsedCarForm,
  patches: { path: string; value: unknown }[],
): AssignmentChangeDetail[] => {
  const changes: AssignmentChangeDetail[] = [];

  for (const patch of patches) {
    // Varausajan lisääminen tai muuttaminen.
    const reservationPaths: Record<string, string> = {
      'inspection.inspection.reservation': 'Katsastus',
      'service.repair.reservation': 'Huolto',
      'tyres.balancingNeeded.repair.reservation': 'Renkaiden tasapainotus',
      'tyres.newTyres.repair.reservation': 'Uudet renkaat',
      'windshield.repair.reservation': 'Tuulilasi',
      'damage.repair.reservation': 'Vauriokorjaus',
      'bodyWarranty.repair.reservation': 'Koritakuu',
      'otherServiceWork.heater.repair.reservation': 'Lisälämmitin',
      'otherServiceWork.ac.repair.reservation': 'Ilmastointi',
      'otherServiceWork.bulbChange.repair.reservation': 'Polttimoiden vaihto',
      'otherServiceWork.wheelAlignment.repair.reservation': 'Nelipyöräsuuntaus',
    };

    if (patch.path === 'timing.repair.reservation') {
      const timingName =
        oldAssignment.timing.type === 0
          ? 'Jakohihna'
          : oldAssignment.timing.type === 1
            ? 'Jakoketju'
            : 'Jakopää';

      const oldValue = getValueAtPath(oldAssignment, patch.path);

      if (oldValue !== patch.value && patch.value !== undefined && patch.value !== '') {
        changes.push({
          type: 'repair_scheduled',
          description: oldValue ? `Aika muutettu: ${timingName}` : `Aika varattu: ${timingName}`,
          createdAt: new Date().toISOString(),
        });
      }

      continue;
    }

    const reservationName = reservationPaths[patch.path];

    // Dynaamisten korjausten varausajat.
    const dynamicReservationMatch = patch.path.match(
      /^otherServiceWork\.otherRepairs\[(\d+)\]\.repair\.reservation$/,
    );

    if (dynamicReservationMatch) {
      const index = Number(dynamicReservationMatch[1]);
      const oldRepair = oldAssignment.otherServiceWork.otherRepairs[index];

      if (!oldRepair) continue;

      const oldValue = oldRepair.repair?.reservation;

      if (oldValue !== patch.value && patch.value !== undefined && patch.value !== '') {
        changes.push({
          type: 'repair_scheduled',
          description: oldValue
            ? `Aika muutettu: ${oldRepair.otherRepair}`
            : `Aika varattu: ${oldRepair.otherRepair}`,
          createdAt: new Date().toISOString(),
        });
      }

      continue;
    }

    if (reservationName) {
      const oldValue = getValueAtPath(oldAssignment, patch.path);

      if (oldValue !== patch.value && patch.value !== undefined && patch.value !== '') {
        changes.push({
          type: 'repair_scheduled',
          description: oldValue
            ? `Aika muutettu: ${reservationName}`
            : `Aika varattu: ${reservationName}`,
          createdAt: new Date().toISOString(),
        });
      }

      continue;
    }

    // Uusi korjaustarve tai korjaustarpeen poistaminen.
    const repairNeededName = repairNeededFields[patch.path];

    if (repairNeededName) {
      const oldValue = getValueAtPath(oldAssignment, patch.path);

      if (oldValue !== true && patch.value === true) {
        changes.push({
          type: 'repair_added',
          description: `Korjaus lisätty: ${repairNeededName}`,
          createdAt: new Date().toISOString(),
        });
      } else if (oldValue === true && patch.value === false) {
        changes.push({
          type: 'repair_removed',
          description: `Korjaus poistettu: ${repairNeededName}`,
          createdAt: new Date().toISOString(),
        });
      }

      continue;
    }

    // Korjauksen valmistuminen tai palautuminen keskeneräiseksi.
    const readyMatch = patch.path.match(/^(.+)\.ready$/);

    if (readyMatch) {
      const repairPath = readyMatch[1];
      const name = getRepairName(repairPath, oldAssignment);

      if (!name) continue;

      const oldReady = getValueAtPath(oldAssignment, patch.path);

      if ((oldReady === false || oldReady == null) && patch.value === true) {
        changes.push({
          type: 'repair_completed',
          description: `Valmis: ${name}`,
          createdAt: new Date().toISOString(),
        });
      } else if (oldReady === true && patch.value === false) {
        changes.push({
          type: 'repair_completed',
          description: `Valmistuminen peruttu: ${name}`,
          createdAt: new Date().toISOString(),
        });
      }

      continue;
    }

    // Uudet muut korjaustyöt lisätään tai poistetaan koko taulukon päivityksenä.
    if (patch.path === 'otherServiceWork.otherRepairs') {
      const oldRepairs = oldAssignment.otherServiceWork.otherRepairs ?? [];
      const newRepairs = patch.value as UsedCarForm['otherServiceWork']['otherRepairs'];

      if (!Array.isArray(newRepairs)) continue;

      const oldIds = new Set(oldRepairs.map((repair) => repair.id));
      const newIds = new Set(newRepairs.map((repair) => repair.id));

      // Uudet korjaukset
      for (const repair of newRepairs) {
        if (!oldIds.has(repair.id) && repair.otherRepair.trim()) {
          changes.push({
            type: 'repair_added',
            description: `Korjaus lisätty: ${repair.otherRepair}`,
            createdAt: new Date().toISOString(),
          });
        }
      }

      // Poistetut korjaukset
      for (const repair of oldRepairs) {
        if (!newIds.has(repair.id) && repair.otherRepair.trim()) {
          changes.push({
            type: 'repair_removed',
            description: `Korjaus poistettu: ${repair.otherRepair}`,
            createdAt: new Date().toISOString(),
          });
        }
      }

      continue;
    }

    // Korjausobjektin luominen, jos sellainen tallennetaan suoraan.
    const repairPath = Object.keys(repairNames).find((path) => patch.path === path);

    if (repairPath) {
      const oldRepair = getValueAtPath(oldAssignment, repairPath) as Repair | null;
      const newRepair = patch.value as Repair | null;

      if (!oldRepair && newRepair) {
        changes.push({
          type: 'repair_added',
          description: `Lisätty: ${repairNames[repairPath]}`,
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  return changes;
};

const getValueAtPath = (object: unknown, path: string): unknown => {
  return path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .reduce<unknown>((current, key) => {
      if (current === null || typeof current !== 'object') return undefined;

      return (current as Record<string, unknown>)[key];
    }, object);
};

const getRepairName = (repairPath: string, oldAssignment: UsedCarForm): string | undefined => {
  const directName = repairNames[repairPath];

  if (directName) return directName;

  // Dynaamisesti lisätyt korjaustyöt.
  const otherRepairMatch = repairPath.match(/^otherServiceWork\.otherRepairs\[(\d+)\]\.repair$/);

  if (otherRepairMatch) {
    return oldAssignment.otherServiceWork.otherRepairs[Number(otherRepairMatch[1])]?.otherRepair;
  }

  return undefined;
};
