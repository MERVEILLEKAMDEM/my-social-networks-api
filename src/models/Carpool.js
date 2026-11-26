const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const carpoolSchema = new mongoose.Schema(
  {
    event: { type: ObjectId, ref: 'Event', required: true },
    driver: { type: ObjectId, ref: 'User', required: [true, 'Le conducteur est obligatoire'] },
    departureLocation: { type: String, required: [true, 'Le lieu de depart est obligatoire'], trim: true },
    departureTime: { type: Date, required: [true, "L'heure de depart est obligatoire"] },
    price: { type: Number, required: [true, 'Le prix est obligatoire'], min: [0, 'Le prix ne peut pas etre negatif'] },
    seats: {
      type: Number,
      required: [true, 'Le nombre de places est obligatoire'],
      min: [1, 'Il faut au moins 1 place disponible']
    },
    // Temps maximum d'ecart accepte en minutes (detour)
    maxDetourMinutes: {
      type: Number,
      required: [true, "Le temps maximum d'ecart est obligatoire"],
      min: [0, "Le temps d'ecart ne peut pas etre negatif"]
    },
    passengers: [{ type: ObjectId, ref: 'User' }]
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    id: false
  }
);

carpoolSchema.virtual('availableSeats').get(function availableSeats() {
  return this.seats - (this.passengers ? this.passengers.length : 0);
});

carpoolSchema.pre('validate', function checkSeats(next) {
  if (this.passengers && this.seats < this.passengers.length) {
    this.invalidate('seats', 'Le nombre de places ne peut pas etre inferieur au nombre de passagers');
  }
  next();
});

carpoolSchema.index({ event: 1 });

module.exports = mongoose.model('Carpool', carpoolSchema);
