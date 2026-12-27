// FeeRecord model - Firebase Firestore version
// Previously used Sequelize with SQLite, now using Firestore collection

const db = require('../config/firebaseAdmin');
const firestore = db.firestore;

// Collection name for fee records
const FEE_RECORD_COLLECTION = 'feeRecords';

// Export a function to create fee record
const createFeeRecord = async (feeData) => {
  try {
    const docRef = await firestore.collection(FEE_RECORD_COLLECTION).add({
      ...feeData,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return { id: docRef.id, ...feeData };
  } catch (err) {
    console.error('Error creating fee record:', err);
    throw err;
  }
};

// Export a function to get fee record by ID
const getFeeRecordById = async (id) => {
  try {
    const doc = await firestore.collection(FEE_RECORD_COLLECTION).doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  } catch (err) {
    console.error('Error getting fee record:', err);
    throw err;
  }
};

// Export a function to get fee records with filters
const getFeeRecordsByFilter = async (filter = {}) => {
  try {
    let query = firestore.collection(FEE_RECORD_COLLECTION);
    // Apply filters if provided
    Object.entries(filter).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        query = query.where(key, '==', value);
      }
    });
    const snapshot = await query.get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    console.error('Error fetching fee records:', err);
    throw err;
  }
};

module.exports = { createFeeRecord, getFeeRecordById, getFeeRecordsByFilter };