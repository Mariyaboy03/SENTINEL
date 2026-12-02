
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';

import Mission from '../models/Mission.js';
import Hero from '../models/Hero.js';
import MissionAssignment from '../models/MissionAssignment.js';

import { requireAuth, requireRole } from '../middleware/auth.js';

import {
  getMissionRecommendations,
  recalculateHeroStatus,
  validateHeroAssignment,
} from '../services/availability.service.js';

import {
  createActivityLog,
  notifyHeroIfLinked,
} from '../services/notification.service.js';

const router = Router();

// Validation schemas

const assignSchema = z.object({
  missionId: z.string().min(1),
  heroIds: z.array(z.string().min(1)).min(1),
  roleInMission: z.string().max(80).optional().default('Operative'),
});

const validateSchema = z.object({
  missionId: z.string().min(1),
  heroIds: z.array(z.string().min(1)),
});

// GET /api/assignments/recommendations/:missionId

router.get(
  '/recommendations/:missionId',
  requireAuth,
  async (req, res) => {
    try {
      const missionId = req.params.missionId;

      if (!mongoose.isValidObjectId(missionId)) {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      const recommendations =
        await getMissionRecommendations(missionId);

      res.json({ recommendations });
    } catch (error) {
      if (error.message === 'Mission not found') {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      console.error('Recommendations error:', error);

      res.status(500).json({
        error: 'Failed to generate hero recommendations.',
      });
    }
  }
);

// POST /api/assignments/validate

router.post(
  '/validate',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req, res) => {
    try {
      const parsed = validateSchema.safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid validation payload.',
        });
        return;
      }

      const { missionId, heroIds } = parsed.data;

      if (!mongoose.isValidObjectId(missionId)) {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      const results = {};

      for (const heroId of heroIds) {
        if (!mongoose.isValidObjectId(heroId)) {
          results[heroId] = {
            valid: false,
            hardConflicts: ['Invalid hero ID.'],
            softWarnings: [],
            matchingAbilities: [],
            missingAbilities: [],
          };
          continue;
        }

        results[heroId] = await validateHeroAssignment(
          missionId,
          heroId
        );
      }

      res.json({ results });
    } catch (error) {
      console.error('Validate assignment error:', error);

      res.status(500).json({
        error: 'Failed to validate assignments.',
      });
    }
  }
);

// POST /api/assignments

router.post(
  '/',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req, res) => {
    try {
      const parsed = assignSchema.safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid assignment payload.',
          details: parsed.error.flatten(),
        });
        return;
      }

      const { missionId, heroIds, roleInMission } = parsed.data;

      if (!mongoose.isValidObjectId(missionId)) {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      if (!heroIds.every(mongoose.isValidObjectId)) {
        res.status(400).json({
          error: 'One or more hero IDs are invalid.',
        });
        return;
      }

      const mission = await Mission.findById(missionId);

      if (!mission) {
        res.status(404).json({ error: 'Mission not found.' });
        return;
      }

      // Prevent duplicate hero IDs in the same request.

      if (new Set(heroIds).size !== heroIds.length) {
        res.status(400).json({
          error: 'Duplicate hero IDs are not allowed.',
        });
        return;
      }

      // Validate every hero before creating assignments.

      const validations = await Promise.all(
        heroIds.map(async (heroId) => ({
          heroId,
          result: await validateHeroAssignment(
            missionId,
            heroId
          ),
        }))
      );

      const failed = validations.filter(
        (validation) => !validation.result.valid
      );

      if (failed.length > 0) {
        const errorMessages = failed.flatMap(
          (validation) => validation.result.hardConflicts
        );

        res.status(409).json({
          error:
            errorMessages[0] || 'Assignment validation failed.',
          conflicts: errorMessages,
        });

        return;
      }

      // Create all assignments.

      await MissionAssignment.insertMany(
        heroIds.map((heroId) => ({
          missionId,
          heroId,
          roleInMission,
        })),
        { ordered: true }
      );

      const assignedNames = [];

      for (const heroId of heroIds) {
        await recalculateHeroStatus(heroId);

        const hero = await Hero.findById(heroId).select('name');

        if (hero) {
          assignedNames.push(hero.name);
        }

        await notifyHeroIfLinked({
          heroId,
          title: `New Assignment: ${mission.code}`,
          message: `You have been assigned to "${mission.title}" (${mission.priority} priority).`,
          type: 'ASSIGNMENT',
          link: `/missions/${mission._id}`,
        });
      }

      await createActivityLog({
        missionId: mission._id,
        actorName: req.user.name,
        action: 'HERO_ASSIGNED',
        details: `Assigned ${assignedNames.join(', ')} to ${mission.code} (${mission.title})`,
      });

      res.status(201).json({
        message: 'Heroes assigned successfully.',
        warnings: validations.flatMap(
          (validation) => validation.result.softWarnings
        ),
      });
    } catch (error) {
      console.error('Assign hero error:', error);

      res.status(500).json({
        error: 'Failed to assign hero(es).',
      });
    }
  }
);

// DELETE /api/assignments/:missionId/:heroId

router.delete(
  '/:missionId/:heroId',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req, res) => {
    try {
      const { missionId, heroId } = req.params;

      if (
        !mongoose.isValidObjectId(missionId) ||
        !mongoose.isValidObjectId(heroId)
      ) {
        res.status(404).json({
          error: 'Assignment not found.',
        });
        return;
      }

      const assignment = await MissionAssignment.findOne({
        missionId,
        heroId,
      });

      if (!assignment) {
        res.status(404).json({
          error: 'Assignment not found.',
        });
        return;
      }

      const [mission, hero] = await Promise.all([
        Mission.findById(missionId).select('code title'),
        Hero.findById(heroId).select('name'),
      ]);

      if (!mission || !hero) {
        res.status(404).json({
          error: 'Assignment not found.',
        });
        return;
      }

      await MissionAssignment.deleteOne({
        _id: assignment._id,
      });

      await recalculateHeroStatus(heroId);

      await notifyHeroIfLinked({
        heroId,
        title: `Unassigned from ${mission.code}`,
        message: `You were removed from "${mission.title}".`,
        type: 'INFO',
        link: `/missions/${missionId}`,
      });

      await createActivityLog({
        missionId,
        actorName: req.user.name,
        action: 'HERO_UNASSIGNED',
        details: `Removed ${hero.name} from ${mission.code}`,
      });

      res.json({
        message: 'Hero removed from mission.',
      });
    } catch (error) {
      console.error('Remove assignment error:', error);

      res.status(500).json({
        error: 'Failed to remove assignment.',
      });
    }
  }
);

export default router;
