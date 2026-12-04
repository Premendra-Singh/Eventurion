var mongoose = require('mongoose');

// Ancient India Study Note Schema
var studyNoteSchema = new mongoose.Schema({
  eventId: {
    type: String,
    required: [true, 'Event ID is required'],
    trim: true
  },
  text: {
    type: String,
    required: [true, 'Note text is required'],
    minlength: [3, 'Note must contain at least 3 characters'],
    maxlength: [500, 'Note cannot exceed 500 characters'],
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('StudyNote', studyNoteSchema);
