import express from 'express';
import multer from 'multer';
import { deleteStaffData, getStaffDetais, staffRegistration , updateStaff, changePassword, resetStaffPassword } from '../Controllers/StaffController.js';
import { getPatientDetails, deletePatData, updatePatient } from '../Controllers/PatientController.js';

const router = express.Router();

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, './Images/');
      },
    filename:function (req ,file, cb){
        cb(null , Date.now() + '-' + file.originalname);
    },
});

const upload= multer({
    storage : storage,
    limits: {
        fieldSize: 1024 * 1024 * 100,
    },
});

// router.post('/login', adminLogin);
router.post("/staff_registration", upload.single("image"), staffRegistration);
router.get('/view-staff-record', getStaffDetais);
router.get('/view-patient-detail', getPatientDetails);
router.put('/Change-password', changePassword);


router.delete("/staffDel/:id", deleteStaffData);
router.delete("/patDel/:id", deletePatData);

router.put('/staffDel/:id',updateStaff);
router.put('/staff/reset-password/:id', resetStaffPassword);
router.put('/patDel/:id',updatePatient);

export default router;