import { Schema, model, models, Model, Document } from 'mongoose';

export interface ISchedulerStateDocument extends Document {
  schedulerKey: string;
  isRunning: boolean;
  intervalMs: number;
  lastRunAt?: Date;
  nextRunAt?: Date;
  currentTask?: string | null;
  totalCyclesExecuted: number;
  totalAutonomousApplicationsSubmitted: number;
  lastError?: string | null;
  leaseOwner?: string | null;
  leaseExpiresAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const SchedulerStateSchema = new Schema<ISchedulerStateDocument>(
  {
    schedulerKey: { type: String, required: true, unique: true },
    isRunning: { type: Boolean, default: false },
    intervalMs: { type: Number, default: 10 * 60 * 1000 },
    lastRunAt: { type: Date },
    nextRunAt: { type: Date },
    currentTask: { type: String, default: null },
    totalCyclesExecuted: { type: Number, default: 0 },
    totalAutonomousApplicationsSubmitted: { type: Number, default: 0 },
    lastError: { type: String, default: null },
    leaseOwner: { type: String, default: null },
    leaseExpiresAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

export const SchedulerState =
  (models.SchedulerState as Model<ISchedulerStateDocument>) ||
  model<ISchedulerStateDocument>('SchedulerState', SchedulerStateSchema);
