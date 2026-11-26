const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const ticketTypeSchema = new mongoose.Schema(
  {
    event: { type: ObjectId, ref: 'Event', required: true },
    name: { type: String, required: [true, 'Le nom du type de billet est obligatoire'], trim: true },
    price: {
      type: Number,
      required: [true, 'Le montant est obligatoire'],
      min: [0, 'Le montant ne peut pas etre negatif']
    },
    quantity: {
      type: Number,
      required: [true, 'La quantite est obligatoire'],
      min: [1, 'La quantite doit etre au moins de 1']
    },
    sold: { type: Number, default: 0, min: 0 }
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    id: false
  }
);

ticketTypeSchema.virtual('remaining').get(function remaining() {
  return this.quantity - this.sold;
});

ticketTypeSchema.index({ event: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('TicketType', ticketTypeSchema);
