import express from 'express';
import { addPhlebotomyReport, updateReport, getReportById } from '../Controllers/ReportController.js';
import { collectSample } from '../Controllers/TokenController.js';

const router = express.Router();

router.post('/collect-sample/:tokenId', collectSample);
router.post('/add-report', addPhlebotomyReport);
router.put('/update-report/:id', updateReport);
router.get('/:id', getReportById);

export default router;