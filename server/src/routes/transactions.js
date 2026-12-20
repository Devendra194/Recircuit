import { Router } from 'express';
import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';
import Product from '../models/Product.js';
import Offer from '../models/Offer.js';
import { authenticate } from '../middleware/auth.js';
const router=Router();router.use(authenticate);
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const fail=(status,message)=>Object.assign(new Error(message),{status});
async function atomic(fn){const session=await mongoose.startSession();try{let result;await session.withTransaction(async()=>{result=await fn(session)});return result}catch(err){if(err.code===11000)throw fail(409,'A transaction already exists.');throw err}finally{await session.endSession()}}
router.get('/',wrap(async(req,res)=>{const transactions=await Transaction.find({$or:[{buyer:req.user._id},{seller:req.user._id}]}).sort({updatedAt:-1}).populate('product','name images category status').populate('buyer seller','fullName college city').lean();res.json({transactions})}));
router.post('/:id/:action',wrap(async(req,res)=>{
 if(!mongoose.isValidObjectId(req.params.id))throw fail(404,'Transaction not found.');
 const {action}=req.params;if(!['pickup','agree','confirm','cancel','revoke-cancel'].includes(action))throw fail(404,'Action not found.');
 const transaction=await atomic(async session=>{
  const tx=await Transaction.findById(req.params.id).session(session);if(!tx)throw fail(404,'Transaction not found.');
  const buyer=tx.buyer.equals(req.user._id),seller=tx.seller.equals(req.user._id);if(!buyer&&!seller)throw fail(403,'Access denied.');
  if(tx.status!=='Active')throw fail(409,'This transaction is no longer active.');
  if(['agree','confirm'].includes(action) && (!Number.isInteger(req.body?.version) || req.body.version!==tx.__v))throw fail(409,'Transaction changed. Reload and review the pickup details.');
  if(action==='pickup'){
   const location=req.body?.location,date=req.body?.date;
   if(typeof location!=='string'||!location.trim()||location.trim().length>200||typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(date)||!Number.isFinite(Date.parse(date))||Date.parse(date)<=Date.now())throw fail(400,'Enter a valid location and future pickup date.');
   if(tx.buyerCancelRequested||tx.sellerCancelRequested)throw fail(409,'Resolve the cancellation request first.');
   tx.pickupLocation=location.trim();tx.pickupDate=new Date(date);tx.pickupBuyerAgreed=buyer;tx.pickupSellerAgreed=seller;tx.buyerConfirmed=false;tx.sellerConfirmed=false;
  }else if(action==='agree'){
   if(!tx.pickupLocation||!tx.pickupDate)throw fail(409,'A pickup location and date must be proposed first.');
   if(tx.buyerCancelRequested||tx.sellerCancelRequested)throw fail(409,'Resolve the cancellation request first.');
   const field=buyer?'pickupBuyerAgreed':'pickupSellerAgreed';if(tx[field])throw fail(409,'You have already agreed to this pickup.');tx[field]=true;
  }else if(action==='confirm'){
   if(!tx.pickupBuyerAgreed||!tx.pickupSellerAgreed)throw fail(409,'Both students must agree to the pickup first.');
   if(tx.buyerCancelRequested||tx.sellerCancelRequested)throw fail(409,'Resolve the cancellation request first.');
   const field=buyer?'buyerConfirmed':'sellerConfirmed';if(tx[field])throw fail(409,'You have already confirmed the exchange.');tx[field]=true;
   if(tx.buyerConfirmed&&tx.sellerConfirmed){const product=await Product.findOneAndUpdate({_id:tx.product,seller:tx.seller,status:'Reserved'},{$set:{status:'Sold'},$inc:{__v:1}},{session,returnDocument:'after',runValidators:true});if(!product)throw fail(409,'The reserved product is unavailable.');tx.status='Completed';tx.completedAt=new Date();}
  }else if(action==='cancel'){
   const field=buyer?'buyerCancelRequested':'sellerCancelRequested';if(tx[field])throw fail(409,'You have already requested cancellation.');tx[field]=true;
   if(tx.buyerCancelRequested&&tx.sellerCancelRequested){const product=await Product.findOneAndUpdate({_id:tx.product,seller:tx.seller,status:'Reserved'},{$set:{status:'Available'},$inc:{__v:1}},{session,returnDocument:'after',runValidators:true});if(!product)throw fail(409,'The reserved product is unavailable.');const offer=await Offer.findOneAndUpdate({_id:tx.offer,status:'Accepted'},{$set:{status:'Cancelled'}},{session,returnDocument:'after',runValidators:true});if(!offer)throw fail(409,'The accepted offer is unavailable.');tx.status='Cancelled';tx.cancelledAt=new Date();}
  }else{const field=buyer?'buyerCancelRequested':'sellerCancelRequested';if(!tx[field])throw fail(409,'You have no cancellation request to revoke.');tx[field]=false;}
  await tx.save({session});return tx;
 });res.json({transaction});
}));
export default router;
