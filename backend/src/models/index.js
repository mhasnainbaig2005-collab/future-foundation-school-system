// Firebase Firestore models
// Previously used Sequelize with SQLite for associations, now using Firestore collections

const User = require('./users');
const Student = require('./Student');
const Teacher = require('./Teacher');
const Subject = require('./Subject');
const Period = require('./Period');
const TimeTable = require('./TimeTable');
const Attendance = require('./Attendance');
const FeeRecord = require('./FeeRecord');

// Firestore associations are handled via collection queries, not Sequelize models
// Old Sequelize associations removed - Firestore uses document references instead

module.exports = {
  User,
  Student,
  Teacher,
  Subject,
  Period,
  TimeTable,
  Attendance,
  FeeRecord,
};