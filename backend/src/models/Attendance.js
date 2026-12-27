// Attendance model - Firebase Firestore version
// Previously used Sequelize with SQLite, now using Firestore collection

const db = require('../config/firebaseAdmin');
const firestore = db.firestore;

// Collection name for attendance records
const ATTENDANCE_COLLECTION = 'attendance';

// Export a function to create attendance record
const createAttendance = async (attendanceData) => {
  try {
    const docRef = await firestore.collection(ATTENDANCE_COLLECTION).add({
      ...attendanceData,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return { id: docRef.id, ...attendanceData };
  } catch (err) {
    console.error('Error creating attendance:', err);
    throw err;
  }
};

// Export a function to get attendance by ID
const getAttendanceById = async (id) => {
  try {
    const doc = await firestore.collection(ATTENDANCE_COLLECTION).doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
  } catch (err) {
    console.error('Error getting attendance:', err);
    throw err;
  }
};

// Export a function to get attendance records with filters
const getAttendanceByFilter = async (filter = {}) => {
  try {
    let query = firestore.collection(ATTENDANCE_COLLECTION);
    // Apply filters if provided
    Object.entries(filter).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        query = query.where(key, '==', value);
      }
    });
    const snapshot = await query.get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (err) {
    console.error('Error fetching attendance:', err);
    throw err;
  }
};

module.exports = { createAttendance, getAttendanceById, getAttendanceByFilter };