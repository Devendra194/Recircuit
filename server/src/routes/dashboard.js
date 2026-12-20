import { Router } from 'express';
import Product from '../models/Product.js';
import Offer from '../models/Offer.js';
import Transaction from '../models/Transaction.js';
import { authenticate } from '../middleware/auth.js';
const router=Router();router.use(authenticate);
router.get('/',async(req,res,next)=>{try{
 const user=req.user._id;
 const [listingCounts,offersReceived,offersSubmitted,activeOffers,activeTransactions,purchaseTotals,salesTotals,purchases,sales,recentProducts,recentOffers,recentTransactions]=await Promise.all([
  Product.aggregate([{$match:{seller:user}},{$group:{_id:'$status',count:{$sum:1}}}]),
  Offer.countDocuments({seller:user}),Offer.countDocuments({buyer:user}),Offer.countDocuments({$or:[{seller:user},{buyer:user}],status:{$in:['Pending','Countered']}}),
  Transaction.countDocuments({$or:[{buyer:user},{seller:user}],status:'Active'}),
  Transaction.aggregate([{$match:{buyer:user,status:'Completed'}},{$group:{_id:null,total:{$sum:{$max:[0,{$round:[{$multiply:[{$subtract:['$originalPrice','$finalPrice']},100]},0]}]}}}}]),
  Transaction.aggregate([{$match:{seller:user,status:'Completed'}},{$group:{_id:null,total:{$sum:{$round:[{$multiply:['$finalPrice',100]},0]}}}}]),
  Transaction.find({buyer:user,status:'Completed'}).sort({completedAt:-1}).limit(50).populate('product','name images').lean(),
  Transaction.find({seller:user,status:'Completed'}).sort({completedAt:-1}).limit(50).populate('product','name images').lean(),
  Product.find({seller:user}).sort({updatedAt:-1}).limit(5).select('name status updatedAt').lean(),
  Offer.find({$or:[{seller:user},{buyer:user}]}).sort({updatedAt:-1}).limit(5).populate('product','name').select('product status updatedAt').lean(),
  Transaction.find({$or:[{seller:user},{buyer:user}]}).sort({updatedAt:-1}).limit(5).populate('product','name').select('product status updatedAt').lean(),
 ]);
 const counts=Object.fromEntries(listingCounts.map(item=>[item._id,item.count]));
 const recentActivity=[...recentProducts.map(x=>({type:'Listing',name:x.name,status:x.status,date:x.updatedAt})),...recentOffers.map(x=>({type:'Offer',name:x.product?.name||'Listing unavailable',status:x.status,date:x.updatedAt})),...recentTransactions.map(x=>({type:'Transaction',name:x.product?.name||'Listing unavailable',status:x.status,date:x.updatedAt}))].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,8);
 res.json({stats:{totalListings:listingCounts.reduce((sum,item)=>sum+item.count,0),available:counts.Available||0,reserved:counts.Reserved||0,sold:counts.Sold||0,offersReceived,offersSubmitted,activeOffers,activeTransactions,moneySaved:(purchaseTotals[0]?.total||0)/100,moneyRecovered:(salesTotals[0]?.total||0)/100},purchases,sales,recentActivity});
}catch(err){next(err)}});
export default router;
