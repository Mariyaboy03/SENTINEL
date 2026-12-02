
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';

import Mission from '../models/Mission.js';
import MissionAssignment from '../models/MissionAssignment.js';
import HeroAbility from '../models/HeroAbility.js';
import Ability from '../models/Ability.js';
import ActivityLog from '../models/ActivityLog.js';

import { requireAuth, requireRole } from '../middleware/auth.js';

import { recalculateHeroStatus } from '../services/availability.service.js';

import {
  createActivityLog,
  notifyHeroIfLinked,
} from '../services/notification.service.js';

const router = Router();

// Validation schemas

const missionCreateSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(5).max(3000),
  location: z.string().max(160).optional().default('New York Sector'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  deadline: z.string().refine(
    (value) => !Number.isNaN(Date.parse(value)),
    'Valid deadline is required'
  ),
  scheduleStart: z.string().nullable().optional(),
  scheduleEnd: z.string().nullable().optional(),
  requiredAbilityIds: z.array(z.string()).optional().default([]),
});

const missionUpdateSchema = missionCreateSchema.partial();

const statusChangeSchema = z.object({
  status: z.enum(['PENDING', 'ONGOING', 'COMPLETED']),
  progressNotes: z.string().max(2000).optional(),
  completionNotes: z.string().max(2000).optional(),
});

// Helper: Format a mission for the frontend

async function formatMission(mission, includeLogs = false) {
  const missionId = mission._id;

  const [assignments, activityLogs] = await Promise.all([
    MissionAssignment.find({ missionId })
      .populate('heroId')
      .lean(),

    includeLogs
      ? ActivityLog.find({ missionId })
          .sort({ createdAt: -1 })
          .limit(25)
          .lean()
      : Promise.resolve([]),
  ]);

  const heroIds = assignments
    .filter((assignment) => assignment.heroId)
    .map((assignment) => assignment.heroId._id);

  const heroAbilities = heroIds.length
    ? await HeroAbility.find({ heroId: { $in: heroIds } })
        .populate('abilityId')
        .lean()
    : [];

  const abilitiesByHero = new Map();

  for (const heroAbility of heroAbilities) {
    if (!heroAbility.abilityId) continue;

    const heroId = heroAbility.heroId.toString();

    if (!abilitiesByHero.has(heroId)) {
      abilitiesByHero.set(heroId, []);
    }

    abilitiesByHero.get(heroId).push(heroAbility.abilityId.name);
  }

  return {
    id: mission._id.toString(),
    code: mission.code,
    title: mission.title,
    description: mission.description,
    location: mission.location,
    priority: mission.priority,
    status: mission.status,
    deadline: mission.deadline,
    scheduleStart: mission.scheduleStart,
    scheduleEnd: mission.scheduleEnd,
    progressNotes: mission.progressNotes,
    completionNotes: mission.completionNotes,
    completedAt: mission.completedAt,

    createdById: mission.createdById?._id
      ? mission.createdById._id.toString()
      : mission.createdById?.toString(),

    createdBy: mission.createdById?._id
      ? {
          id: mission.createdById._id.toString(),
          name: mission.createdById.name,
          role: mission.createdById.role,
        }
      : null,

    createdAt: mission.createdAt,
    updatedAt: mission.updatedAt,

    requiredAbilities: (mission.requiredAbilities || [])
      .filter(Boolean)
      .map((ability) => ({
        id: ability._id.toString(),
        name: ability.name,
        category: ability.category,
      })),

    assignedHeroes: assignments
      .filter((assignment) => assignment.heroId)
      .map((assignment) => {
        const hero = assignment.heroId;

        return {
          assignmentId: assignment._id.toString(),
          heroId: hero._id.toString(),
          code: hero.code,
          name: hero.name,
          alias: hero.alias,
          avatarUrl: hero.avatarUrl,
          status: hero.status,
          roleInMission: assignment.roleInMission,
          assignedAt: assignment.assignedAt,
          abilities: abilitiesByHero.get(hero._id.toString()) || [],
        };
      }),

    activityLogs: activityLogs.map((log) => ({
      id: log._id.toString(),
      missionId: log.missionId?.toString() ?? null,
      actorName: log.actorName,
      action: log.action,
      details: log.details,
      createdAt: log.createdAt,
    })),
  };
}

// Helper: Validate ability IDs

