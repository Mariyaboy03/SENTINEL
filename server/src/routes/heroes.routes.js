
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';

import Hero from '../models/Hero.js';
import HeroAbility from '../models/HeroAbility.js';
import Mission from '../models/Mission.js';
import MissionAssignment from '../models/MissionAssignment.js';
import Ability from '../models/Ability.js';

import { requireAuth, requireRole } from '../middleware/auth.js';
import { recalculateHeroStatus } from '../services/availability.service.js';
import { createActivityLog } from '../services/notification.service.js';

const router = Router();

const heroCreateSchema = z.object({
  name: z.string().min(2).max(100),
  alias: z.string().max(100).optional().default(''),
  description: z.string().max(1000).optional().default(''),
  avatarUrl: z.string().max(500).optional().default(''),
  expertise: z.string().max(300).optional().default(''),
  status: z.enum(['AVAILABLE', 'ON_MISSION', 'RESTING']).optional().default('AVAILABLE'),
  abilityIds: z.array(z.string()).optional().default([]),
  userId: z.string().nullable().optional(),
});

const heroUpdateSchema = heroCreateSchema.partial();

const statusUpdateSchema = z.object({
  status: z.enum(['AVAILABLE', 'ON_MISSION', 'RESTING']),
});

// Formats hero data for the frontend.
function formatHero(hero, abilities, assignments) {
  const activeAssignments = assignments.filter(
    (a) => a.missionId && a.missionId.status !== 'COMPLETED'
  );

  const ongoingCount = activeAssignments.filter(
    (a) => a.missionId.status === 'ONGOING'
  ).length;

  const pendingCount = activeAssignments.filter(
    (a) => a.missionId.status === 'PENDING'
  ).length;

  const completedAssignments = assignments.filter(
    (a) => a.missionId && a.missionId.status === 'COMPLETED'
  );

  return {
    id: hero._id.toString(),
    code: hero.code,
    name: hero.name,
    alias: hero.alias,
    description: hero.description,
    avatarUrl: hero.avatarUrl,
    expertise: hero.expertise,
    status: hero.status,
    manualRest: hero.manualRest,
    userId: hero.userId?.toString() ?? null,
    createdAt: hero.createdAt,
    updatedAt: hero.updatedAt,

    abilities: abilities.map((ha) => ({
      id: ha.abilityId._id.toString(),
      name: ha.abilityId.name,
      category: ha.abilityId.category,
      level: ha.level,
    })),

    workload: {
      activeCount: activeAssignments.length,
      ongoingCount,
      pendingCount,
      completedCount: completedAssignments.length,
    },

    currentMissions: activeAssignments.map((a) => ({
      id: a.missionId._id.toString(),
      code: a.missionId.code,
      title: a.missionId.title,
      priority: a.missionId.priority,
      status: a.missionId.status,
      deadline: a.missionId.deadline,
      scheduleStart: a.missionId.scheduleStart,
      scheduleEnd: a.missionId.scheduleEnd,
      roleInMission: a.roleInMission,
    })),

    missionHistory: completedAssignments.map((a) => ({
      id: a.missionId._id.toString(),
      code: a.missionId.code,
      title: a.missionId.title,
      priority: a.missionId.priority,
      status: a.missionId.status,
      completedAt: a.missionId.completedAt,
      deadline: a.missionId.deadline,
      roleInMission: a.roleInMission,
    })),
  };
}

// Fetches abilities and mission assignments for one hero.
async function getHeroDetails(heroId) {
  const [abilities, assignments] = await Promise.all([
    HeroAbility.find({ heroId }).populate('abilityId').lean(),

    MissionAssignment.find({ heroId })
      .populate('missionId')
      .sort({ assignedAt: -1 })
      .lean(),
  ]);

  return { abilities, assignments };
}

