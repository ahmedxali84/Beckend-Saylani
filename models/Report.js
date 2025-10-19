import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Report title is required'],
    trim: true,
    maxlength: [100, 'Title cannot be more than 100 characters']
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot be more than 500 characters'],
    default: ''
  },
  reportType: {
    type: String,
    required: [true, 'Report type is required'],
    enum: [
      'blood_test',
      'mri',
      'xray',
      'ct_scan',
      'ultrasound',
      'ecg',
      'biopsy',
      'urine_test',
      'other'
    ]
  },
  fileUrl: {
    type: String,
    required: [true, 'File URL is required']
  },
  cloudinaryId: {
    type: String,
    required: [true, 'Cloudinary ID is required']
  },
  fileName: {
    type: String,
    required: [true, 'File name is required']
  },
  fileSize: {
    type: Number,
    required: [true, 'File size is required']
  },
  fileType: {
    type: String,
    required: [true, 'File type is required']
  },
  reportDate: {
    type: Date,
    required: [true, 'Report date is required']
  },
  hospital: {
    type: String,
    default: ''
  },
  doctor: {
    type: String,
    default: ''
  },
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'critical'],
    default: 'normal'
  },
  notes: {
    type: String,
    default: '',
    maxlength: [1000, 'Notes cannot be more than 1000 characters']
  },
  shareWithDoctor: {
    type: Boolean,
    default: false
  },
  aiAnalysis: {
    type: Boolean,
    default: true
  },
  aiInsights: {
    summary: String,
    keyFindings: [String],
    recommendations: [String],
    riskLevel: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'low'
    },
    analyzedAt: Date
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for better query performance
reportSchema.index({ uploadedBy: 1, createdAt: -1 });
reportSchema.index({ reportType: 1 });
reportSchema.index({ reportDate: -1 });

export default mongoose.model('Report', reportSchema);