// Student model - Firebase Firestore version
// Previously used Sequelize with SQLite, now using Firestore collection

const db = require('../config/firebaseAdmin');
const firestore = db.firestore;

// Collection name for students
const STUDENT_COLLECTION = 'students';

// Export a function to create student
const createStudent = async (studentData) => {
  try {
    const docRef = await firestore.collection(STUDENT_COLLECTION).add({
      ...studentData,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return { id: docRef.id, ...studentData };
  } catch (err) {
    console.error('Error creating student:', err);
    throw err;
  }
};

// Export a function to get student by ID
const getStudentById = async (id) => {
  try {
    const doc = await firestore.collection(STUDENT_COLLECTION).doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  } catch (err) {
    console.error('Error getting student:', err);
    throw err;
  }
};

// Export a function to get student by roll number
const getStudentByRollNo = async (rollNo) => {
  try {
    const snapshot = await firestore
      .collection(STUDENT_COLLECTION)
      .where('rollNo', '==', rollNo)
      .get();
    if (snapshot.empty) return null;
    return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
  } catch (err) {
    console.error('Error getting student by roll number:', err);
    throw err;
  }
};

// Export a function to get all students
const getAllStudents = async () => {
  try {
    const snapshot = await firestore.collection(STUDENT_COLLECTION).get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    console.error('Error fetching students:', err);
    throw err;
  }
};

module.exports = { createStudent, getStudentById, getStudentByRollNo, getAllStudents };