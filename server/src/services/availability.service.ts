import { prisma } from '../lib/prisma';

export interface AssignmentValidationResult {
  valid: boolean;
  hardConflicts: string[];
  softWarnings: string[];
  matchingAbilities: string[];
  missingAbilities: string[];
}

export interface HeroRecommendation {
  heroId: string;
  code: string;
  name: string;
  alias: string;
  avatarUrl: string;
  status: string;
  eligible: boolean;
  score: number;
  activeMissionCount: number;
  matchingAbilities: string[];
  missingAbilities: string[];
  hardConflicts: string[];
  softWarnings: string[];
  explanation: string;
}

/**
 * Checks whether two time intervals [startA, endA] and [startB, endB] overlap.
 */
export function schedulesOverlap(
  startA: Date | null | undefined,
  endA: Date | null | undefined,
  startB: Date | null | undefined,
  endB: Date | null | undefined
): boolean {
  if (!startA || !endA || !startB || !endB) {
    return false;
  }
  return startA < endB && startB < endA;
}

/**
 * Recalculates a hero's availability status based on their active (ONGOING) assignments
 * and whether they are manually placed in RESTING.
 *
 * Rules:
 * - If hero has at least one ONGOING mission -> ON_MISSION (clears manualRest)
 * - Else if hero.manualRest is true -> RESTING
 * - Else -> AVAILABLE
 */
export async function recalculateHeroStatus(heroId: string): Promise<string> {
  const hero = await prisma.hero.findUnique({
    where: { id: heroId },
    include: {
      assignments: {
        include: {
          mission: {
            select: { status: true },
          },
        },
      },
    },
  });

  if (!hero) {
    throw new Error('Hero not found');
  }

  const hasOngoingMission = hero.assignments.some(
    (a) => a.mission.status === 'ONGOING'
  );

  let nextStatus: 'AVAILABLE' | 'ON_MISSION' | 'RESTING';
  let nextManualRest = hero.manualRest;

  if (hasOngoingMission) {
    nextStatus = 'ON_MISSION';
    nextManualRest = false;
  } else if (hero.manualRest) {
    nextStatus = 'RESTING';
  } else {
    nextStatus = 'AVAILABLE';
  }

  if (hero.status !== nextStatus || hero.manualRest !== nextManualRest) {
    await prisma.hero.update({
      where: { id: heroId },
      data: {
        status: nextStatus,
        manualRest: nextManualRest,
      },
    });
  }

  return nextStatus;
}

/**
 * Fetches configurable fatigue threshold from SystemSetting (default: 2).
 */
export async function getFatigueThreshold(): Promise<number> {
  const setting = await prisma.systemSetting.findUnique({
    where: { key: 'max_active_missions_warning' },
  });
  const parsed = setting ? parseInt(setting.value, 10) : 2;
  return Number.isNaN(parsed) || parsed < 1 ? 2 : parsed;
}

/**
 * Validates whether a hero can be assigned to a mission.
 * Returns hard conflicts (which block assignment) and soft warnings (which advise caution).
 */
