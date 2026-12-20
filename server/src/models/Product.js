import mongoose from 'mongoose';
export const categories = ['Arduino','Raspberry Pi','ESP32','Sensors','Microcontrollers','Robotics','Motors','Electronic Components','Displays','Project Kits','Other'];
export const conditions = ['Like New','Good','Fair','Poor'];
export const functionalStatuses = ['Fully Working','Partially Working','Untested','Not Working'];
const productSchema = new mongoose.Schema({
 seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true, immutable: true },
 name: { type: String, required: true, trim: true, maxlength: 120 }, category: { type: String, required: true, enum: categories }, brandModel: { type: String, required: true, trim: true, maxlength: 120 },
 originalPrice: { type: Number, required: true, min: 0.01, max: 100000000 }, sellingPrice: { type: Number, required: true, min: 0.01, max: 100000000 }, savingsPercentage: { type: Number, required: true, min: 0, max: 100 },
 condition: { type: String, required: true, enum: conditions }, functionalStatus: { type: String, required: true, enum: functionalStatuses }, usageDuration: { type: String, required: true, trim: true, maxlength: 100 }, description: { type: String, required: true, trim: true, maxlength: 3000 },
 originalProjectName: { type: String, trim: true, maxlength: 120, default: '' }, accessories: { type: String, trim: true, maxlength: 500, default: '' }, itemType: { type: String, required: true, enum: ['Individual component','Complete project kit'] }, negotiable: { type: Boolean, default: false },
 images: { type: [String], default: [], validate: value => value.length <= 5 }, college: { type: String, required: true }, city: { type: String, required: true }, status: { type: String, enum: ['Available','Reserved','Sold'], default: 'Available' },
}, { timestamps: true, optimisticConcurrency: true });
productSchema.index({ status: 1, createdAt: -1, _id: -1 });
productSchema.index({ status: 1, sellingPrice: 1, _id: 1 });
productSchema.index({ status: 1, savingsPercentage: -1, _id: -1 });
productSchema.index({ status: 1, category: 1, createdAt: -1 });
productSchema.index({ status: 1, college: 1, createdAt: -1 });
export default mongoose.model('Product', productSchema);

