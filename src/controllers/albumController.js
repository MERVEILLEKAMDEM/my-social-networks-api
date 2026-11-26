const Album = require('../models/Album');
const Photo = require('../models/Photo');
const Event = require('../models/Event');
const asyncHandler = require('../utils/asyncHandler');
const { pick, paginate } = require('../utils/helpers');
const { findOr404, requireUserId, requireEventMember } = require('../services/access');
const { deleteAlbums } = require('../services/cascade');

// POST /api/events/:eventId/albums  { name, description, createdBy }
exports.createAlbum = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  const createdBy = requireUserId(req.body.createdBy, 'createdBy');
  requireEventMember(event, createdBy);

  const album = await Album.create({
    ...pick(req.body, ['name', 'description']),
    event: event._id,
    createdBy
  });
  res.status(201).json({ data: album });
});

// GET /api/events/:eventId/albums
exports.getAlbums = asyncHandler(async (req, res) => {
  const event = await findOr404(Event, req.params.eventId, 'Evenement');
  res.json(await paginate(Album, { event: event._id }, req));
});

// GET /api/albums/:id
exports.getAlbum = asyncHandler(async (req, res) => {
  const album = await findOr404(Album, req.params.id, 'Album');
  const photosCount = await Photo.countDocuments({ album: album._id });
  await album.populate([
    { path: 'createdBy', select: 'firstName lastName' },
    { path: 'event', select: 'name startDate' }
  ]);
  res.json({ data: { ...album.toJSON(), photosCount } });
});

// PATCH /api/albums/:id
exports.updateAlbum = asyncHandler(async (req, res) => {
  const album = await findOr404(Album, req.params.id, 'Album');
  Object.assign(album, pick(req.body, ['name', 'description']));
  await album.save();
  res.json({ data: album });
});

// DELETE /api/albums/:id  (supprime aussi les photos)
exports.deleteAlbum = asyncHandler(async (req, res) => {
  const album = await findOr404(Album, req.params.id, 'Album');
  await deleteAlbums({ _id: album._id });
  res.status(204).send();
});
