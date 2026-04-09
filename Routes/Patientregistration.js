import express from 'express';
import { registerPatient, getPatientCount, getPatientDetails, searchPatient } from '../Controllers/PatientController.js';

const router = express.Router();

router.post('/register-patient', registerPatient);
router.get('/patient-count', getPatientCount);
router.get('/view-patient-detail', getPatientDetails);
router.get('/search', searchPatient);

export default router;
