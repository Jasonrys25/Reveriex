const DIM = 192;

const MOOD_KEYWORDS = {
  chill: ['lofi', 'lo fi', 'chill', 'relax', 'sleep', 'calm', 'acoustic', 'peaceful', 'dream', 'soft', 'slow', 'ambient', 'coffee'],
  hype: ['remix', 'party', 'club', 'bass', 'drop', 'trap', 'turn up', 'hype', 'energetic', 'fast', 'dance', 'edm', 'phonk', 'rave'],
  sad: ['sad', 'lonely', 'heartbreak', 'cry', 'tears', 'broken', 'miss', 'goodbye', 'pain', 'hurt', 'alone', 'melancholy'],
  love: ['love', 'baby', 'darling', 'kiss', 'heart', 'sweet', 'romance', 'beautiful', 'forever', 'valentine'],
  rap: ['rap', 'hip hop', 'trap', 'freestyle', 'bars', 'cypher', 'drill', 'flow', 'rhyme', 'pinoy rap', 'diss'],
  opm: ['opm', 'pinoy', 'tagalog', 'pilipinas', 'manila', 'mahal', 'puso', 'buhay', 'kundiman'],
};

function tokenize(text) {
  const cleaned = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(
      /\b(official|video|music|lyrics?|audio|remix|live|mv|hd|4k|ft|feat|featuring|topic|vevo|version|visualizer)\b/g,
      ' '
    );

  const words = cleaned.split(/\s+/).filter((w) => w.length > 1);
  const tokens = [];

  for (let i = 0; i < words.length; i += 1) {
    tokens.push(words[i]);
    if (i + 1 < words.length) tokens.push(`${words[i]}_${words[i + 1]}`);
  }

  return tokens;
}

function hashToken(tok) {
  let h = 2166136261;
  for (let i = 0; i < tok.length; i += 1) {
    h ^= tok.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function classifyMood(title, artist) {
  const text = `${title || ''} ${artist || ''}`.toLowerCase();
  let bestMood = null;
  let bestScore = 0;

  for (const [mood, words] of Object.entries(MOOD_KEYWORDS)) {
    let score = 0;
    for (const w of words) {
      if (text.includes(w)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMood = mood;
    }
  }

  return bestScore > 0 ? bestMood : null;
}

function buildEmbedding(title, artist) {
  const tokens = tokenize(`${title || ''} ${artist || ''} ${artist || ''}`);

  const vec = new Float32Array(DIM);
  const tf = new Map();

  for (const t of tokens) {
    tf.set(t, (tf.get(t) || 0) + 1);
  }

  for (const [tok, count] of tf.entries()) {
    const h = hashToken(tok);
    const idx = h % DIM;
    const sign = (h >>> 8) & 1 ? 1 : -1;
    const weight = 1 + Math.log(count);
    vec[idx] += sign * weight;
  }

  let norm = 0;
  for (let i = 0; i < DIM; i += 1) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;

  const vector = new Array(DIM);
  for (let i = 0; i < DIM; i += 1) vector[i] = vec[i] / norm;

  return {
    vector,
    mood: classifyMood(title, artist),
  };
}

function cosine(a, b) {
  if (!a || !b) return 0;
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;

  for (let i = 0; i < len; i += 1) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }

  if (na === 0 || nb === 0) return 0;
  return dot / Math.sqrt(na * nb);
}

module.exports = {
  DIM,
  buildEmbedding,
  cosine,
  classifyMood,
  tokenize,
};