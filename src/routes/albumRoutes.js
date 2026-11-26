const express = require('express');
const albums = require('../controllers/albumController');
const photos = require('../controllers/photoController');

const router = express.Router();

// Albums
router.route('/events/:eventId/albums').get(albums.getAlbums).post(albums.createAlbum);
router.route('/albums/:id').get(albums.getAlbum).patch(albums.updateAlbum).delete(albums.deleteAlbum);

// Photos
router.route('/albums/:albumId/photos').get(photos.getPhotos).post(photos.createPhoto);
router.route('/photos/:id').get(photos.getPhoto).patch(photos.updatePhoto).delete(photos.deletePhoto);

// Commentaires des photos
router.route('/photos/:id/comments').get(photos.comments.getComments).post(photos.comments.addComment);
router
  .route('/photos/:id/comments/:commentId')
  .patch(photos.comments.updateComment)
  .delete(photos.comments.deleteComment);

module.exports = router;
