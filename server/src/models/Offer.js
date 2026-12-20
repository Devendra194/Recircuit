import mongoose from 'mongoose';
const offerSchema = new mongoose.Schema({
 product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, immutable: true },
 buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
 seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
 offeredPrice: { type: Number, required: true, min: 0.01, max: 100000000 },
 counterPrice: { type: Number, min: 0.01, max: 100000000, default: null },
 message: { type: String, trim: true, maxlength: 500, default: '' },
 status: { type: String, enum: ['Pending','Accepted','Rejected','Countered','Withdrawn','Cancelled'], default:'Pending', required:true },
 acceptedPrice: { type: Number, min: 0.01, max: 100000000, default: null },
}, { timestamps: true });
offerSchema.index({product:1,buyer:1},{unique:true,partialFilterExpression:{status:{$in:['Pending','Countered']}},name:'one_active_offer_per_buyer'});
offerSchema.index({product:1},{unique:true,partialFilterExpression:{status:'Accepted'},name:'one_accepted_offer_per_product'});
offerSchema.index({buyer:1,createdAt:-1});
offerSchema.index({seller:1,createdAt:-1});
export default mongoose.model('Offer',offerSchema);
