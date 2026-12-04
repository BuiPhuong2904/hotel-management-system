const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const chatbotRoutes = require('../../routes/chatbotRoutes');

test('POST chatbot accepts unauthenticated requests and validates the message', async (t) => {
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-key';

  const app = express();
  app.use(express.json());
  app.use('/chatbot', chatbotRoutes);
  const server = app.listen(0, '127.0.0.1');

  t.after(async () => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  await new Promise((resolve) => server.once('listening', resolve));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/chatbot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: '' }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).message, 'Vui lòng nhập câu hỏi');
});
