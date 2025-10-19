import { v2 as cloudinary } from 'cloudinary';
import Report from '../models/Report.js';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const uploadReport = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a file'
      });
    }

    // Upload to Cloudinary
    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'healthmate/reports',
      resource_type: 'auto',
      quality: 'auto:good',
    });

    // Create report in database
    const report = await Report.create({
      title: req.body.title || req.file.originalname,
      description: req.body.description || '',
      reportType: req.body.reportType || 'other',
      fileUrl: result.secure_url,
      cloudinaryId: result.public_id,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      fileType: req.file.mimetype,
      reportDate: req.body.reportDate || new Date(),
      hospital: req.body.hospital || '',
      doctor: req.body.doctor || '',
      priority: req.body.priority || 'normal',
      notes: req.body.notes || '',
      shareWithDoctor: req.body.shareWithDoctor === 'true',
      aiAnalysis: req.body.aiAnalysis !== 'false',
      uploadedBy: req.user._id
    });

    // Populate user data
    await report.populate('uploadedBy', 'name email');

    res.status(201).json({
      success: true,
      message: 'Report uploaded successfully',
      data: {
        report
      }
    });
  } catch (error) {
    console.error('Upload report error:', error);
    
    // Delete from Cloudinary if upload failed after Cloudinary upload
    if (req.file && error.name !== 'ValidationError') {
      try {
        await cloudinary.uploader.destroy(result.public_id);
      } catch (deleteError) {
        console.error('Error deleting from Cloudinary:', deleteError);
      }
    }

    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: messages.join(', ')
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error during report upload'
    });
  }
};

export const getReports = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const filter = { uploadedBy: req.user._id, isActive: true };
    
    // Add filters if provided
    if (req.query.reportType) {
      filter.reportType = req.query.reportType;
    }
    
    if (req.query.priority) {
      filter.priority = req.query.priority;
    }
    
    if (req.query.startDate && req.query.endDate) {
      filter.reportDate = {
        $gte: new Date(req.query.startDate),
        $lte: new Date(req.query.endDate)
      };
    }

    const reports = await Report.find(filter)
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Report.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        reports,
        pagination: {
          current: page,
          pages: totalPages,
          total,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching reports'
    });
  }
};

export const getReport = async (req, res) => {
  try {
    const report = await Report.findOne({
      _id: req.params.id,
      uploadedBy: req.user._id,
      isActive: true
    }).populate('uploadedBy', 'name email');

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    res.json({
      success: true,
      data: {
        report
      }
    });
  } catch (error) {
    console.error('Get report error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching report'
    });
  }
};

export const updateReport = async (req, res) => {
  try {
    const report = await Report.findOne({
      _id: req.params.id,
      uploadedBy: req.user._id,
      isActive: true
    });

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    const allowedUpdates = [
      'title', 'description', 'reportType', 'reportDate', 
      'hospital', 'doctor', 'priority', 'notes', 
      'shareWithDoctor', 'aiAnalysis'
    ];
    
    const updates = {};
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const updatedReport = await Report.findByIdAndUpdate(
      req.params.id,
      updates,
      {
        new: true,
        runValidators: true
      }
    ).populate('uploadedBy', 'name email');

    res.json({
      success: true,
      message: 'Report updated successfully',
      data: {
        report: updatedReport
      }
    });
  } catch (error) {
    console.error('Update report error:', error);
    
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: messages.join(', ')
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error while updating report'
    });
  }
};

export const deleteReport = async (req, res) => {
  try {
    const report = await Report.findOne({
      _id: req.params.id,
      uploadedBy: req.user._id,
      isActive: true
    });

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    // Soft delete by setting isActive to false
    report.isActive = false;
    await report.save();

    // Optionally delete from Cloudinary as well
    // await cloudinary.uploader.destroy(report.cloudinaryId);

    res.json({
      success: true,
      message: 'Report deleted successfully'
    });
  } catch (error) {
    console.error('Delete report error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting report'
    });
  }
};