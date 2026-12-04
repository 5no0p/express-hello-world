import { Router } from 'express';

const router = Router();

router.get('/csrf-token', (req, res) => {
  res.json({ csrfToken: req.session.csrfToken });
});

export default router;