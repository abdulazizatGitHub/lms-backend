import TestService from "../Services/TestService.js";
import { formatResponse } from "../Utils/responseHelper.js";

export const addTest = async (req, res, next) => {
  const { code, name, type, price, section, sampleType, sampleQuantity, unit, normalRange } = req.body;
  const performedBy = req.user?.empId || req.user?.id || 'system';
  
  try {
    const existingTest = await TestService.searchTest(code);
    if (existingTest.length > 0 && existingTest.some(t => t.code === code)) {
      return res.status(400).json({ success: false, message: 'Test already exists' });
    }

    const newTest = await TestService.createTest({
      code,
      name,
      type,
      price,
      section,
      sampleType,
      sampleQuantity,
      unit,
      maleFrom: normalRange?.male?.from,
      maleTo: normalRange?.male?.to,
      femaleFrom: normalRange?.female?.from,
      femaleTo: normalRange?.female?.to,
    }, performedBy);

    res.status(201).json({ 
      success: true, 
      message: 'Test added successfully', 
      data: formatResponse(newTest) 
    });
  } catch (error) {
    next(error);
  }
};

export const getAllTests = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 1000;
    const skip = (page - 1) * limit;

    const { tests } = await TestService.getAllTests(skip, limit);
    
    const reconstructed = tests.map(t => {
      const formatted = formatResponse(t);
      formatted.normalRange = {
        male: { from: Number(t.maleFrom || 0), to: Number(t.maleTo || 0) },
        female: { from: Number(t.femaleFrom || 0), to: Number(t.femaleTo || 0) }
      };
      return formatted;
    });

    res.status(200).json(reconstructed);
  } catch (error) {
    next(error);
  }
};

export const updateTest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const performedBy = req.user?.empId || req.user?.id || 'system';
    const { normalRange, ...otherData } = req.body;

    const updateData = { ...otherData };
    if (normalRange) {
      if (normalRange.male) {
        updateData.maleFrom = normalRange.male.from;
        updateData.maleTo = normalRange.male.to;
      }
      if (normalRange.female) {
        updateData.femaleFrom = normalRange.female.from;
        updateData.femaleTo = normalRange.female.to;
      }
    }

    const updatedTest = await TestService.updateTest(id, updateData, performedBy);
    res.status(200).json(formatResponse(updatedTest));
  } catch (error) {
    next(error);
  }
};

export const deleteTest = async (req, res, next) => {
  try {
    const performedBy = req.user?.empId || req.user?.id || 'system';
    await TestService.deleteTest(req.params.id, performedBy);
    res.status(200).json({ message: "Test deleted successfully" });
  } catch (error) {
    next(error);
  }
};
