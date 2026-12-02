
import mongoose from 'mongoose';

const heroSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    alias: {
      type: String,
      default: '',
    },

    description: {
      type: String,
      default: '',
    },

    avatarUrl: {
      type: String,
      default: '',
    },

    expertise: {
      type: String,
      default: '',
    },

    status: {
      type: String,
      enum: ['AVAILABLE', 'ON_MISSION', 'RESTING'],
      default: 'AVAILABLE',
    },

    manualRest: {
      type: Boolean,
      default: false,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

heroSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: 'objectId' } } }
);

const Hero = mongoose.model('Hero', heroSchema);

export default Hero;
