
import mongoose from 'mongoose';

const abilitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
    },

    description: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

const Ability = mongoose.model('Ability', abilitySchema);

export default Ability;
