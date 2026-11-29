import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { getFatigueThreshold } from '../services/availability.service';

const router = Router();

router.get('/stats', requireAuth, async (_req: Request, res: Response) => {
  try {
    const [missions, heroes, recentActivity, fatigueThreshold] = await Promise.all([
      prisma.mission.findMany({
        include: {
          assignments: {
            include: {
              hero: { select: { id: true, name: true, code: true, avatarUrl: true } },
            },
          },
          requiredAbilities: { include: { ability: true } },
        },
        orderBy: { deadline: 'asc' },
      }),
      prisma.hero.findMany({
        include: {
          assignments: {
            include: { mission: { select: { status: true } } },
          },
        },
        orderBy: { code: 'asc' },
      }),
      prisma.activityLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          mission: { select: { id: true, code: true, title: true } },
        },
      }),
      getFatigueThreshold(),
    ]);

    const now = new Date();
    const next7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const missionStats = {
      total: missions.length,
      pending: missions.filter((m) => m.status === 'PENDING').length,
      ongoing: missions.filter((m) => m.status === 'ONGOING').length,
      completed: missions.filter((m) => m.status === 'COMPLETED').length,
      critical: missions.filter(
        (m) => m.priority === 'CRITICAL' && m.status !== 'COMPLETED'
      ).length,
      highPriority: missions.filter(
        (m) =>
          (m.priority === 'HIGH' || m.priority === 'CRITICAL') &&
          m.status !== 'COMPLETED'
      ).length,
      overdue: missions.filter(
        (m) => m.status !== 'COMPLETED' && new Date(m.deadline) < now
      ).length,
    };

    const heroStats = {
      total: heroes.length,
      available: heroes.filter((h) => h.status === 'AVAILABLE').length,
      onMission: heroes.filter((h) => h.status === 'ON_MISSION').length,
      resting: heroes.filter((h) => h.status === 'RESTING').length,
    };

    const heroWorkload = heroes.map((h) => {
      const active = h.assignments.filter((a) => a.mission.status !== 'COMPLETED').length;
      const ongoing = h.assignments.filter((a) => a.mission.status === 'ONGOING').length;
      const completed = h.assignments.filter((a) => a.mission.status === 'COMPLETED').length;
      return {
        id: h.id,
        code: h.code,
        name: h.name,
        alias: h.alias,
        status: h.status,
        activeMissions: active,
        ongoingMissions: ongoing,
        completedMissions: completed,
        fatigued: active >= fatigueThreshold,
      };
    });

    const priorityDistribution = [
      { priority: 'CRITICAL', count: missions.filter((m) => m.priority === 'CRITICAL').length },
      { priority: 'HIGH', count: missions.filter((m) => m.priority === 'HIGH').length },
      { priority: 'MEDIUM', count: missions.filter((m) => m.priority === 'MEDIUM').length },
      { priority: 'LOW', count: missions.filter((m) => m.priority === 'LOW').length },
    ];

    const upcomingDeadlines = missions
      .filter((m) => m.status !== 'COMPLETED' && new Date(m.deadline) <= next7Days)
      .slice(0, 8)
      .map((m) => ({
        id: m.id,
        code: m.code,
        title: m.title,
        priority: m.priority,
        status: m.status,
        deadline: m.deadline,
        assignedCount: m.assignments.length,
        overdue: new Date(m.deadline) < now,
      }));

    res.json({
      missionStats,
      heroStats,
      heroWorkload,
      priorityDistribution,
      upcomingDeadlines,
      recentActivity,
      fatigueThreshold,
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: 'Failed to load dashboard statistics.' });
  }
});

router.get('/analytics', requireAuth, async (_req: Request, res: Response) => {
  try {
    const [missions, heroes, abilities] = await Promise.all([
      prisma.mission.findMany({
        include: {
          requiredAbilities: { include: { ability: true } },
          assignments: true,
        },
      }),
      prisma.hero.findMany({
        include: {
          assignments: { include: { mission: true } },
          abilities: { include: { ability: true } },
        },
      }),
      prisma.ability.findMany({
        include: {
          _count: { select: { heroes: true, missions: true } },
        },
      }),
    ]);

    const completedMissions = missions.filter((m) => m.status === 'COMPLETED');
    const completionRate =
      missions.length > 0
        ? Math.round((completedMissions.length / missions.length) * 100)
        : 0;

    // Average duration (in hours) for completed missions that have scheduleStart & completedAt (or createdAt & completedAt)
    const durations = completedMissions
      .filter((m) => m.completedAt)
      .map((m) => {
        const start = m.scheduleStart ? new Date(m.scheduleStart) : new Date(m.createdAt);
        const end = new Date(m.completedAt!);
        return Math.max(0.5, (end.getTime() - start.getTime()) / (1000 * 60 * 60));
      });

    const avgDurationHours =
      durations.length > 0
        ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1))
        : 0;

    const statusDistribution = [
      { name: 'Pending', value: missions.filter((m) => m.status === 'PENDING').length },
      { name: 'Ongoing', value: missions.filter((m) => m.status === 'ONGOING').length },
      { name: 'Completed', value: completedMissions.length },
    ];

    const priorityDistribution = [
      { name: 'Critical', value: missions.filter((m) => m.priority === 'CRITICAL').length },
      { name: 'High', value: missions.filter((m) => m.priority === 'HIGH').length },
      { name: 'Medium', value: missions.filter((m) => m.priority === 'MEDIUM').length },
      { name: 'Low', value: missions.filter((m) => m.priority === 'LOW').length },
    ];

    const heroPerformance = heroes.map((h) => ({
      name: h.name,
      code: h.code,
      active: h.assignments.filter((a) => a.mission.status !== 'COMPLETED').length,
      completed: h.assignments.filter((a) => a.mission.status === 'COMPLETED').length,
    }));

    const abilityDemand = abilities
      .map((a) => ({
        name: a.name,
        heroes: a._count.heroes,
        missions: a._count.missions,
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
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: 'Failed to load analytics.' });
  }
});

export default router;
