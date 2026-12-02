
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Hero from '../models/Hero.js';

const JWT_SECRET =
  process.env.JWT_SECRET ||
  'baxter-building-fantastic-force-dev-secret-2026';

export function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: '24h',
  });
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Authentication required. Please log in.',
      });
      return;
    }

    const token = authHeader.slice(7);

    const decoded = jwt.verify(token, JWT_SECRET);

    const user = await User.findById(decoded.userId);

    if (!user || !user.active) {
      res.status(401).json({
        error: 'Account is inactive or no longer exists.',
      });
      return;
    }

    const hero = await Hero.findOne({ userId: user._id }).select('_id');

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      heroId: hero?._id.toString() ?? null,
    };

    next();
  } catch (error) {
    res.status(401).json({
      error: 'Invalid or expired session token.',
    });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401).json({
        error: 'Authentication required.',
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${roles.join(' or ')}.`,
      });
      return;
    }

    next();
  };
}
