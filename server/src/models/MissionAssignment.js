
import mongoose from 'mongoose';

const missionAssignmentSchema = new mongoose.Schema(
  {
    missionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mission',
      required: true,
    },

    heroId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hero',
      required: true,
    },

    roleInMission: {
      type: String,
      default: 'Operative',
    },

    assignedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// A hero can only be assigned once to the same mission.
missionAssignmentSchema.index(
  { missionId: 1, heroId: 1 },
  { unique: true }
);

const MissionAssignment = mongoose.model(
  'MissionAssignment',
  missionAssignmentSchema
);

export default MissionAssignment;
