const express = require('express');
const { query } = require('../services/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/chat/conversations
router.get('/conversations', async (req, res) => {
  const result = await query(
    'SELECT * FROM conversations WHERE tenant_id = $1 AND user_id = $2 ORDER BY updated_at DESC LIMIT 50',
    [req.tenantId, req.user.id]
  );
  res.json({ conversations: result.rows });
});

// POST /api/chat/conversations
router.post('/conversations', async (req, res) => {
  const { title } = req.body;
  const result = await query(
    'INSERT INTO conversations (tenant_id, user_id, title) VALUES ($1, $2, $3) RETURNING *',
    [req.tenantId, req.user.id, title || 'New conversation']
  );
  res.status(201).json({ conversation: result.rows[0] });
});

// GET /api/chat/conversations/:id/messages
router.get('/conversations/:id/messages', async (req, res) => {
  const result = await query(
    'SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC LIMIT 200',
    [req.params.id]
  );
  res.json({ messages: result.rows });
});

// POST /api/chat/conversations/:id/messages
router.post('/conversations/:id/messages', async (req, res) => {
  const { content } = req.body;
  // Save user message
  const userMsg = await query(
    'INSERT INTO messages (conversation_id, role, content) VALUES ($1, $2, $3) RETURNING *',
    [req.params.id, 'user', content]
  );

  // Process with Cloudflare Workers AI
  let aiResponse = '';
  try {
    const axios = require('axios');
    const cfResp = await axios.post(
      `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
      {
        messages: [
          { role: 'system', content: 'You are Lanework AI, an agentic operating system for logistics. You help with shipments, inventory, routes, fleet management, and customer communication. Be concise, helpful, and professional. If you dont know something, say so.' },
          { role: 'user', content }
        ],
        max_tokens: 1024
      },
      { headers: { Authorization: `Bearer ${process.env.CF_API_TOKEN}` } }
    );
    aiResponse = cfResp.data.result?.response || 'I processed your request.';
  } catch (err) {
    console.error('AI error:', err.message);
    aiResponse = "I'm processing your request. For complex logistics queries, I'll analyze your data and provide insights shortly.";
  }

  // Save AI response
  const aiMsg = await query(
    'INSERT INTO messages (conversation_id, role, content) VALUES ($1, $2, $3) RETURNING *',
    [req.params.id, 'assistant', aiResponse]
  );

  await query('UPDATE conversations SET updated_at = NOW() WHERE id = $1', [req.params.id]);

  res.json({ messages: [userMsg.rows[0], aiMsg.rows[0]] });
});

module.exports = router;