import mongoose from 'mongoose'

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Team name is required'],
      trim: true,
      minlength: [2, 'Team name must be at least 2 characters'],
      maxlength: [100, 'Team name cannot exceed 100 characters'],
      unique: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
      default: '',
    },
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Team manager is required'],
    },
    members: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      }],
      default: [],
      validate: {
        validator(members) {
          return new Set(members.map(String)).size === members.length
        },
        message: 'Team members must be unique',
      },
    },
  },
  { timestamps: true },
)

teamSchema.pre('validate', function includeManager() {
  if (this.manager && !this.members.some((member) => member.equals(this.manager))) {
    this.members.push(this.manager)
  }
})

export default mongoose.model('Team', teamSchema)
