const { z } = require('zod');
const prisma = require('./prisma');

const nullableUrl = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (!v || typeof v !== 'string' || !v.trim()) return null;
    return v.trim();
  });

const trackInputSchema = z.object({
  audiusId: z.string().min(1),
  source: z.enum(['audius', 'youtube']).default('audius'),
  youtubeId: z.string().nullable().optional(),
  title: z.string().min(1),
  artist: z.string().min(1),
  duration: z.coerce.number().int().nonnegative().default(0),
  artworkUrl: nullableUrl.optional(),
  streamUrl: nullableUrl.optional(),
});

async function ensureTrack(input) {
  const data = trackInputSchema.parse(input);

  const payload = {
    source: data.source,
    youtubeId: data.youtubeId ?? null,
    title: data.title,
    artist: data.artist,
    duration: data.duration,
    artworkUrl: data.artworkUrl ?? null,
    streamUrl: data.streamUrl ?? null,
  };

  return prisma.track.upsert({
    where: { audiusId: data.audiusId },
    update: payload,
    create: {
      audiusId: data.audiusId,
      ...payload,
    },
  });
}

module.exports = { ensureTrack, trackInputSchema };