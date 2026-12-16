import mongoose from 'mongoose'

const activitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Activity user is required'],
    },
    action: {
      type: String,
      required: [true, 'Activity action is required'],
      trim: true,
      maxlength: [100, 'Activity action cannot exceed 100 characters'],
    },
    entityType: {
      type: String,
      enum: {
        values: ['task', 'team', 'user'],
        message: 'Entity type must be task, team, or user',
      },
      required: [true, 'Activity entity type is required'],
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Activity entity ID is required'],
    },
    details: {
      type: String,
      trim: true,
      maxlength: [1000, 'Activity details cannot exceed 1000 characters'],
      default: '',
    },
  },
  { timestamps: true },
)

activitySchema.index({ createdAt: -1 })
activitySchema.index({ user: 1, createdAt: -1 })

export default mongoose.model('Activity', activitySchema)
