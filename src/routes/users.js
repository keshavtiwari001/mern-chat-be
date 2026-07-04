import { Router } from 'express';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const users = await User.find({ _id: { $ne: req.user.id } })
    .select('username avatarUrl isOnline lastSeen')
    .sort({ isOnline: -1, username: 1 });
  res.json(users);
});

export default router;
