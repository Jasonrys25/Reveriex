const { Router } = require('express');
const { authRequired } = require('../middleware/auth');
const {
  getRecommendationsForUser,
  rebuildML,
} = require('../lib/ml/recommend');

const router = Router();
router.use(authRequired);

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

router.post('/rebuild', async (req, res, next) => {
  try {
    const data = await rebuildML({ force: true });
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

module.exports = router;