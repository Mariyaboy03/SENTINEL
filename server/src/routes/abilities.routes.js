
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';

import Ability from '../models/Ability.js';
import HeroAbility from '../models/HeroAbility.js';
import Mission from '../models/Mission.js';

import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const abilitySchema = z.object({
  name: z.string().min(2).max(60),
  category: z.string().min(2).max(40).optional().default('General'),
  description: z.string().max(240).optional().default(''),
});

// GET ALL ABILITIES
router.get('/', requireAuth, async (_req, res) => {
  try {
    const abilities = await Ability.find().sort({ name: 1 }).lean();

    const abilitiesWithCounts = await Promise.all(
      abilities.map(async (ability) => {
        const [heroesCount, missionsCount] = await Promise.all([
          HeroAbility.countDocuments({ abilityId: ability._id }),
          Mission.countDocuments({ requiredAbilities: ability._id }),
        ]);

        return {
          ...ability,
          id: ability._id.toString(),
          _count: {
            heroes: heroesCount,
            missions: missionsCount,
          },
        };
      })
    );

    res.json({ abilities: abilitiesWithCounts });
  } catch (err) {
    console.error('List abilities error:', err);
    res.status(500).json({ error: 'Failed to fetch abilities.' });
  }
});

// CREATE ABILITY
router.post(
  '/',
  requireAuth,
  requireRole('COMMANDER', 'ADMIN'),
  async (req, res) => {
    try {
      const parsed = abilitySchema.safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid ability data.',
          details: parsed.error.flatten(),
        });
        return;
      }

      const existing = await Ability.findOne({
        name: parsed.data.name.trim(),
      });

      if (existing) {
        res.status(409).json({
          error: 'Ability already exists.',
        });
        return;
      }

      const ability = await Ability.create({
        name: parsed.data.name.trim(),
        category: parsed.data.category.trim(),
        description: parsed.data.description.trim(),
      });

      res.status(201).json({
        ability: {
          ...ability.toObject(),
          id: ability._id.toString(),
        },
      });
    } catch (err) {
      console.error('Create ability error:', err);
      res.status(500).json({
        error: 'Failed to create ability.',
      });
    }
  }
);

// DELETE ABILITY
router.delete(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        res.status(400).json({ error: 'Invalid ability ID.' });
        return;
      }

      const ability = await Ability.findById(id);

      if (!ability) {
        res.status(404).json({ error: 'Ability not found.' });
        return;
      }

      await HeroAbility.deleteMany({ abilityId: ability._id });

      await Mission.updateMany(
        { requiredAbilities: ability._id },
        { $pull: { requiredAbilities: ability._id } }
      );

      await ability.deleteOne();

      res.json({ message: 'Ability deleted.' });
    } catch (err) {
      console.error('Delete ability error:', err);
      res.status(500).json({
        error: 'Failed to delete ability.',
      });
    }
  }
);

export default router;
