const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

const notFound = (req, res, next) => {
  next(new AppError(404, `Route introuvable : ${req.method} ${req.originalUrl}`));
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message || 'Erreur interne du serveur';
  let details = err.details;

  if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = 'Donnees invalides';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = `Valeur invalide pour le champ '${err.path}'`;
  } else if (err.code === 11000) {
    status = 409;
    message = 'Cette ressource existe deja';
    details = err.keyValue;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'JSON invalide dans le corps de la requete';
  }

  if (status === 500) console.error(err);

  const body = { error: { status, message } };
  if (details) body.error.details = details;
  res.status(status).json(body);
};

module.exports = { notFound, errorHandler };
