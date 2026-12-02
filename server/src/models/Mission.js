
import mongoose from 'mongoose';

const missionSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: '',
    },

    location: {
      type: String,
      default: '',
    },

    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
    },

    status: {
      type: String,
      enum: ['PENDING', 'ONGOING', 'COMPLETED'],
      default: 'PENDING',
    },

    deadline: {
      type: Date,
      required: true,
    },

    scheduleStart: {
      type: Date,
      default: null,
    },

    scheduleEnd: {
      type: Date,
      default: null,
    },

    progressNotes: {
      type: String,
      default: '',
    },

    completionNotes: {
      type: String,
      default: '',
    },

    completedAt: {
      type: Date,
      default: null,
    },

    createdById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    requiredAbilities: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Ability',
      },
    ],
  },
  {
    timestamps: true,
  }
);

const Mission = mongoose.model('Mission', missionSchema);

export default Mission;
