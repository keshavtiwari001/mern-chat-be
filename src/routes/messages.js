import { Router } from 'express';
import Message from '../models/Message.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/messages/:peerId — history between current user and peer
router.get('/:peerId', requireAuth, async (req, res) => {
  const { peerId } = req.params;
  const me = req.user.id;

  const messages = await Message.find({
    $or: [
      { sender: me, receiver: peerId },
      { sender: peerId, receiver: me },
    ],
  }).sort({ createdAt: 1 });

  res.json(messages);
});

export default router;
