import { Router } from 'express';
import mongoose from 'mongoose';
import Offer from '../models/Offer.js';
import Product from '../models/Product.js';
import Transaction from '../models/Transaction.js';
import { authenticate } from '../middleware/auth.js';
const router=Router();
router.use(authenticate);
const asyncHandler=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const fail=(status,message)=>Object.assign(new Error(message),{status});
const money=value=>{if((typeof value!=='number' && typeof value!=='string') || !/^\d{1,9}(\.\d{1,2})?$/.test(String(value)) || Number(value)<=0 || Number(value)>100000000) throw fail(400,'Enter a valid price greater than zero with up to two decimal places.');return Number(value)};
const id=value=>{if(!mongoose.isValidObjectId(value))throw fail(404,'Offer or product not found.');return value};
async function transaction(fn){const session=await mongoose.startSession();try{let result;await session.withTransaction(async()=>{result=await fn(session)});return result}catch(error){if(error.code===11000)throw fail(409,'An active or accepted offer already exists.');throw error}finally{await session.endSession()}}
const fields='name images sellingPrice negotiable status category condition';
const list=role=>asyncHandler(async(req,res)=>{const offers=await Offer.find({[role]:req.user._id}).sort({createdAt:-1}).populate('product',fields).populate(role==='buyer'?'seller':'buyer','fullName college city').lean();res.json({offers})});
router.get('/mine',list('buyer'));
router.get('/received',list('seller'));
router.post('/',asyncHandler(async(req,res)=>{
 const productId=id(req.body?.productId);const message=req.body?.message??'';
 if(typeof message!=='string'||message.trim().length>500)throw fail(400,'Message must be 500 characters or less.');
 const offer=await transaction(async session=>{
  const product=await Product.findOneAndUpdate({_id:productId,status:'Available'},{$inc:{__v:1}},{returnDocument:'after',session});
  if(!product)throw fail(409,'This product is no longer available.');
  if(product.seller.equals(req.user._id))throw fail(403,'You cannot purchase your own listing.');
  const offeredPrice=product.negotiable?money(req.body?.offeredPrice):product.sellingPrice;
  if(!product.negotiable && req.body?.offeredPrice!==undefined && money(req.body.offeredPrice)!==product.sellingPrice)throw fail(400,'Fixed-price requests must use the listed price.');
  const [created]=await Offer.create([{product:product._id,buyer:req.user._id,seller:product.seller,offeredPrice,message:message.trim()}],{session});return created;
 });res.status(201).json({offer});
}));
router.post('/:id/:action',asyncHandler(async(req,res)=>{
 const offerId=id(req.params.id),action=req.params.action;
 if(!['accept','reject','counter','withdraw'].includes(action))throw fail(404,'Action not found.');
 const counterPrice=action==='counter'?money(req.body?.counterPrice):null;
 const result=await transaction(async session=>{
  const offer=await Offer.findById(offerId).session(session);if(!offer)throw fail(404,'Offer not found.');
  const isSeller=offer.seller.equals(req.user._id),isBuyer=offer.buyer.equals(req.user._id);
  if(!isSeller&&!isBuyer)throw fail(403,'Access denied.');
  if(action==='withdraw') {if(!isBuyer)throw fail(403,'Only the buyer can withdraw.');if(!['Pending','Countered'].includes(offer.status))throw fail(409,'This offer is no longer active.');offer.status='Withdrawn';}
  else if(action==='reject') {if(!((isSeller&&offer.status==='Pending')||(isBuyer&&offer.status==='Countered')))throw fail(409,'This offer cannot be rejected now.');offer.status='Rejected';}
  else if(action==='counter') {if(!isSeller)throw fail(403,'Only the seller can counter.');if(offer.status!=='Pending')throw fail(409,'This offer cannot be countered now.');const product=await Product.findOneAndUpdate({_id:offer.product,seller:offer.seller,status:'Available',negotiable:true},{$inc:{__v:1}},{returnDocument:'after',session});if(!product)throw fail(409,'This product is unavailable or has a fixed price.');offer.counterPrice=counterPrice;offer.status='Countered';}
  else {if(!((isSeller&&offer.status==='Pending')||(isBuyer&&offer.status==='Countered')))throw fail(409,'This offer cannot be accepted now.');const product=await Product.findOneAndUpdate({_id:offer.product,seller:offer.seller,status:'Available'},{$set:{status:'Reserved'},$inc:{__v:1}},{returnDocument:'after',session,runValidators:true});if(!product)throw fail(409,'This product is no longer available.');offer.acceptedPrice=offer.status==='Countered'?offer.counterPrice:offer.offeredPrice;offer.status='Accepted'; await Transaction.create([{offer:offer._id,product:product._id,buyer:offer.buyer,seller:offer.seller,finalPrice:offer.acceptedPrice,originalPrice:product.originalPrice}],{session});}
  await offer.save({session});return offer;
 });res.json({offer:result});
}));
export default router;
