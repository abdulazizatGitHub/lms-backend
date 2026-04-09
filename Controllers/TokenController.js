import TokenService from "../Services/TokenService.js";
import { formatResponse } from "../Utils/responseHelper.js";

export const saveToken = async (req, res, next) => {
  try {
    const {
      tokenNumber,
      patientId,
      tests,
      grandTotal,
      generatedBy,
      state,
      remark,
    } = req.body;
    const performedBy = req.user?.empId || req.user?.id || 'system';

    const savedToken = await TokenService.createToken({
      tokenNumber,
      patientId,
      tests,
      grandTotal,
      generatedBy,
      status: state || 'registered',
      remark,
    }, performedBy);

    res.status(201).json({ 
      message: "Token saved successfully", 
      token: formatResponse(savedToken) 
    });
  } catch (error) {
    next(error);
  }
};

export const getGeneratedToken = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const { tokens, total } = await TokenService.getAllTokens(skip, limit);

    const formattedTokens = tokens.map(t => {
      const formatted = formatResponse(t);
      formatted.tests = t.tokenTests.map(tt => ({
        ...formatResponse(tt),
        testId: formatResponse(tt.test)
      }));
      delete formatted.tokenTests;
      return formatted;
    });

    res.status(200).json({
      generatedTokens: formattedTokens,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      totalCount: total
    });
  } catch (error) {
    next(error);
  }
};

export const updateToken = async (req, res, next) => {
  try {
    const tokenId = req.params.id;
    const { status } = req.body;
    const performedBy = req.user?.empId || req.user?.id || 'system';

    const updatedToken = await TokenService.updateTokenStatus(tokenId, status, performedBy);

    res.status(200).json({ 
      message: "Token updated successfully", 
      token: formatResponse(updatedToken) 
    });
  } catch (error) {
    next(error);
  }
};

export const collectSample = async (req, res, next) => {
  try {
    const { tokenId } = req.params;
    const performedBy = req.user?.empId || req.user?.id || 'system';
    
    const token = await TokenService.collectSample(tokenId, performedBy);
    res.status(200).json(token);
  } catch (error) {
    next(error);
  }
};

export const deleteToken = async (req, res, next) => {
  try {
    const tokenId = req.params.id;
    const performedBy = req.user?.empId || req.user?.id || 'system';

    await TokenService.deleteToken(tokenId, performedBy);

    res.status(200).json({ message: "Token deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const getSales = async (req, res, next) => {
  try {
    const { user, date } = req.query;

    const stats = await TokenService.getSalesStats(user, date);

    if (stats.totalTokens === 0) {
      return res.status(404).json({ message: "No sales data found for the given date and user." });
    }

    res.status(200).json(stats);
  } catch (error) {
    next(error);
  }
};

export const addSalesData = async (req, res, next) => {
  try {
    const { user, date, closingNumber, totalTokens, totalAmount, remarks } = req.body;
    const performedBy = req.user?.empId || req.user?.id || 'system';

    const existingSales = await TokenService.findSalesByClosingNumber(closingNumber);
    if (existingSales) {
      return res.status(400).json({ message: "Data already saved!" });
    }

    await TokenService.addSalesRecord({
      user,
      date,
      closingNumber,
      totalTokens,
      totalAmount,
      remarks
    }, performedBy);

    res.status(201).json({ message: true });
  } catch (error) {
    next(error);
  }
};

export const getDashboardSummary = async (_req, res, next) => {
  try {
    const summary = await TokenService.getDashboardSummary();
    res.status(200).json(summary);
  } catch (error) {
    next(error);
  }
};
