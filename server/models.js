import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const Admin = model('Admin', new Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
}));

const comment = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 40 },
  text: { type: String, required: true, trim: true, maxlength: 500 },
}, { timestamps: true });

export const Blog = model('Blog', new Schema({
  title: { type: String, required: true, trim: true, maxlength: 150 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  mediaType: { type: String, enum: ['image', 'gif', 'video', 'url'], required: true },
  mediaUrl: { type: String, required: true, match: /^https?:\/\/\S+$/i },
  likes: { type: [String], default: [] }, // anonymous visitor ids
  comments: [comment],
  shares: { type: Number, default: 0 },
}, { timestamps: true }));
