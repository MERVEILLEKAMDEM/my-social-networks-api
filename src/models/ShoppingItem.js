const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const shoppingItemSchema = new mongoose.Schema(
  {
    event: { type: ObjectId, ref: 'Event', required: true },
    user: { type: ObjectId, ref: 'User', required: [true, "L'utilisateur est obligatoire"] },
    name: { type: String, required: [true, "Le nom de l'element est obligatoire"], trim: true },
    // nom en minuscule pour verifier l'unicite ("Chips" = "chips")
    normalizedName: { type: String, select: false },
    quantity: {
      type: Number,
      required: [true, 'La quantite est obligatoire'],
      min: [1, 'La quantite doit etre au moins de 1']
    },
    arrivalTime: { type: Date, required: [true, "L'heure d'arrivee est obligatoire"] }
  },
  { timestamps: true, versionKey: false }
);

shoppingItemSchema.pre('validate', function normalize(next) {
  if (this.name) this.normalizedName = this.name.trim().toLowerCase();
  next();
});

// Chaque chose apportee doit etre unique par evenement
shoppingItemSchema.index({ event: 1, normalizedName: 1 }, { unique: true });

module.exports = mongoose.model('ShoppingItem', shoppingItemSchema);
