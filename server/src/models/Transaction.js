import mongoose from 'mongoose';
const transactionSchema=new mongoose.Schema({
 offer:{type:mongoose.Schema.Types.ObjectId,ref:'Offer',required:true,immutable:true,unique:true},
 product:{type:mongoose.Schema.Types.ObjectId,ref:'Product',required:true,immutable:true},
 buyer:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,immutable:true},
 seller:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,immutable:true},
 finalPrice:{type:Number,required:true,min:0.01,immutable:true},
 originalPrice:{type:Number,required:true,min:0.01,immutable:true},
 status:{type:String,enum:['Active','Completed','Cancelled'],default:'Active'},
 pickupLocation:{type:String,trim:true,maxlength:200,default:''}, pickupDate:{type:Date,default:null},
 pickupBuyerAgreed:{type:Boolean,default:false},pickupSellerAgreed:{type:Boolean,default:false},
 buyerConfirmed:{type:Boolean,default:false},sellerConfirmed:{type:Boolean,default:false},
 buyerCancelRequested:{type:Boolean,default:false},sellerCancelRequested:{type:Boolean,default:false},
 completedAt:{type:Date,default:null},cancelledAt:{type:Date,default:null},
},{timestamps:true,optimisticConcurrency:true});
transactionSchema.index({product:1},{unique:true,partialFilterExpression:{status:{$in:['Active','Completed']}},name:'one_live_transaction_per_product'});
transactionSchema.index({buyer:1,status:1,createdAt:-1});transactionSchema.index({seller:1,status:1,createdAt:-1});
export default mongoose.model('Transaction',transactionSchema);
