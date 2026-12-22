const { Router } = require('express');
const { authRequired } = require('../middleware/auth');
const {
  getRecommendationsForUser,
  rebuildML,
} = require('../lib/ml/recommend');

const router = Router();
router.use(authRequired);

// GET /api/ml/recommendations?limit=16&refresh=1
router.get('/recommendations', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 16, 30);
    const refresh = req.query.refresh === '1';
    const data = await getRecommendationsForUser(req.user.id, {
      limit,
      refresh,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// POST /api/ml/rebuild  — recompute embeddings, co-occurrence and clear rec cache
router.post('/rebuild', async (req, res, next) => {
  try {
    const data = await rebuildML({ force: true });
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

module.exports = router;