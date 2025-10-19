import express from 'express';
import { analyzeReport, getReportAnalysis } from '../controllers/geminiController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/analyze', protect, analyzeReport);
router.get('/analysis/:reportId', protect, getReportAnalysis);

export default router;