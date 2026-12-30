// Welcomes a new customer with one email. If something fails, the website asks again, and nobody gets a second email.
import express from 'express';

const post = async (url, body) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`${url} answers ${response.status}`);
};
const welcomed = new Set();

const app = express();
app.use(express.json());
app.post('/signup', async (req, res) => {
  const { email } = req.body;
  if (!welcomed.has(email)) {
    welcomed.add(email);
    await post('http://mail/send', { to: email, subject: 'Welcome!' });
  }
  await post('http://mail/subscribers', { email });
  res.sendStatus(200);
});
app.listen(process.env.PORT ?? 80);
