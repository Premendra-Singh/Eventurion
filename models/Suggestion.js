const mongoose = require('mongoose');

// Historical Suggestion & Correction Schema
const suggestionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [80, 'Name cannot exceed 80 characters'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    maxlength: [160, 'Email cannot exceed 160 characters'],
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address']
  },
  era: {
    type: String,
    required: [true, 'Historical era is required'],
    enum: ['Ancient', 'Medieval', 'Modern']
  },
  title: {
    type: String,
    required: [true, 'Topic/title is required'],
    minlength: [3, 'Topic/title must contain at least 3 characters'],
    maxlength: [120, 'Topic/title cannot exceed 120 characters'],
    trim: true
  },
  date: {
    type: String,
    maxlength: [80, 'Date description cannot exceed 80 characters'],
    trim: true,
    default: ''
  },
  details: {
    type: String,
    required: [true, 'Suggestion details are required'],
    minlength: [20, 'Details must contain at least 20 characters'],
    maxlength: [1800, 'Details cannot exceed 1800 characters'],
    trim: true
  },
  source: {
    type: String,
    maxlength: [300, 'Source reference cannot exceed 300 characters'],
    trim: true,
    default: ''
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  submittedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Suggestion', suggestionSchema);
