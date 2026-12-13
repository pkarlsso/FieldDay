import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  // Display names are not legal-identity proof. This only limits impersonation
  // churn after a user has selected the name people see in the app.
  nameUpdatedAt: { type: Date, default: null },
  email: { type: String, required: true, unique: true },
  bio: { type: String, default: '' },
  hometown: { type: String, default: '' },
  // The current profile photo, uploaded through uploadProfilePhoto.
  profilePhoto: { type: mongoose.Schema.Types.ObjectId, ref: 'Media', default: null },
  // Older accounts stored their photo inline as a data URI. Read-only now: it
  // is shown until the user uploads a new photo or removes it.
  profilePicture: { type: String, default: '' },
  sports: [{ type: String }],
  sportSkills: [{
    _id: false,
    sport: { type: String, required: true },
    skillLevel: { type: Number, required: true, min: 1, max: 5 }
  }],
  skillLevel: { type: Number, min: 1, max: 5, default: 3 },
  // When the user is usually free to play, e.g. [{ day: 'SAT', periods: ['MORNING'] }].
  availability: [{
    _id: false,
    day: { type: String, enum: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], required: true },
    periods: [{ type: String, enum: ['MORNING', 'AFTERNOON', 'EVENING'] }]
  }],
  // Private, bounded history for recommendation explanations. No locations or session IDs.
  recentOpenedSports: { type: [String], default: [] },
  socialRating: { type: Number, default: 0, min: 0, max: 5 },
  totalRatings: { type: Number, default: 0 },
  ratingSum: { type: Number, default: 0 },
  // FR-8: set to 2 days out when a rating pulls socialRating below 2. Creating
  // and joining sessions are blocked until then. null when never suspended.
  cooldownUntil: { type: Date, default: null },
  friends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdAt: { type: Date, default: Date.now },

  // Auth
  passwordHash: { type: String, default: null },
  // Missing on legacy accounts, which retain their previous login behavior.
  emailVerified: { type: Boolean, default: true },
  googleId: { type: String, unique: true, sparse: true },
  twoFactorCodeHash: { type: String, default: null },
  twoFactorCodeExpires: { type: Date, default: null },
  twoFactorAttempts: { type: Number, default: 0 },
  passwordResetCodeHash: { type: String, default: null },
  passwordResetCodeExpires: { type: Date, default: null },
  passwordResetAttempts: { type: Number, default: 0 },
  universityEmail: { type: String, default: null, lowercase: true, trim: true },
  universityEmailVerified: { type: Boolean, default: false },
  universityEmailVerifiedAt: { type: Date, default: null },
  universityCodeHash: { type: String, default: null },
  universityCodeExpires: { type: Date, default: null },
  universityCodeAttempts: { type: Number, default: 0 },
  // No ID image, OCR text, or card number is stored. These fields record only
  // the outcome of a verified .edu + transient card-text comparison.
  studentVerificationStatus: { type: String, enum: ['UNVERIFIED', 'EMAIL_AND_CARD_MATCHED', 'REVIEW_REQUIRED'], default: 'UNVERIFIED' },
  studentVerificationMethod: { type: String, default: null },
  studentVerificationVerifiedAt: { type: Date, default: null },
  studentVerificationLastAttemptAt: { type: Date, default: null }
});

export default mongoose.model('User', userSchema);
