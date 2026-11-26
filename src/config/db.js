const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/my_social_networks';
  try {
    await mongoose.connect(uri);
    console.log('Connexion a MongoDB reussie');
  } catch (err) {
    console.error('Erreur de connexion a MongoDB :', err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
