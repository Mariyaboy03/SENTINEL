
import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    missionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mission',
      default: null,
    },

    actorName: {
      type: String,
      required: true,
    },

    action: {
      type: String,
      required: true,
    },

    details: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

export default ActivityLog;