async function validateAbilityIds(ids) {
  if (!ids.every((id) => mongoose.isValidObjectId(id))) {
    return false;
  }

  const count = await Ability.countDocuments({
    _id: { $in: ids },
  });

  return count === new Set(ids).size;
}

// GET /api/missions

router.get('/', requireAuth, async (req, res) => {
  try {
    const status = req.query.status;
    const priority = req.query.priority;
    const heroId = req.query.heroId;
    const search = req.query.search?.trim().toLowerCase();
    const deadlineFilter = req.query.deadlineFilter;

    const filter = {};

    if (
      status &&
      ['PENDING', 'ONGOING', 'COMPLETED'].includes(status)
    ) {
      filter.status = status;
    }

    if (
      priority &&
      ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(priority)
    ) {
      filter.priority = priority;
    }

    if (heroId && mongoose.isValidObjectId(heroId)) {
      filter._id = {
        $in: await MissionAssignment.distinct('missionId', {
          heroId,
        }),
      };
    }

    if (req.query.mine === 'true' && req.user.heroId) {
      filter._id = {
        $in: await MissionAssignment.distinct('missionId', {
          heroId: req.user.heroId,
        }),
      };
    }

    const now = new Date();

    if (deadlineFilter === 'overdue') {
      filter.deadline = { $lt: now };
      filter.status = { $ne: 'COMPLETED' };
    } else if (deadlineFilter === 'upcoming') {
      const next7Days = new Date(
        now.getTime() + 7 * 24 * 60 * 60 * 1000
      );

      filter.deadline = {
        $gte: now,
        $lte: next7Days,
      };

      filter.status = { $ne: 'COMPLETED' };
    }

    const missions = await Mission.find(filter)
      .populate('createdById', 'name role')
      .populate('requiredAbilities')
      .sort({ deadline: 1, createdAt: -1 })
      .lean();

    let formatted = await Promise.all(
      missions.map((mission) => formatMission(mission))
    );

    if (search) {
      formatted = formatted.filter(
        (mission) =>
          mission.title.toLowerCase().includes(search) ||
          mission.code.toLowerCase().includes(search) ||
          mission.description.toLowerCase().includes(search) ||
          mission.location.toLowerCase().includes(search) ||
          mission.assignedHeroes.some((hero) =>
            hero.name.toLowerCase().includes(search)
          )
      );
    }

    res.json({ missions: formatted });
  } catch (error) {
    console.error('List missions error:', error);
    res.status(500).json({ error: 'Failed to load missions.' });
  }
});

// GET /api/missions/history

router.get('/history', requireAuth, async (req, res) => {
  try {
    const priority = req.query.priority;
    const heroId = req.query.heroId;
    const search = req.query.search?.trim().toLowerCase();

    const filter = { status: 'COMPLETED' };

    if (
      priority &&
      ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(priority)
    ) {
      filter.priority = priority;
    }

    if (heroId && mongoose.isValidObjectId(heroId)) {
      filter._id = {
        $in: await MissionAssignment.distinct('missionId', {
          heroId,
        }),
      };
    }

    if (
      req.user.role === 'HERO' &&
      req.query.mine === 'true' &&
      req.user.heroId
    ) {
      filter._id = {
        $in: await MissionAssignment.distinct('missionId', {
          heroId: req.user.heroId,
        }),
      };
    }

    const missions = await Mission.find(filter)
      .populate('createdById', 'name role')
      .populate('requiredAbilities')
      .sort({ completedAt: -1 })
      .lean();

    let formatted = await Promise.all(
      missions.map((mission) => formatMission(mission))
    );

    if (search) {
      formatted = formatted.filter(
        (mission) =>
          mission.title.toLowerCase().includes(search) ||
          mission.code.toLowerCase().includes(search) ||
          mission.location.toLowerCase().includes(search) ||
          mission.assignedHeroes.some((hero) =>
            hero.name.toLowerCase().includes(search)
          )
      );
    }

    res.json({ missions: formatted });
  } catch (error) {
    console.error('Mission history error:', error);
    res.status(500).json({
      error: 'Failed to load mission history.',
    });
  }
});

// GET /api/missions/:id

router.get('/:id', requireAuth, async (req, res) => {
  try {
    const mission = await Mission.findById(req.params.id)
      .populate('createdById', 'name role')
      .populate('requiredAbilities')
      .lean();

    if (!mission) {
      res.status(404).json({ error: 'Mission not found.' });
      return;
    }

    res.json({
      mission: await formatMission(mission, true),
    });
  } catch (error) {
    console.error('Get mission error:', error);
    res.status(500).json({ error: 'Failed to load mission.' });
  }
});

