import PatientService from "../Services/PatientService.js";
import { formatResponse } from "../Utils/responseHelper.js";

export const registerPatient = async (req, res, next) => {
  try {
    const { name, gender, age, cnic, mobileNumber, address, email, refDoctor, internalRemarks, patientRemarks, pin } = req.body;
    const performedBy = req.user?.empId || req.user?.id || 'system';

    // SERVER-SIDE VALIDATION
    if (!name || name.length < 2) return res.status(400).json({ message: 'Valid name is required' });
    if (!gender) return res.status(400).json({ message: 'Gender is required' });
    
    const parsedAge = parseInt(age);
    if (isNaN(parsedAge) || parsedAge < 0 || parsedAge > 120) {
      return res.status(400).json({ message: 'Valid age (0-120) is required' });
    }

    // 11 Digit Phone (e.g. 03xxxxxxxxx)
    if (!/^\d{11}$/.test(mobileNumber)) {
      return res.status(400).json({ message: 'Mobile number must be exactly 11 digits' });
    }

    // CNIC Regex (13 digits, optional hyphens)
    const cleanCNIC = cnic.replace(/-/g, '');
    if (!/^\d{13}$/.test(cleanCNIC)) {
      return res.status(400).json({ message: 'CNIC must be exactly 13 digits' });
    }

    // Check if the patient already exists by CNIC
    const existingPatient = await PatientService.searchPatient(cleanCNIC);
    if (existingPatient.length > 0 && existingPatient.some(p => p.cnic === cleanCNIC)) {
      return res.status(200).json({ 
        message: 'Patient already exists', 
        patient: formatResponse(existingPatient.find(p => p.cnic === cleanCNIC)) 
      });
    }

    const patient = await PatientService.createPatient({
      name, gender, age: parsedAge, cnic: cleanCNIC, mobileNumber, address, email, 
      refDoctor, internalRemarks, patientRemarks, pin,
    }, performedBy);

    res.status(201).json({ 
      message: 'Patient registered successfully', 
      patient: formatResponse(patient) 
    });
  } catch (error) {
    next(error);
  }
};

export const getPatientDetails = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const { patients, total } = await PatientService.getAllPatients(skip, limit);

    res.status(200).json({
      patientDetails: formatResponse(patients),
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      patientCount: total
    }); 
  } catch (error) {
    next(error);
  }
};

export const getPatientCount = async (req, res, next) => {
  try {
    const { total } = await PatientService.getAllPatients(0, 0);
    res.status(200).json({ patientCount: total });
  } catch (error) {
    next(error);
  }
};

export const updatePatient = async (req, res, next) => {
  try {
    const { id } = req.params;
    const performedBy = req.user?.empId || req.user?.id || 'system';

    const updatedPatient = await PatientService.updatePatient(id, req.body, performedBy);
    res.json(formatResponse(updatedPatient));
  } catch (error) {
    next(error);
  }
};

export const deletePatData = async (req, res, next) => {
  try {
    const performedBy = req.user?.empId || req.user?.id || 'system';
    await PatientService.deletePatient(req.params.id, performedBy);
    res.status(200).send("Patient data deleted successfully.");
  } catch (error) {
    next(error);
  }
};

export const searchPatient = async (req, res, next) => {
  try {
    const { query } = req.query;
    if (!query) return res.status(200).json([]);
    const patients = await PatientService.searchPatient(query);
    res.status(200).json(formatResponse(patients));
  } catch (error) {
    next(error);
  }
};
