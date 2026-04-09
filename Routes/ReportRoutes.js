import express from 'express';
import { getTestReportDetails, getAllTestReportDetails } from '../Controllers/ReportController.js';

const router = express.Router();

// Routes for receptionist viewing reports
router.get('/view_test_report', getTestReportDetails);
router.get('/search_test_report', getAllTestReportDetails);

export default router;
