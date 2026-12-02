
import mongoose from 'mongoose';

const heroAbilitySchema = new mongoose.Schema(
  {
    heroId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hero',
      required: true,
    },

    abilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ability',
      required: true,
    },

    level: {
      type: Number,
      min: 1,
      max: 5,
      default: 3,
    },
  },
  {
    timestamps: true,
  }
);

// A hero cannot have the same ability more than once.
heroAbilitySchema.index(
  { heroId: 1, abilityId: 1 },
  { unique: true }
);

const HeroAbility = mongoose.model('HeroAbility', heroAbilitySchema);

export default HeroAbility;
