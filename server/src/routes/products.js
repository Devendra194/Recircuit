import { Router } from 'express';
import mongoose from 'mongoose';
import Product, { categories, conditions, functionalStatuses } from '../models/Product.js';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { parseImages, saveImages, deleteImages } from '../middleware/upload.js';
const router = Router();
const asyncHandler = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const bad = message => Object.assign(new Error(message), { status: 400 });
function parseProduct(body) {
 const text = (key, max, required = true) => { const value = body[key]; if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw bad('Please provide a valid ' + key + '.'); return value.trim(); };
 const price = key => { const value = body[key]; if (typeof value !== 'string' || !/^\d{1,9}(\.\d{1,2})?$/.test(value)) throw bad('Please provide a valid ' + key + ' with up to two decimal places.'); const number = Number(value); if (number <= 0 || number > 100000000) throw bad('Please provide a valid ' + key + '.'); return number; };
 const name=text('name',120), category=text('category',50), brandModel=text('brandModel',120), condition=text('condition',30), functionalStatus=text('functionalStatus',30), usageDuration=text('usageDuration',100), description=text('description',3000), originalProjectName=text('originalProjectName',120,false), accessories=text('accessories',500,false), itemType=text('itemType',30);
 if (!categories.includes(category) || !conditions.includes(condition) || !functionalStatuses.includes(functionalStatus) || !['Individual component','Complete project kit'].includes(itemType)) throw bad('Please select valid product options.');
 if (!['true','false'].includes(body.negotiable)) throw bad('Please provide a valid negotiable option.');
 const originalPrice=price('originalPrice'), sellingPrice=price('sellingPrice'); if (sellingPrice > originalPrice) throw bad('Selling price cannot exceed the original price.');
 return { name,category,brandModel,originalPrice,sellingPrice,savingsPercentage:Math.round((originalPrice-sellingPrice)/originalPrice*100),condition,functionalStatus,usageDuration,description,originalProjectName,accessories,itemType,negotiable:body.negotiable === 'true' };
}
function validId(req,res,next) { if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({error:'Product not found.'}); next(); }
async function owned(req,res,next) { try { const product=await Product.findById(req.params.id); if (!product) return res.status(404).json({error:'Product not found.'}); if (!product.seller.equals(req.user._id)) return res.status(403).json({error:'Access denied.'}); if (['Reserved','Sold'].includes(product.status)) return res.status(409).json({error:'Reserved or sold listings cannot be modified or deleted.'}); req.product=product; next(); } catch(e) { next(e); } }
const publicFields = 'name category brandModel originalPrice sellingPrice savingsPercentage condition functionalStatus images college city status createdAt';
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
router.get('/', asyncHandler(async (req,res) => {
 const allowed = ['search','category','condition','college','city','minPrice','maxPrice','sort','page','limit'];
 if (Object.entries(req.query).some(([key,value]) => !allowed.includes(key) || typeof value !== 'string')) throw bad('Invalid query parameters.');
 const getText = (key,max) => { const value=req.query[key]?.trim(); if (value && value.length > max) throw bad('Invalid '+key+'.'); return value || ''; };
 const search=getText('search',100), category=getText('category',50), condition=getText('condition',30), college=getText('college',120), city=getText('city',100);
 if (category && !categories.includes(category)) throw bad('Invalid category.');
 if (condition && !conditions.includes(condition)) throw bad('Invalid condition.');
 const number = (key, fallback, max) => { const value=req.query[key]; if (value===undefined) return fallback; if (!/^\d+$/.test(value) || Number(value)<1 || Number(value)>max) throw bad('Invalid '+key+'.'); return Number(value); };
 const price = key => { const value=req.query[key]; if (value===undefined || value==='') return undefined; if (!/^\d{1,9}(\.\d{1,2})?$/.test(value) || Number(value)>100000000) throw bad('Invalid '+key+'.'); return Number(value); };
 const page=number('page',1,10000), limit=number('limit',12,50), minPrice=price('minPrice'), maxPrice=price('maxPrice');
 if (minPrice!==undefined && maxPrice!==undefined && minPrice>maxPrice) throw bad('Minimum price cannot exceed maximum price.');
 const sorts={newest:{createdAt:-1,_id:-1},price_asc:{sellingPrice:1,_id:1},price_desc:{sellingPrice:-1,_id:-1},savings:{savingsPercentage:-1,_id:-1}};
 const sort=req.query.sort || 'newest'; if (!Object.hasOwn(sorts,sort)) throw bad('Invalid sort.');
 const filter={status:'Available'};
 if(search){ const pattern=new RegExp(escapeRegex(search),'i'); filter.$or=[{name:pattern},{brandModel:pattern},{description:pattern}]; }
 if(category) filter.category=category; if(condition) filter.condition=condition;
 if(college) filter.college=new RegExp('^'+escapeRegex(college)+'$','i'); if(city) filter.city=new RegExp('^'+escapeRegex(city)+'$','i');
 if(minPrice!==undefined || maxPrice!==undefined){filter.sellingPrice={}; if(minPrice!==undefined)filter.sellingPrice.$gte=minPrice; if(maxPrice!==undefined)filter.sellingPrice.$lte=maxPrice;}
 const [products,total]=await Promise.all([Product.find(filter).select(publicFields).sort(sorts[sort]).skip((page-1)*limit).limit(limit).lean(),Product.countDocuments(filter)]);
 res.json({products,pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
}));
router.get('/mine', authenticate, asyncHandler(async (req,res) => { res.json({products:await Product.find({seller:req.user._id}).sort({createdAt:-1})}); }));
router.get('/:id', validId, asyncHandler(async (req,res) => {
 const detailFields = publicFields + ' seller usageDuration description originalProjectName accessories itemType negotiable';
 const product = await Product.findById(req.params.id).select(detailFields).lean();
 if (!product || ['removed', 'deleted'].includes(String(product.status).toLowerCase())) return res.status(404).json({error:'Product not found.'});
 const [seller, related] = await Promise.all([
  User.findById(product.seller).select('fullName college department city').lean(),
  Product.find({ category: product.category, status:'Available', _id:{ $ne:product._id } }).select(publicFields).sort({createdAt:-1,_id:-1}).limit(4).lean(),
 ]);
 res.json({product, seller, related});
}));
router.post('/', authenticate, parseImages, asyncHandler(async (req,res) => { const data=parseProduct(req.body); const images=await saveImages(req.files); try { const product=await Product.create({...data,images,seller:req.user._id,college:req.user.college,city:req.user.city}); res.status(201).json({product}); } catch(error) { await deleteImages(images); throw error; } }));
router.put('/:id', authenticate, validId, owned, parseImages, asyncHandler(async (req,res) => {
 const data=parseProduct(req.body); let retained; try { retained=JSON.parse(req.body.retainedImages || '[]'); } catch { throw bad('Invalid retained images.'); }
 if (!Array.isArray(retained) || new Set(retained).size !== retained.length || retained.some(image => typeof image !== 'string' || !req.product.images.includes(image)) || retained.length + req.files.length > 5) throw bad('Select up to 5 valid images.');
 const added=await saveImages(req.files); const removed=req.product.images.filter(image => !retained.includes(image));
 try { Object.assign(req.product,data,{images:[...retained,...added]}); await req.product.save(); } catch(error) { await deleteImages(added); if (error.name === 'VersionError') return res.status(409).json({error:'Listing changed. Please reload and try again.'}); throw error; }
 await deleteImages(removed); res.json({product:req.product});
}));
router.delete('/:id', authenticate, validId, owned, asyncHandler(async (req,res) => { const result=await Product.deleteOne({ _id:req.product._id, seller:req.user._id, __v:req.product.__v }); if (!result.deletedCount) return res.status(409).json({error:'Listing changed. Please reload and try again.'}); await deleteImages(req.product.images); res.json({message:'Product deleted.'}); }));
export default router;

