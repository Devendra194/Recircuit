import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  college: { type: String, required: true, trim: true, maxlength: 120 },
  department: { type: String, required: true, trim: true, maxlength: 120 },
  academicYear: { type: String, required: true, trim: true, maxlength: 40 },
  city: { type: String, required: true, trim: true, maxlength: 100 },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
}, { timestamps: true });
userSchema.set('toJSON', { transform: (_doc, result) => { delete result.passwordHash; delete result.__v; return result; } });
export default mongoose.model('User', userSchema);
