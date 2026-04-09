import express from 'express';
import { getDashboardSummary } from '../Controllers/TokenController.js';

const router = express.Router();

// Dashboard summary: counts + revenue + chart data — aggregated server-side
router.get('/dashboard/summary', getDashboardSummary);

export default router;
