// Subject model - Firebase Firestore version
// Previously used Sequelize with SQLite, now using Firestore collection

const db = require('../config/firebaseAdmin');
const firestore = db.firestore;

// Collection name for subjects
const SUBJECT_COLLECTION = 'subjects';

// Export a function to create subject
const createSubject = async (subjectData) => {
  try {
    const docRef = await firestore.collection(SUBJECT_COLLECTION).add({
      ...subjectData,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return { id: docRef.id, ...subjectData };
  } catch (err) {
    console.error('Error creating subject:', err);
    throw err;
  }
};

// Export a function to get subject by ID
const getSubjectById = async (id) => {
  try {
    const doc = await firestore.collection(SUBJECT_COLLECTION).doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  } catch (err) {
    console.error('Error getting subject:', err);
    throw err;
  }
};

// Export a function to get subject by code
const getSubjectByCode = async (code) => {
  try {
    const snapshot = await firestore
      .collection(SUBJECT_COLLECTION)
      .where('code', '==', code)
      .get();
    if (snapshot.empty) return null;
    return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
  } catch (err) {
    console.error('Error getting subject by code:', err);
    throw err;
  }
};

// Export a function to get all subjects
const getAllSubjects = async () => {
  try {
    const snapshot = await firestore.collection(SUBJECT_COLLECTION).get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    console.error('Error fetching subjects:', err);
    throw err;
  }
};

module.exports = { createSubject, getSubjectById, getSubjectByCode, getAllSubjects };