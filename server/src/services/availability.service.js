
import Hero from '../models/Hero.js';
import Mission from '../models/Mission.js';
import HeroAbility from '../models/HeroAbility.js';
import MissionAssignment from '../models/MissionAssignment.js';
import SystemSetting from '../models/SystemSetting.js';

/**
 * Checks whether two time intervals overlap.
 */
export function schedulesOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) {
    return false;
  }

  return startA < endB && startB < endA;
}

/**
 * Recalculates a hero's availability status.
 */
export async function recalculateHeroStatus(heroId) {
  const hero = await Hero.findById(heroId);

  if (!hero) {
    throw new Error('Hero not found');
  }

  const assignments = await MissionAssignment.find({
    heroId: hero._id,
  }).populate('missionId', 'status');

  const hasOngoingMission = assignments.some(
    (assignment) => assignment.missionId?.status === 'ONGOING'
  );

  let nextStatus;
  let nextManualRest = hero.manualRest;

  if (hasOngoingMission) {
    nextStatus = 'ON_MISSION';
    nextManualRest = false;
  } else if (hero.manualRest) {
    nextStatus = 'RESTING';
  } else {
    nextStatus = 'AVAILABLE';
  }

  if (
    hero.status !== nextStatus ||
    hero.manualRest !== nextManualRest
  ) {
    hero.status = nextStatus;
    hero.manualRest = nextManualRest;

    await hero.save();
  }

  return nextStatus;
}

/**
 * Gets the configurable fatigue threshold.
 */
export async function getFatigueThreshold() {
  const setting = await SystemSetting.findOne({
    key: 'max_active_missions_warning',
  });

  const parsed = setting ? parseInt(setting.value, 10) : 2;

  return Number.isNaN(parsed) || parsed < 1 ? 2 : parsed;
}

/**
 * Validates whether a hero can be assigned to a mission.
 */
export async function validateHeroAssignment(missionId, heroId) {
  const [mission, hero, fatigueThreshold] = await Promise.all([
    Mission.findById(missionId)
      .populate('requiredAbilities')
      .lean(),

    Hero.findById(heroId).lean(),

    getFatigueThreshold(),
  ]);

  if (!mission) {
    return {
      valid: false,
      hardConflicts: ['Mission not found.'],
      softWarnings: [],
      matchingAbilities: [],
      missingAbilities: [],
    };
  }

  if (!hero) {
    return {
      valid: false,
      hardConflicts: ['Hero not found.'],
      softWarnings: [],
      matchingAbilities: [],
      missingAbilities: [],
    };
  }

  const [missionAssignments, heroAbilities, heroAssignments] =
    await Promise.all([
      MissionAssignment.find({ missionId }).lean(),

      HeroAbility.find({ heroId })
        .populate('abilityId')
        .lean(),

      MissionAssignment.find({ heroId })
        .populate('missionId')
        .lean(),
    ]);

  const hardConflicts = [];
  const softWarnings = [];

  if (mission.status === 'COMPLETED') {
    hardConflicts.push(
      'Cannot assign heroes to an already completed mission.'
    );
  }

  if (
    missionAssignments.some(
      (assignment) => assignment.heroId.toString() === heroId.toString()
    )
  ) {
    hardConflicts.push(
      `${hero.name} is already assigned to this mission.`
    );
  }

  if (hero.status === 'RESTING') {
    hardConflicts.push(
      `${hero.name} is currently Resting and cannot be assigned until marked Available.`
    );
  }

  const activeOrPendingAssignments = heroAssignments.filter(
    (assignment) =>
      assignment.missionId &&
      assignment.missionId.status !== 'COMPLETED' &&
      assignment.missionId._id.toString() !== missionId.toString()
  );

  for (const existing of activeOrPendingAssignments) {
    if (
      schedulesOverlap(
        mission.scheduleStart,
        mission.scheduleEnd,
        existing.missionId.scheduleStart,
        existing.missionId.scheduleEnd
      )
    ) {
      hardConflicts.push(
        `Schedule conflict with "${existing.missionId.title}" (${existing.missionId.code}).`
      );
    }
  }

  const heroAbilityNames = new Set(
    heroAbilities
      .filter((item) => item.abilityId)
      .map((item) => item.abilityId.name)
  );

  const requiredAbilityNames = mission.requiredAbilities.map(
    (ability) => ability.name
  );

  const matchingAbilities = requiredAbilityNames.filter(
    (name) => heroAbilityNames.has(name)
  );

  const missingAbilities = requiredAbilityNames.filter(
    (name) => !heroAbilityNames.has(name)
  );

  if (
    requiredAbilityNames.length > 0 &&
    matchingAbilities.length === 0
  ) {
    softWarnings.push(
      `${hero.name} does not possess any of the required abilities (${requiredAbilityNames.join(', ')}).`
    );
  } else if (missingAbilities.length > 0) {
    softWarnings.push(
      `Missing ${missingAbilities.length} required ability/abilities: ${missingAbilities.join(', ')}.`
    );
  }

  const activeCount = activeOrPendingAssignments.length;

  if (hero.status === 'ON_MISSION') {
    softWarnings.push(
      `${hero.name} is currently On Mission (${activeCount} active/pending mission${activeCount === 1 ? '' : 's'}).`
    );
  }

  if (activeCount >= fatigueThreshold) {
    softWarnings.push(
      `Fatigue alert: ${hero.name} already has ${activeCount} active/pending missions (threshold: ${fatigueThreshold}).`
    );
  }

  return {
    valid: hardConflicts.length === 0,
    hardConflicts,
    softWarnings,
    matchingAbilities,
    missingAbilities,
  };
}