// POST /api/missions

router.post(
  '/',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req, res) => {
    try {
      const parsed = missionCreateSchema.safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid mission data.',
          details: parsed.error.flatten(),
        });
        return;
      }

      const data = parsed.data;

      const deadline = new Date(data.deadline);
      const scheduleStart = data.scheduleStart
        ? new Date(data.scheduleStart)
        : null;
      const scheduleEnd = data.scheduleEnd
        ? new Date(data.scheduleEnd)
        : null;

      if (
        scheduleStart &&
        scheduleEnd &&
        scheduleEnd <= scheduleStart
      ) {
        res.status(400).json({
          error: 'Scheduled end time must be after scheduled start time.',
        });
        return;
      }

      const validAbilities = await validateAbilityIds(
        data.requiredAbilityIds
      );

      if (!validAbilities) {
        res.status(400).json({
          error: 'One or more required abilities are invalid.',
        });
        return;
      }

      const count = await Mission.countDocuments();
      const code = `MSN-${String(count + 1).padStart(3, '0')}`;

      const mission = await Mission.create({
        code,
        title: data.title.trim(),
        description: data.description.trim(),
        location: data.location.trim(),
        priority: data.priority,
        status: 'PENDING',
        deadline,
        scheduleStart,
        scheduleEnd,
        createdById: req.user.id,
        requiredAbilities: data.requiredAbilityIds,
      });

      await createActivityLog({
        missionId: mission._id,
        actorName: req.user.name,
        action: 'MISSION_CREATED',
        details: `Created ${mission.priority} priority mission "${mission.title}" (${mission.code})`,
      });

      const populated = await Mission.findById(mission._id)
        .populate('createdById', 'name role')
        .populate('requiredAbilities')
        .lean();

      res.status(201).json({
        mission: await formatMission(populated),
      });
    } catch (error) {
      console.error('Create mission error:', error);
      res.status(500).json({
        error: 'Failed to create mission.',
      });
    }
  }
);

// PUT /api/missions/:id

router.put(
  '/:id',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req, res) => {
    try {
      const parsed = missionUpdateSchema.safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid mission update data.',
          details: parsed.error.flatten(),
        });
        return;
      }

      const existing = await Mission.findById(req.params.id);

      if (!existing) {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      const data = parsed.data;

      const scheduleStart =
        data.scheduleStart !== undefined
          ? data.scheduleStart
            ? new Date(data.scheduleStart)
            : null
          : existing.scheduleStart;

      const scheduleEnd =
        data.scheduleEnd !== undefined
          ? data.scheduleEnd
            ? new Date(data.scheduleEnd)
            : null
          : existing.scheduleEnd;

      if (
        scheduleStart &&
        scheduleEnd &&
        scheduleEnd <= scheduleStart
      ) {
        res.status(400).json({
          error: 'Scheduled end time must be after scheduled start time.',
        });
        return;
      }

      if (data.requiredAbilityIds !== undefined) {
        const validAbilities = await validateAbilityIds(
          data.requiredAbilityIds
        );

        if (!validAbilities) {
          res.status(400).json({
            error: 'One or more required abilities are invalid.',
          });
          return;
        }

        existing.requiredAbilities = data.requiredAbilityIds;
      }

      if (data.title !== undefined) {
        existing.title = data.title.trim();
      }

      if (data.description !== undefined) {
        existing.description = data.description.trim();
      }

      if (data.location !== undefined) {
        existing.location = data.location.trim();
      }

      if (data.priority !== undefined) {
        existing.priority = data.priority;
      }

      if (data.deadline !== undefined) {
        existing.deadline = new Date(data.deadline);
      }

      existing.scheduleStart = scheduleStart;
      existing.scheduleEnd = scheduleEnd;

      await existing.save();

      await createActivityLog({
        missionId: existing._id,
        actorName: req.user.name,
        action: 'MISSION_UPDATED',
        details: `${mission.code} transitioned from ${previousStatus} to ${nextStatus}`,
      });

      const updated = await Mission.findById(existing._id)
        .populate('createdById', 'name role')
        .populate('requiredAbilities')
        .lean();

      res.json({
        mission: await formatMission(updated),
      });
    } catch (error) {
      console.error('Update mission error:', error);
      res.status(500).json({
        error: 'Failed to update mission.',
      });
    }
  }
);

