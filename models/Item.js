import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    price: { type: Number, default: 0 },
    category: { type: String, default: 'general' },
  },
  { timestamps: true }
);

itemSchema.index({ category: 1, price: 1 });  
itemSchema.index({ title: 'text' });          

export default mongoose.model('Item', itemSchema);