/**
 * Generates best-fit hero recommendations for a mission.
 */
export async function getMissionRecommendations(missionId) {
  const mission = await Mission.findById(missionId)
    .populate('requiredAbilities')
    .lean();

  if (!mission) {
    throw new Error('Mission not found');
  }

  const [heroes, fatigueThreshold] = await Promise.all([
    Hero.find().sort({ name: 1 }).lean(),
    getFatigueThreshold(),
  ]);

  const requiredNames = mission.requiredAbilities.map(
    (ability) => ability.name
  );

  const recommendations = await Promise.all(
    heroes.map(async (hero) => {
      const [heroAbilities, heroAssignments, missionAssignments] =
        await Promise.all([
          HeroAbility.find({ heroId: hero._id })
            .populate('abilityId')
            .lean(),

          MissionAssignment.find({ heroId: hero._id })
            .populate('missionId')
            .lean(),

          MissionAssignment.find({ missionId: mission._id }).lean(),
        ]);

      const validAbilities = heroAbilities.filter(
        (item) => item.abilityId
      );

      const heroAbilityNames = new Set(
        validAbilities.map((item) => item.abilityId.name)
      );

      const matchingAbilities = requiredNames.filter(
        (name) => heroAbilityNames.has(name)
      );

      const missingAbilities = requiredNames.filter(
        (name) => !heroAbilityNames.has(name)
      );

      const activeOrPending = heroAssignments.filter(
        (assignment) =>
          assignment.missionId &&
          assignment.missionId.status !== 'COMPLETED'
      );

      const activeMissionCount = activeOrPending.length;

      const hardConflicts = [];
      const softWarnings = [];

      if (
        missionAssignments.some(
          (assignment) =>
            assignment.heroId.toString() === hero._id.toString()
        )
      ) {
        hardConflicts.push('Already assigned to this mission.');
      }

      if (hero.status === 'RESTING') {
        hardConflicts.push('Hero is currently Resting.');
      }

      for (const existing of activeOrPending) {
        if (
          existing.missionId._id.toString() !== missionId.toString() &&
          schedulesOverlap(
            mission.scheduleStart,
            mission.scheduleEnd,
            existing.missionId.scheduleStart,
            existing.missionId.scheduleEnd
          )
        ) {
          hardConflicts.push(
            `Overlaps with ${existing.missionId.code} (${existing.missionId.title}).`
          );
        }
      }

      if (hero.status === 'ON_MISSION') {
        softWarnings.push('Currently On Mission.');
      }

      if (activeMissionCount >= fatigueThreshold) {
        softWarnings.push(
          `High workload (${activeMissionCount} active/pending missions).`
        );
      }

      if (missingAbilities.length > 0) {
        softWarnings.push(`Missing: ${missingAbilities.join(', ')}.`);
      }

      const eligible = hardConflicts.length === 0;

      let score = 0;

      if (eligible) {
        const abilityScore =
          requiredNames.length > 0
            ? Math.round(
                (matchingAbilities.length / requiredNames.length) * 60
              )
            : 45;

        const availabilityScore =
          hero.status === 'AVAILABLE' ? 25 : 10;

        const proficiencyBonus = Math.min(
          15,
          validAbilities
            .filter((item) =>
              requiredNames.includes(item.abilityId.name)
            )
            .reduce((sum, item) => sum + item.level, 0)
        );

        const workloadPenalty = activeMissionCount * 7;

        score = Math.max(
          5,
          Math.min(
            100,
            abilityScore +
              availabilityScore +
              proficiencyBonus -
              workloadPenalty
          )
        );
      }

      const reasons = [];

      if (!eligible) {
        reasons.push(`Ineligible: ${hardConflicts.join(' ')}`);
      } else {
        if (requiredNames.length > 0) {
          reasons.push(
            `Matches ${matchingAbilities.length}/${requiredNames.length} required abilities`
          );
        } else {
          reasons.push('No specific abilities required');
        }

        reasons.push(
          hero.status === 'AVAILABLE'
            ? 'Currently Available'
            : `On Mission (${activeMissionCount} active)`
        );

        if (activeMissionCount === 0) {
          reasons.push('Zero current workload');
        }
      }

      return {
        heroId: hero._id.toString(),
        code: hero.code,
        name: hero.name,
        alias: hero.alias,
        avatarUrl: hero.avatarUrl,
        status: hero.status,
        eligible,
        score,
        activeMissionCount,
        matchingAbilities,
        missingAbilities,
        hardConflicts,
        softWarnings,
        explanation: reasons.join(' · '),
      };
    })
  );

  recommendations.sort((a, b) => {
    if (a.eligible !== b.eligible) {
      return a.eligible ? -1 : 1;
    }

    if (b.score !== a.score) {
      return b.score - a.score;
    }

    return a.activeMissionCount - b.activeMissionCount;
  });

  return recommendations;
}
