import express from 'express';
import { addTest, getAllTests, updateTest, deleteTest } from '../Controllers/TestController.js';
import { getTestReportDetails, getAllTestReportDetails } from '../Controllers/ReportController.js';

const router = express.Router();

router.post('/add-test', addTest);
router.get('/view-test-details', getAllTests);
router.get('/get-reports', getTestReportDetails);
router.get('/get-all-reports', getAllTestReportDetails);

// Add missing update/delete if helpful
router.put('/update-test/:id', updateTest);
router.delete('/delete-test/:id', deleteTest);

export default router;
