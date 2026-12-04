const mongoose = require('mongoose');

// Modern India History Quiz Question Schema
const quizQuestionSchema = new mongoose.Schema({
  question: {
    type: String,
    required: [true, 'Question is required'],
    trim: true
  },
  options: {
    type: [String],
    validate: {
      validator: (v) => Array.isArray(v) && v.length === 4,
      message: 'Question must have exactly 4 options'
    },
    required: true
  },
  answer: {
    type: Number,
    required: [true, 'Correct option index (0 to 3) is required'],
    min: 0,
    max: 3
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('QuizQuestion', quizQuestionSchema);
