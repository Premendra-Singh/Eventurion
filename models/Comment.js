var mongoose = require('mongoose');

// Medieval India Discussion Comment Schema
var commentSchema = new mongoose.Schema({
  eventId: {
    type: String,
    required: [true, 'Event ID is required'],
    trim: true
  },
  name: {
    type: String,
    required: [true, 'Name is required'],
    minlength: [2, 'Name must contain at least 2 characters'],
    maxlength: [60, 'Name cannot exceed 60 characters'],
    trim: true
  },
  text: {
    type: String,
    required: [true, 'Comment text is required'],
    minlength: [3, 'Comment must contain at least 3 characters'],
    maxlength: [500, 'Comment cannot exceed 500 characters'],
    trim: true
  },
  likes: {
    type: Number,
    default: 0,
    min: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Comment', commentSchema);
