// Period model - Firebase Firestore version
// Previously used Sequelize with SQLite, now using Firestore collection

const db = require('../config/firebaseAdmin');
const firestore = db.firestore;

// Collection name for periods
const PERIOD_COLLECTION = 'periods';

// Export a function to create period
const createPeriod = async (periodData) => {
  try {
    const docRef = await firestore.collection(PERIOD_COLLECTION).add({
      ...periodData,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return { id: docRef.id, ...periodData };
  } catch (err) {
    console.error('Error creating period:', err);
    throw err;
  }
};

// Export a function to get period by ID
const getPeriodById = async (id) => {
  try {
    const doc = await firestore.collection(PERIOD_COLLECTION).doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  } catch (err) {
    console.error('Error getting period:', err);
    throw err;
  }
};

// Export a function to get all periods
const getAllPeriods = async () => {
  try {
    const snapshot = await firestore.collection(PERIOD_COLLECTION).get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    console.error('Error fetching periods:', err);
    throw err;
  }
};

module.exports = { createPeriod, getPeriodById, getAllPeriods };