// GET ALL HEROES
router.get('/', requireAuth, async (req, res) => {
  try {
    const search = req.query.search?.trim().toLowerCase();
    const status = req.query.status;
    const abilityId = req.query.abilityId;

    const filter = {};

    if (status && ['AVAILABLE', 'ON_MISSION', 'RESTING'].includes(status)) {
      filter.status = status;
    }

    if (abilityId && mongoose.isValidObjectId(abilityId)) {
      const matchingHeroAbilities = await HeroAbility.find({
        abilityId,
      }).select('heroId');

      filter._id = {
        $in: matchingHeroAbilities.map((item) => item.heroId),
      };
    } else if (abilityId) {
      res.json({ heroes: [] });
      return;
    }

    const heroes = await Hero.find(filter).sort({ code: 1 }).lean();

    const formatted = await Promise.all(
      heroes.map(async (hero) => {
        const { abilities, assignments } = await getHeroDetails(hero._id);
        return formatHero(hero, abilities, assignments);
      })
    );

    const filtered = search
      ? formatted.filter(
          (h) =>
            h.name.toLowerCase().includes(search) ||
            h.alias.toLowerCase().includes(search) ||
            h.code.toLowerCase().includes(search) ||
            h.expertise.toLowerCase().includes(search) ||
            h.abilities.some((a) => a.name.toLowerCase().includes(search))
        )
      : formatted;

    res.json({ heroes: filtered });
  } catch (err) {
    console.error('List heroes error:', err);
    res.status(500).json({ error: 'Failed to load heroes.' });
  }
});

// GET ONE HERO
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid hero ID.' });
      return;
    }

    const hero = await Hero.findById(id).lean();

    if (!hero) {
      res.status(404).json({ error: 'Hero not found.' });
      return;
    }

    const { abilities, assignments } = await getHeroDetails(hero._id);

    res.json({
      hero: formatHero(hero, abilities, assignments),
    });
  } catch (err) {
    console.error('Get hero error:', err);
    res.status(500).json({ error: 'Failed to load hero.' });
  }
});

// CREATE HERO
router.post(
  '/',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req, res) => {
    try {
      const parsed = heroCreateSchema.safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid hero data.',
          details: parsed.error.flatten(),
        });
        return;
      }

      const data = parsed.data;

      if (data.userId && !mongoose.isValidObjectId(data.userId)) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      const count = await Hero.countDocuments();
      const code = `FF-${String(count + 1).padStart(3, '0')}`;

      const hero = await Hero.create({
        code,
        name: data.name.trim(),
        alias: data.alias.trim(),
        description: data.description.trim(),
        avatarUrl: data.avatarUrl.trim(),
        expertise: data.expertise.trim(),
        status: data.status === 'RESTING' ? 'RESTING' : 'AVAILABLE',
        manualRest: data.status === 'RESTING',
        userId: data.userId ?? null,
      });

      if (data.abilityIds.length > 0) {
        const validAbilities = await Ability.find({
          _id: { $in: data.abilityIds },
        }).select('_id');

        await HeroAbility.insertMany(
          validAbilities.map((ability) => ({
            heroId: hero._id,
            abilityId: ability._id,
            level: 4,
          }))
        );
      }

      const { abilities, assignments } = await getHeroDetails(hero._id);

      await createActivityLog({
        actorName: req.user.name,
        action: 'HERO_CREATED',
        details: `Registered hero ${hero.name} (${hero.code})`,
      });

      res.status(201).json({
        hero: formatHero(hero.toObject(), abilities, assignments),
      });
    } catch (err) {
      console.error('Create hero error:', err);
      res.status(500).json({ error: 'Failed to create hero.' });
    }
  }
);

// UPDATE HERO
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid hero ID.' });
      return;
    }

    const isCommanderOrAdmin =
      req.user.role === 'COMMANDER' || req.user.role === 'ADMIN';

    const isOwnHero = req.user.heroId === id;

    if (!isCommanderOrAdmin && !isOwnHero) {
      res.status(403).json({
        error: 'You do not have permission to edit this hero.',
      });
      return;
    }

    const parsed = heroUpdateSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid hero update data.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const data = parsed.data;
    const hero = await Hero.findById(id);

    if (!hero) {
      res.status(404).json({ error: 'Hero not found.' });
      return;
    }

    if (data.abilityIds !== undefined && isCommanderOrAdmin) {
      const validAbilities = await Ability.find({
        _id: { $in: data.abilityIds },
      }).select('_id');

      await HeroAbility.deleteMany({ heroId: hero._id });

      if (validAbilities.length > 0) {
        await HeroAbility.insertMany(
          validAbilities.map((ability) => ({
            heroId: hero._id,
            abilityId: ability._id,
            level: 4,
          }))
        );
      }
    }

    if (data.name !== undefined && isCommanderOrAdmin) {
      hero.name = data.name.trim();
    }

    if (data.alias !== undefined) hero.alias = data.alias.trim();
    if (data.description !== undefined) hero.description = data.description.trim();
    if (data.avatarUrl !== undefined) hero.avatarUrl = data.avatarUrl.trim();
    if (data.expertise !== undefined) hero.expertise = data.expertise.trim();

    if (data.userId !== undefined && req.user.role === 'ADMIN') {
      if (data.userId !== null && !mongoose.isValidObjectId(data.userId)) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      hero.userId = data.userId;
    }

    await hero.save();

    const { abilities, assignments } = await getHeroDetails(hero._id);

    res.json({
      hero: formatHero(hero.toObject(), abilities, assignments),
    });
  } catch (err) {
    console.error('Update hero error:', err);
    res.status(500).json({ error: 'Failed to update hero.' });
  }
});

