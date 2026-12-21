import { Router } from 'express';
import mongoose from 'mongoose';
import { Blog } from './models.js';
import { requireAdmin } from './auth.js';
import { resolveMedia } from './media.js';

export const blogs = Router();

const pick = ({ title, description, mediaType, mediaUrl } = {}) => ({ title, description, mediaType, mediaUrl });
const view = (b, visitor) => {
  const { likes, ...rest } = b.toObject ? b.toObject() : b;
  return { ...rest, likeCount: likes.length, liked: likes.includes(visitor) };
};
const visitorId = (req) => String(req.headers['x-visitor-id'] || '').slice(0, 64);
const send = (req, res, blog, status = 200) =>
  blog ? res.status(status).json(view(blog, visitorId(req))) : res.status(404).json({ error: 'Blog not found' });

blogs.param('id', (req, res, next, id) =>
  mongoose.isValidObjectId(id) ? next() : res.status(404).json({ error: 'Blog not found' }));

// Public
blogs.get('/', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = 6;
  const [items, total] = await Promise.all([
    Blog.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Blog.countDocuments(),
  ]);
  res.json({ items: items.map((b) => view(b, visitorId(req))), pages: Math.ceil(total / limit) });
});

blogs.get('/:id', async (req, res) => send(req, res, await Blog.findById(req.params.id)));

blogs.post('/:id/like', async (req, res) => {
  const v = visitorId(req);
  if (!v) return res.status(400).json({ error: 'Missing visitor id' });
  const { id } = req.params;
  // atomic toggle: add if absent, otherwise remove
  const blog =
    (await Blog.findOneAndUpdate({ _id: id, likes: { $ne: v } }, { $push: { likes: v } }, { new: true })) ||
    (await Blog.findByIdAndUpdate(id, { $pull: { likes: v } }, { new: true }));
  send(req, res, blog);
});

blogs.post('/:id/comments', async (req, res) => {
  const { name, text } = req.body || {};
  if (typeof name !== 'string' || typeof text !== 'string' || !name.trim() || !text.trim())
    return res.status(400).json({ error: 'Name and comment are required' });
  send(req, res, await Blog.findByIdAndUpdate(req.params.id,
    { $push: { comments: { name, text } } }, { new: true, runValidators: true }), 201);
});

blogs.post('/:id/share', async (req, res) =>
  send(req, res, await Blog.findByIdAndUpdate(req.params.id, { $inc: { shares: 1 } }, { new: true })));

// Admin
blogs.post('/', requireAdmin, async (req, res) => send(req, res, await Blog.create({ ...pick(req.body), ...(await resolveMedia(pick(req.body))) }), 201));

blogs.put('/:id', requireAdmin, async (req, res) =>
  send(req, res, await Blog.findByIdAndUpdate(req.params.id, { ...pick(req.body), ...(await resolveMedia(pick(req.body))) }, { new: true, runValidators: true })));

blogs.delete('/:id', requireAdmin, async (req, res) =>
  send(req, res, await Blog.findByIdAndDelete(req.params.id)));

blogs.delete('/:id/comments/:commentId', requireAdmin, async (req, res) =>
  send(req, res, await Blog.findByIdAndUpdate(req.params.id,
    { $pull: { comments: { _id: req.params.commentId } } }, { new: true })));
