const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const optionSchema = new mongoose.Schema({
  label: { type: String, required: [true, "Le libelle de la reponse est obligatoire"], trim: true }
});

const questionSchema = new mongoose.Schema({
  label: { type: String, required: [true, 'Le libelle de la question est obligatoire'], trim: true },
  options: {
    type: [optionSchema],
    validate: {
      validator: (v) => Array.isArray(v) && v.length >= 2,
      message: 'Chaque question doit proposer au moins 2 reponses'
    }
  }
});

const pollSchema = new mongoose.Schema(
  {
    event: { type: ObjectId, ref: 'Event', required: true },
    createdBy: { type: ObjectId, ref: 'User', required: [true, 'Le createur est obligatoire'] },
    title: { type: String, required: [true, 'Le titre du sondage est obligatoire'], trim: true },
    questions: {
      type: [questionSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length >= 1,
        message: 'Un sondage doit contenir au moins une question'
      }
    }
  },
  { timestamps: true, versionKey: false }
);

pollSchema.index({ event: 1 });

module.exports = mongoose.model('Poll', pollSchema);
