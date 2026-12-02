
import { Router } from 'express';

import Mission from '../models/Mission.js';
import Hero from '../models/Hero.js';
import Ability from '../models/Ability.js';
import MissionAssignment from '../models/MissionAssignment.js';
import HeroAbility from '../models/HeroAbility.js';
import ActivityLog from '../models/ActivityLog.js';

import { requireAuth } from '../middleware/auth.js';

import {
  getFatigueThreshold,
} from '../services/availability.service.js';

const router = Router();

// GET /api/dashboard/stats

router.get('/stats', requireAuth, async (_req, res) => {
  try {
    const [
      missions,
      heroes,
      recentActivity,
      fatigueThreshold,
    ] = await Promise.all([
      Mission.find()
        .sort({ deadline: 1 })
        .lean(),

      Hero.find()
        .sort({ code: 1 })
        .lean(),

      ActivityLog.find()
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),

      getFatigueThreshold(),
    ]);

    // Retrieve mission assignments and their related missions.

    const missionAssignments = await MissionAssignment.find()
      .populate('missionId', 'status')
      .populate('heroId', 'name code avatarUrl')
      .lean();

    // Retrieve mission required abilities.

    const missionMap = new Map(
      missions.map((mission) => [
        mission._id.toString(),
        mission,
      ])
    );

    const assignmentsByMission = new Map();

    const assignmentsByHero = new Map();

    for (const assignment of missionAssignments) {
      if (!assignment.missionId || !assignment.heroId) {
        continue;
      }

      const missionId = assignment.missionId._id.toString();
      const heroId = assignment.heroId._id.toString();

      if (!assignmentsByMission.has(missionId)) {
        assignmentsByMission.set(missionId, []);
      }

      assignmentsByMission.get(missionId).push(assignment);

      if (!assignmentsByHero.has(heroId)) {
        assignmentsByHero.set(heroId, []);
      }

      assignmentsByHero.get(heroId).push(assignment);
    }

    const now = new Date();

    const next7Days = new Date(
      now.getTime() + 7 * 24 * 60 * 60 * 1000
    );

    const missionStats = {
      total: missions.length,

      pending: missions.filter(
        (mission) => mission.status === 'PENDING'
      ).length,

      ongoing: missions.filter(
        (mission) => mission.status === 'ONGOING'
      ).length,

      completed: missions.filter(
        (mission) => mission.status === 'COMPLETED'
      ).length,

      critical: missions.filter(
        (mission) =>
          mission.priority === 'CRITICAL' &&
          mission.status !== 'COMPLETED'
      ).length,

      highPriority: missions.filter(
        (mission) =>
          ['HIGH', 'CRITICAL'].includes(mission.priority) &&
          mission.status !== 'COMPLETED'
      ).length,

      overdue: missions.filter(
        (mission) =>
          mission.status !== 'COMPLETED' &&
          new Date(mission.deadline) < now
      ).length,
    };

    const heroStats = {
      total: heroes.length,

      available: heroes.filter(
        (hero) => hero.status === 'AVAILABLE'
      ).length,

      onMission: heroes.filter(
        (hero) => hero.status === 'ON_MISSION'
      ).length,

      resting: heroes.filter(
        (hero) => hero.status === 'RESTING'
      ).length,
    };

    const heroWorkload = heroes.map((hero) => {
      const assignments =
        assignmentsByHero.get(hero._id.toString()) || [];

      const active = assignments.filter(
        (assignment) =>
          assignment.missionId.status !== 'COMPLETED'
      ).length;

      const ongoing = assignments.filter(
        (assignment) =>
          assignment.missionId.status === 'ONGOING'
      ).length;

      const completed = assignments.filter(
        (assignment) =>
          assignment.missionId.status === 'COMPLETED'
      ).length;

      return {
        id: hero._id.toString(),
        code: hero.code,
        name: hero.name,
        alias: hero.alias,
        status: hero.status,
        activeMissions: active,
        ongoingMissions: ongoing,
        completedMissions: completed,
        fatigued: active >= fatigueThreshold,
      };
    });

    const priorityDistribution = [
      {
        priority: 'CRITICAL',
        count: missions.filter(
          (mission) => mission.priority === 'CRITICAL'
        ).length,
      },
      {
        priority: 'HIGH',
        count: missions.filter(
          (mission) => mission.priority === 'HIGH'
        ).length,
      },
      {
        priority: 'MEDIUM',
        count: missions.filter(
          (mission) => mission.priority === 'MEDIUM'
        ).length,
      },
      {
        priority: 'LOW',
        count: missions.filter(
          (mission) => mission.priority === 'LOW'
        ).length,
      },
    ];

    const upcomingDeadlines = missions
      .filter(
        (mission) =>
          mission.status !== 'COMPLETED' &&
          new Date(mission.deadline) <= next7Days
      )
      .slice(0, 8)
      .map((mission) => {
        const assignments =
          assignmentsByMission.get(
            mission._id.toString()
          ) || [];

        return {
          id: mission._id.toString(),
          code: mission.code,
          title: mission.title,
          priority: mission.priority,
          status: mission.status,
          deadline: mission.deadline,
          assignedCount: assignments.length,
          overdue: new Date(mission.deadline) < now,
        };
      });

    // Retrieve recent activity with mission details.

    const activityMissionIds = [
      ...new Set(
        recentActivity
          .filter((log) => log.missionId)
          .map((log) => log.missionId.toString())
      ),
    ];

    const activityMissions = activityMissionIds.length
      ? await Mission.find({
          _id: { $in: activityMissionIds },
        })
          .select('code title')
          .lean()
      : [];

    const activityMissionMap = new Map(
      activityMissions.map((mission) => [
        mission._id.toString(),
        mission,
      ])
    );

    const formattedActivity = recentActivity.map((log) => {
      const mission = log.missionId
        ? activityMissionMap.get(log.missionId.toString())
        : null;

      return {
        id: log._id.toString(),
        missionId: log.missionId?.toString() ?? null,
        actorName: log.actorName,
        action: log.action,
        details: log.details,
        createdAt: log.createdAt,
        mission: mission
          ? {
              id: mission._id.toString(),
              code: mission.code,
              title: mission.title,
            }
          : null,
      };
    });

    res.json({
      missionStats,
      heroStats,
      heroWorkload,
      priorityDistribution,
      upcomingDeadlines,
      recentActivity: formattedActivity,
      fatigueThreshold,
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);

    res.status(500).json({
      error: 'Failed to load dashboard statistics.',
    });
  }
});