// UPDATE HERO STATUS
router.patch('/:id/status', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid hero ID.' });
      return;
    }

    const isCommanderOrAdmin =
      req.user.role === 'COMMANDER' || req.user.role === 'ADMIN';

    const isOwnHero = req.user.heroId === id;

    if (!isCommanderOrAdmin && !isOwnHero) {
      res.status(403).json({
        error: 'Not authorized to update this hero availability.',
      });
      return;
    }

    const parsed = statusUpdateSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid status. Must be AVAILABLE, ON_MISSION, or RESTING.',
      });
      return;
    }

    const hero = await Hero.findById(id);

    if (!hero) {
      res.status(404).json({ error: 'Hero not found.' });
      return;
    }

    const assignments = await MissionAssignment.find({
      heroId: hero._id,
    }).populate('missionId', 'status title');

    const ongoingMissions = assignments.filter(
      (a) => a.missionId?.status === 'ONGOING'
    );

    const requested = parsed.data.status;

    if (requested === 'RESTING' && ongoingMissions.length > 0) {
      res.status(400).json({
        error: `Cannot mark ${hero.name} as Resting while assigned to ${ongoingMissions.length} ongoing mission(s). Complete or unassign active missions first.`,
      });
      return;
    }

    if (requested === 'ON_MISSION' && ongoingMissions.length === 0) {
      res.status(400).json({
        error: `${hero.name} has no ongoing missions. Assign them to an active mission to mark On Mission.`,
      });
      return;
    }

    if (requested === 'AVAILABLE' && ongoingMissions.length > 0) {
      res.status(400).json({
        error: `${hero.name} is currently assigned to ongoing mission(s) and must remain On Mission until they complete.`,
      });
      return;
    }

    hero.status = requested;
    hero.manualRest = requested === 'RESTING';

    await hero.save();

    await recalculateHeroStatus(id);

    const updated = await Hero.findById(id).lean();
    const { abilities, assignments: updatedAssignments } =
      await getHeroDetails(id);

    await createActivityLog({
      actorName: req.user.name,
      action: 'HERO_STATUS_UPDATED',
      details: `${hero.name} availability set to ${updated.status}`,
    });

    res.json({
      hero: formatHero(updated, abilities, updatedAssignments),
    });
  } catch (err) {
    console.error('Update hero status error:', err);
    res.status(500).json({ error: 'Failed to update hero status.' });
  }
});

// DELETE HERO
router.delete(
  '/:id',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        res.status(400).json({ error: 'Invalid hero ID.' });
        return;
      }

      const hero = await Hero.findById(id);

      if (!hero) {
        res.status(404).json({ error: 'Hero not found.' });
        return;
      }

      await Promise.all([
        HeroAbility.deleteMany({ heroId: hero._id }),
        MissionAssignment.deleteMany({ heroId: hero._id }),
      ]);

      await hero.deleteOne();

      await createActivityLog({
        actorName: req.user.name,
        action: 'HERO_DELETED',
        details: `Removed hero ${hero.name} (${hero.code})`,
      });

      res.json({ message: 'Hero removed.' });
    } catch (err) {
      console.error('Delete hero error:', err);
      res.status(500).json({ error: 'Failed to delete hero.' });
    }
  }
);

export default router;
