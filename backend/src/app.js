const express = require('express');
const cors = require('cors');

const healthRouter = require('./routes/health');
const tracksRouter = require('./routes/tracks');
const authRouter = require('./routes/auth');
const playlistsRouter = require('./routes/playlists');
const favoritesRouter = require('./routes/favorites');
const historyRouter = require('./routes/history');
const adminRouter = require('./routes/admin');
const lyricsRouter = require('./routes/lyrics');
const usersRouter = require('./routes/users');
const youtubeRouter = require('./routes/youtube');
const mlRouter = require('./routes/ml');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/health', healthRouter);
app.use('/api/tracks', tracksRouter);
app.use('/api/auth', authRouter);
app.use('/api/playlists', playlistsRouter);
app.use('/api/favorites', favoritesRouter);
app.use('/api/history', historyRouter);
app.use('/api/admin', adminRouter);
app.use('/api/lyrics', lyricsRouter);
app.use('/api/users', usersRouter);
app.use('/api/youtube', youtubeRouter);
app.use('/api/ml', mlRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

module.exports = app;