// GET /api/dashboard/analytics

router.get('/analytics', requireAuth, async (_req, res) => {
  try {
    const [missions, heroes, abilities, assignments, heroAbilities] =
      await Promise.all([
        Mission.find().lean(),
        Hero.find().lean(),
        Ability.find().lean(),
        MissionAssignment.find().populate('missionId', 'status').lean(),
        HeroAbility.find().populate('abilityId', 'name').lean(),
      ]);

    const completedMissions = missions.filter(
      (mission) => mission.status === 'COMPLETED'
    );

    const completionRate =
      missions.length > 0
        ? Math.round(
            (completedMissions.length / missions.length) * 100
          )
        : 0;

    // Calculate average mission duration in hours.

    const durations = completedMissions
      .filter((mission) => mission.completedAt)
      .map((mission) => {
        const start = mission.scheduleStart
          ? new Date(mission.scheduleStart)
          : new Date(mission.createdAt);

        const end = new Date(mission.completedAt);

        return Math.max(
          0.5,
          (end.getTime() - start.getTime()) /
            (1000 * 60 * 60)
        );
      });

    const avgDurationHours =
      durations.length > 0
        ? Number(
            (
              durations.reduce((a, b) => a + b, 0) /
              durations.length
            ).toFixed(1)
          )
        : 0;

    const statusDistribution = [
      {
        name: 'Pending',
        value: missions.filter(
          (mission) => mission.status === 'PENDING'
        ).length,
      },
      {
        name: 'Ongoing',
        value: missions.filter(
          (mission) => mission.status === 'ONGOING'
        ).length,
      },
      {
        name: 'Completed',
        value: completedMissions.length,
      },
    ];

    const priorityDistribution = [
      {
        name: 'Critical',
        value: missions.filter(
          (mission) => mission.priority === 'CRITICAL'
        ).length,
      },
      {
        name: 'High',
        value: missions.filter(
          (mission) => mission.priority === 'HIGH'
        ).length,
      },
      {
        name: 'Medium',
        value: missions.filter(
          (mission) => mission.priority === 'MEDIUM'
        ).length,
      },
      {
        name: 'Low',
        value: missions.filter(
          (mission) => mission.priority === 'LOW'
        ).length,
      },
    ];

    const assignmentsByHero = new Map();

    for (const assignment of assignments) {
      if (!assignment.missionId) continue;

      const heroId = assignment.heroId.toString();

      if (!assignmentsByHero.has(heroId)) {
        assignmentsByHero.set(heroId, []);
      }

      assignmentsByHero.get(heroId).push(
        assignment.missionId.status
      );
    }

    const heroPerformance = heroes.map((hero) => {
      const statuses =
        assignmentsByHero.get(hero._id.toString()) || [];

      return {
        name: hero.name,
        code: hero.code,
        active: statuses.filter(
          (status) => status !== 'COMPLETED'
        ).length,
        completed: statuses.filter(
          (status) => status === 'COMPLETED'
        ).length,
      };
    });

    const heroesByAbility = new Map();

    for (const heroAbility of heroAbilities) {
      if (!heroAbility.abilityId) continue;

      const abilityId = heroAbility.abilityId._id.toString();

      if (!heroesByAbility.has(abilityId)) {
        heroesByAbility.set(abilityId, new Set());
      }

      heroesByAbility.get(abilityId).add(
        heroAbility.heroId.toString()
      );
    }

    const missionsByAbility = new Map();

    for (const mission of missions) {
      for (const abilityId of mission.requiredAbilities || []) {
        const id = abilityId.toString();

        missionsByAbility.set(
          id,
          (missionsByAbility.get(id) || 0) + 1
        );
      }
    }

    const abilityDemand = abilities
      .map((ability) => ({
        name: ability.name,
        heroes:
          heroesByAbility.get(ability._id.toString())?.size || 0,
        missions:
          missionsByAbility.get(ability._id.toString()) || 0,
      }))
      .sort((a, b) => b.missions - a.missions);

    res.json({
      summary: {
        totalMissions: missions.length,
        completedMissions: completedMissions.length,
        completionRate,
        avgDurationHours,
        totalHeroes: heroes.length,
      },
      statusDistribution,
      priorityDistribution,
      heroPerformance,
      abilityDemand,
    });
  } catch (error) {
    console.error('Analytics error:', error);

    res.status(500).json({
      error: 'Failed to load analytics.',
    });
  }
});

export default router;
