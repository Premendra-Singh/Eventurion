const mongoose = require('mongoose');

// Modern India History Quiz Score Leaderboard Schema
const scoreSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Player name is required'],
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [60, 'Name cannot exceed 60 characters'],
    trim: true
  },
  score: {
    type: Number,
    required: [true, 'Score is required'],
    min: [0, 'Score cannot be negative']
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Score', scoreSchema);
