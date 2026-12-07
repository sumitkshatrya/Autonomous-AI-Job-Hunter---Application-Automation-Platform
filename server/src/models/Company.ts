import { Schema, model, models, Model, Document } from 'mongoose';

export type AtsProviderType = 'greenhouse' | 'lever' | 'ashby' | 'workable' | 'custom' | 'none';
export type EmployerVerificationStatus = 'verified' | 'unverified' | 'flagged';

export interface ICompanyDocument extends Document {
  name: string;
  slug: string;
  domain?: string;
  website?: string;
  careerPageUrl?: string;
  atsProvider: AtsProviderType;
  atsBoardSlug?: string;
  headquarters?: string;
  indiaLocations: string[];
  isIndiaHiring: boolean;
  verificationStatus: EmployerVerificationStatus;
  verificationMethod?: 'ats_official' | 'domain_dns' | 'manual';
  lastCheckedAt?: Date;
  activeJobCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const CompanySchema = new Schema<ICompanyDocument>(
  {
    name: { type: String, required: true, trim: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    domain: { type: String, lowercase: true, trim: true },
    website: { type: String },
    careerPageUrl: { type: String },
    atsProvider: {
      type: String,
      enum: ['greenhouse', 'lever', 'ashby', 'workable', 'custom', 'none'],
      default: 'none',
      index: true,
    },
    atsBoardSlug: { type: String, trim: true },
    headquarters: { type: String },
    indiaLocations: [{ type: String }],
    isIndiaHiring: { type: Boolean, default: false, index: true },
    verificationStatus: {
      type: String,
      enum: ['verified', 'unverified', 'flagged'],
      default: 'unverified',
      index: true,
    },
    verificationMethod: {
      type: String,
      enum: ['ats_official', 'domain_dns', 'manual'],
    },
    lastCheckedAt: { type: Date },
    activeJobCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

CompanySchema.index({ atsProvider: 1, atsBoardSlug: 1 });

export const Company =
  (models.Company as Model<ICompanyDocument>) ||
  model<ICompanyDocument>('Company', CompanySchema);