export async function validateHeroAssignment(
  missionId: string,
  heroId: string
): Promise<AssignmentValidationResult> {
  const [mission, hero, fatigueThreshold] = await Promise.all([
    prisma.mission.findUnique({
      where: { id: missionId },
      include: {
        requiredAbilities: { include: { ability: true } },
        assignments: true,
      },
    }),
    prisma.hero.findUnique({
      where: { id: heroId },
      include: {
        abilities: { include: { ability: true } },
        assignments: {
          include: {
            mission: true,
          },
        },
      },
    }),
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

  const hardConflicts: string[] = [];
  const softWarnings: string[] = [];

  if (mission.status === 'COMPLETED') {
    hardConflicts.push('Cannot assign heroes to an already completed mission.');
  }

  // Duplicate assignment check
  if (mission.assignments.some((a) => a.heroId === heroId)) {
    hardConflicts.push(`${hero.name} is already assigned to this mission.`);
  }

  // Resting hero check
  if (hero.status === 'RESTING') {
    hardConflicts.push(
      `${hero.name} is currently Resting and cannot be assigned until marked Available.`
    );
  }

  // Overlapping schedule check against hero's other non-completed missions
  const activeOrPendingAssignments = hero.assignments.filter(
    (a) => a.mission.status !== 'COMPLETED' && a.missionId !== missionId
  );

  for (const existing of activeOrPendingAssignments) {
    if (
      schedulesOverlap(
        mission.scheduleStart,
        mission.scheduleEnd,
        existing.mission.scheduleStart,
        existing.mission.scheduleEnd
      )
    ) {
      hardConflicts.push(
        `Schedule conflict with "${existing.mission.title}" (${existing.mission.code}).`
      );
    }
  }

  // Ability matching
  const heroAbilityNames = new Set(hero.abilities.map((ha) => ha.ability.name));
  const requiredAbilityNames = mission.requiredAbilities.map((ra) => ra.ability.name);

  const matchingAbilities = requiredAbilityNames.filter((name) =>
    heroAbilityNames.has(name)
  );
  const missingAbilities = requiredAbilityNames.filter(
    (name) => !heroAbilityNames.has(name)
  );

  if (requiredAbilityNames.length > 0 && matchingAbilities.length === 0) {
    softWarnings.push(
      `${hero.name} does not possess any of the required abilities (${requiredAbilityNames.join(', ')}).`
    );
  } else if (missingAbilities.length > 0) {
    softWarnings.push(
      `Missing ${missingAbilities.length} required ability/abilities: ${missingAbilities.join(', ')}.`
    );
  }

  // Workload / fatigue warning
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
 * Generates Best-Fit Hero Recommendations for a given mission using an explainable scoring model.
 * Score breakdown (0 - 100):
 * - Ability match ratio: up to 60 pts (or 40 base if mission has no ability requirements)
 * - Availability bonus: +25 pts if AVAILABLE, +10 pts if ON_MISSION (no conflict)
 * - Workload penalty: -7 pts per active/pending mission
 * - Ineligible heroes (RESTING, already assigned, or schedule conflict) are marked eligible: false with score 0
 */
export async function getMissionRecommendations(
  missionId: string
): Promise<HeroRecommendation[]> {
  const [mission, heroes, fatigueThreshold] = await Promise.all([
    prisma.mission.findUnique({
      where: { id: missionId },
      include: {
        requiredAbilities: { include: { ability: true } },
        assignments: true,
      },
    }),
    prisma.hero.findMany({
      include: {
        abilities: { include: { ability: true } },
        assignments: {
          include: { mission: true },
        },
      },
      orderBy: { name: 'asc' },
    }),
    getFatigueThreshold(),
  ]);

  if (!mission) {
    throw new Error('Mission not found');
  }

  const requiredNames = mission.requiredAbilities.map((ra) => ra.ability.name);

  const recommendations: HeroRecommendation[] = heroes.map((hero) => {
    const heroAbilityNames = new Set(hero.abilities.map((ha) => ha.ability.name));
    const matchingAbilities = requiredNames.filter((n) => heroAbilityNames.has(n));
    const missingAbilities = requiredNames.filter((n) => !heroAbilityNames.has(n));

    const activeOrPending = hero.assignments.filter(
      (a) => a.mission.status !== 'COMPLETED'
    );
    const activeMissionCount = activeOrPending.length;

    const hardConflicts: string[] = [];
    const softWarnings: string[] = [];

    if (mission.assignments.some((a) => a.heroId === hero.id)) {
      hardConflicts.push('Already assigned to this mission.');
    }
    if (hero.status === 'RESTING') {
      hardConflicts.push('Hero is currently Resting.');
    }
    for (const existing of activeOrPending) {
      if (
        existing.missionId !== missionId &&
        schedulesOverlap(
          mission.scheduleStart,
          mission.scheduleEnd,
          existing.mission.scheduleStart,
          existing.mission.scheduleEnd
        )
      ) {
        hardConflicts.push(`Overlaps with ${existing.mission.code} (${existing.mission.title}).`);
      }
    }

    if (hero.status === 'ON_MISSION') {
      softWarnings.push('Currently On Mission.');
    }
    if (activeMissionCount >= fatigueThreshold) {
      softWarnings.push(`High workload (${activeMissionCount} active/pending missions).`);
    }
    if (missingAbilities.length > 0) {
      softWarnings.push(`Missing: ${missingAbilities.join(', ')}.`);
    }

    const eligible = hardConflicts.length === 0;
    let score = 0;

    if (eligible) {
      const abilityScore =
        requiredNames.length > 0
          ? Math.round((matchingAbilities.length / requiredNames.length) * 60)
          : 45;
      const availabilityScore = hero.status === 'AVAILABLE' ? 25 : 10;
      const proficiencyBonus = Math.min(
        15,
        hero.abilities
          .filter((ha) => requiredNames.includes(ha.ability.name))
          .reduce((sum, ha) => sum + ha.level, 0)
      );
      const workloadPenalty = activeMissionCount * 7;

      score = Math.max(
        5,
        Math.min(100, abilityScore + availabilityScore + proficiencyBonus - workloadPenalty)
      );
    }

    const reasons: string[] = [];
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
      heroId: hero.id,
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
  });

  // Sort: eligible first, then highest score, then lowest workload
  recommendations.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    if (b.score !== a.score) return b.score - a.score;
    return a.activeMissionCount - b.activeMissionCount;
  });

  return recommendations;
}
