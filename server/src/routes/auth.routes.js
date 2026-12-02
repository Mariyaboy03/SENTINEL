
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

import User from '../models/User.js';
import Hero from '../models/Hero.js';
import HeroAbility from '../models/HeroAbility.js';

import {
  requireAuth,
  signToken,
} from '../middleware/auth.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

// LOGIN
router.post('/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Valid email and password are required.',
      });
      return;
    }

    const { email, password } = parsed.data;

    const user = await User.findOne({
      email: email.toLowerCase(),
    });

    if (!user || !user.active) {
      res.status(401).json({
        error: 'Invalid credentials or inactive account.',
      });
      return;
    }

    const validPassword = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!validPassword) {
      res.status(401).json({
        error: 'Invalid credentials.',
      });
      return;
    }

    const hero = await Hero.findOne({
      userId: user._id,
    }).select('code name status avatarUrl');

    const token = signToken({
      userId: user._id.toString(),
      role: user.role,
    });

    res.json({
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        heroId: hero?._id.toString() ?? null,
        hero: hero ? hero.toObject({ virtuals: true }) : null,
      },
    });
  } catch (err) {
    console.error('Login error:', err);

    res.status(500).json({
      error: 'Authentication failed.',
    });
  }
});

// REGISTER
router.post('/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid registration details.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const { name, email, password } = parsed.data;

    const existing = await User.findOne({
      email: email.toLowerCase(),
    });

    if (existing) {
      res.status(409).json({
        error: 'An account with this email already exists.',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'HERO',
    });

    const token = signToken({
      userId: user._id.toString(),
      role: user.role,
    });

    res.status(201).json({
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        heroId: null,
        hero: null,
      },
    });
  } catch (err) {
    console.error('Register error:', err);

    res.status(500).json({
      error: 'Registration failed.',
    });
  }
});

// GET LOGGED-IN USER PROFILE
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      res.status(404).json({
        error: 'User not found.',
      });
      return;
    }

    const hero = await Hero.findOne({
      userId: user._id,
    });

    let heroData = null;

    if (hero) {
      heroData = hero.toObject({ virtuals: true });

      const heroAbilities = await HeroAbility.find({
        heroId: hero._id,
      }).populate('abilityId');

      heroData.abilities = heroAbilities.map((item) => {
        const abilityData = item.toObject({ virtuals: true });

        return {
          ...abilityData,
          ability: abilityData.abilityId,
          abilityId: abilityData.abilityId?._id?.toString(),
        };
      });
    }

    res.json({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        heroId: hero?._id.toString() ?? null,
        hero: heroData,
      },
    });
  } catch (err) {
    console.error('Auth me error:', err);

    res.status(500).json({
      error: 'Failed to load profile.',
    });
  }
});

// LOGOUT
router.post('/logout', requireAuth, (_req, res) => {
  res.json({
    message: 'Logged out successfully.',
  });
});

export default router;