// PATCH /api/missions/:id/status

router.patch('/:id/status', requireAuth, async (req, res) => {
  try {
    const parsed = statusChangeSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid status transition payload.',
      });
      return;
    }

    const mission = await Mission.findById(req.params.id);

    if (!mission) {
      res.status(404).json({ error: 'Mission not found.' });
      return;
    }

    const assignments = await MissionAssignment.find({
      missionId: mission._id,
    }).lean();

    const isCommanderOrAdmin =
      req.user.role === 'COMMANDER' ||
      req.user.role === 'ADMIN';

    const isAssignedHero =
      req.user.role === 'HERO' &&
      req.user.heroId &&
      assignments.some(
        (assignment) =>
          assignment.heroId.toString() === req.user.heroId
      );

    if (!isCommanderOrAdmin && !isAssignedHero) {
      res.status(403).json({
        error: 'You are not authorized to update this mission status.',
      });
      return;
    }

    const nextStatus = parsed.data.status;
    const previousStatus = mission.status;

    if (!isCommanderOrAdmin) {
      if (nextStatus === 'COMPLETED') {
        res.status(403).json({
          error: 'Only a Mission Commander or Admin can mark a mission as Completed.',
        });
        return;
      }

      if (mission.status === 'COMPLETED') {
        res.status(400).json({
          error: 'Cannot reopen a completed mission.',
        });
        return;
      }
    }

    if (
      mission.status === 'PENDING' &&
      nextStatus === 'COMPLETED'
    ) {
      res.status(400).json({
        error: 'A Pending mission must be moved to Ongoing before it can be marked Completed.',
      });
      return;
    }

    const completedAt =
      nextStatus === 'COMPLETED'
        ? new Date()
        : null;

    mission.status = nextStatus;
    mission.completedAt = completedAt;

    if (parsed.data.progressNotes !== undefined) {
      mission.progressNotes = parsed.data.progressNotes;
    }

    if (parsed.data.completionNotes !== undefined) {
      mission.completionNotes = parsed.data.completionNotes;
    }

    await mission.save();

    for (const assignment of assignments) {
      await recalculateHeroStatus(assignment.heroId);

      await notifyHeroIfLinked({
        heroId: assignment.heroId,
        title: `Mission ${mission.code} ${nextStatus}`,
        message: `"${mission.title}" status changed to ${nextStatus}.`,
        type: 'STATUS',
        link: `/missions/${mission._id}`,
      });
    }

    await createActivityLog({
      missionId: mission._id,
      actorName: req.user.name,
      action: 'MISSION_STATUS_CHANGED',
      details: `${mission.code} transitioned from ${mission.status === nextStatus ? 'previous status' : mission.status} to ${nextStatus}`,
    });

    const updated = await Mission.findById(mission._id)
      .populate('createdById', 'name role')
      .populate('requiredAbilities')
      .lean();

    res.json({
      mission: await formatMission(updated, true),
    });
  } catch (error) {
    console.error('Status change error:', error);
    res.status(500).json({
      error: 'Failed to update mission status.',
    });
  }
});

// DELETE /api/missions/:id

router.delete(
  '/:id',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req, res) => {
    try {
      const mission = await Mission.findById(req.params.id);

      if (!mission) {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      const assignments = await MissionAssignment.find({
        missionId: mission._id,
      }).lean();

      const heroIds = assignments.map(
        (assignment) => assignment.heroId
      );

      await MissionAssignment.deleteMany({
        missionId: mission._id,
      });

      // Preserve old activity logs without linking them to a deleted mission.
      await ActivityLog.updateMany(
        { missionId: mission._id },
        { $set: { missionId: null } }
      );

      await Mission.findByIdAndDelete(mission._id);

      for (const heroId of heroIds) {
        await recalculateHeroStatus(heroId);
      }

      await createActivityLog({
        actorName: req.user.name,
        action: 'MISSION_DELETED',
        details: `Deleted mission ${mission.code} (${mission.title})`,
      });

      res.json({ message: 'Mission deleted.' });
    } catch (error) {
      console.error('Delete mission error:', error);
      res.status(500).json({
        error: 'Failed to delete mission.',
      });
    }
  }
);

export default router;
