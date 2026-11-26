const Album = require('../models/Album');
const Photo = require('../models/Photo');
const Event = require('../models/Event');
const asyncHandler = require('../utils/asyncHandler');
const { pick, paginate } = require('../utils/helpers');
const { findOr404, requireUserId, requireEventMember } = require('../services/access');
const makeCommentController = require('./commentController');

const AUTHOR = { path: 'author', select: 'firstName lastName avatar' };

// Retrouve l'evenement d'une photo (photo -> album -> evenement)
const getPhotoContext = async (photo) => {
  const album = await findOr404(Album, photo.album, 'Album');
  const event = await findOr404(Event, album.event, 'Evenement');
  return { type: 'event', doc: event };
};

// POST /api/albums/:albumId/photos  { author, url, caption }
exports.createPhoto = asyncHandler(async (req, res) => {
  const album = await findOr404(Album, req.params.albumId, 'Album');
  const event = await findOr404(Event, album.event, 'Evenement');
  const author = requireUserId(req.body.author, 'author');
  // Seul un participant de l'evenement peut poster une photo
  requireEventMember(event, author);

  const photo = await Photo.create({ ...pick(req.body, ['url', 'caption']), album: album._id, author });
  await photo.populate(AUTHOR);
  res.status(201).json({ data: photo });
});

// GET /api/albums/:albumId/photos
exports.getPhotos = asyncHandler(async (req, res) => {
  const album = await findOr404(Album, req.params.albumId, 'Album');
  res.json(await paginate(Photo, { album: album._id }, req, { populate: AUTHOR }));
});

// GET /api/photos/:id
exports.getPhoto = asyncHandler(async (req, res) => {
  const photo = await findOr404(Photo, req.params.id, 'Photo');
  await photo.populate([AUTHOR, { path: 'comments.author', select: 'firstName lastName avatar' }]);
  res.json({ data: photo });
});

// PATCH /api/photos/:id  { caption, url }
exports.updatePhoto = asyncHandler(async (req, res) => {
  const photo = await findOr404(Photo, req.params.id, 'Photo');
  Object.assign(photo, pick(req.body, ['url', 'caption']));
  await photo.save();
  res.json({ data: photo });
});

// DELETE /api/photos/:id
exports.deletePhoto = asyncHandler(async (req, res) => {
  const photo = await findOr404(Photo, req.params.id, 'Photo');
  await photo.deleteOne();
  res.status(204).send();
});

// Commentaires sur les photos (participants de l'evenement uniquement)
exports.comments = makeCommentController({ Model: Photo, label: 'Photo', getContext: getPhotoContext });
