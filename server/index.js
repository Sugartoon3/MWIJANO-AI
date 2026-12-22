import express from 'express';
import 'dotenv/config';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'MWIJANO AI Backend',
    seedanceConfigured: Boolean(process.env.BYTEPLUS_API_KEY)
  });
});

app.listen(PORT, () => {
  console.log(`MWIJANO AI backend running on http://localhost:${PORT}`);
});
