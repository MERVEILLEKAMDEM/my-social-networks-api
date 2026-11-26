const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const eventSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Le nom de l'evenement est obligatoire"], trim: true },
    description: { type: String, trim: true, default: '' },
    startDate: { type: Date, required: [true, 'La date de debut est obligatoire'] },
    endDate: { type: Date, required: [true, 'La date de fin est obligatoire'] },
    location: { type: String, required: [true, 'Le lieu est obligatoire'], trim: true },
    coverPhoto: { type: String, trim: true },
    visibility: {
      type: String,
      enum: { values: ['public', 'private'], message: 'La visibilite doit etre public ou private' },
      default: 'public'
    },
    organizers: {
      type: [{ type: ObjectId, ref: 'User' }],
      validate: {
        validator: (v) => Array.isArray(v) && v.length >= 1,
        message: 'Un evenement doit avoir au moins un organisateur'
      }
    },
    participants: [{ type: ObjectId, ref: 'User' }],
    // Evenement cree dans un groupe (optionnel)
    group: { type: ObjectId, ref: 'Group', default: null },

    // Options de l'evenement
    ticketingEnabled: { type: Boolean, default: false },
    shoppingListEnabled: { type: Boolean, default: false },
    carpoolEnabled: { type: Boolean, default: false }
  },
  { timestamps: true, versionKey: false }
);

eventSchema.pre('validate', function checkEvent(next) {
  if (this.startDate && this.endDate && this.endDate <= this.startDate) {
    this.invalidate('endDate', 'La date de fin doit etre apres la date de debut');
  }
  // La billetterie n'est possible que pour un evenement public
  if (this.ticketingEnabled && this.visibility !== 'public') {
    this.invalidate('ticketingEnabled', 'La billetterie est reservee aux evenements publics');
  }
  next();
});

eventSchema.index({ startDate: 1 });
eventSchema.index({ organizers: 1 });
eventSchema.index({ participants: 1 });

module.exports = mongoose.model('Event', eventSchema);
