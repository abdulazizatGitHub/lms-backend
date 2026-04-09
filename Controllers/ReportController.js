import ReportService from "../Services/ReportService.js";
import { formatResponse } from "../Utils/responseHelper.js";

export const addPhlebotomyReport = async (req, res, next) => {
  try {
    const { tokenId, report, remarks, generatedBy } = req.body;
    const performedBy = req.user?.empId || req.user?.id || 'system';
    
    await ReportService.createReport({
      tokenId,
      results: report,
      remarks,
      generatedBy,
    }, performedBy);

    res.status(201).json({ message: true });
  } catch (error) {
    next(error);
  }
};

export const updateReport = async (req, res, next) => {
  try {
    const reportId = req.params.id;
    const { report, remarks, generatedBy } = req.body;
    const performedBy = req.user?.empId || req.user?.id || 'system';

    const updatedReport = await ReportService.updateReport(reportId, {
      results: report,
      remarks,
      generatedBy
    }, performedBy);

    res.status(200).json({ 
      message: 'Report updated successfully', 
      report: formatResponse(updatedReport) 
    });
  } catch (error) {
    next(error);
  }
};

export const getTestReportDetails = async (req, res, next) => {
  console.log(`[REPORT] Fetching finalized report details...`);
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const { reports } = await ReportService.getAllReports('finalized', skip, limit);
    
    const reconstructed = reports.map(r => {
      const formatted = formatResponse(r);
      formatted.report = r.results.map(res => formatResponse(res));
      delete formatted.results;
      return formatted;
    });

    if (reconstructed.length > 0) {
      res.status(200).json(reconstructed);
    } else {
      res.status(200).json([]);
    }
  } catch (error) {
    next(error);
  }
};

export const getAllTestReportDetails = async (req, res, next) => {
  console.log(`[REPORT] Searching/Fetching all report details...`);
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const { reports } = await ReportService.getAllReports(null, skip, limit);
    
    const reconstructed = reports.map(r => {
      const formatted = formatResponse(r);
      formatted.report = r.results.map(res => formatResponse(res));
      delete formatted.results;
      return formatted;
    });

    if (reconstructed.length > 0) {
      res.status(200).json(reconstructed);
    } else {
      res.status(200).json([]);
    }
  } catch (error) {
    next(error);
  }
};

export const getReportById = async (req, res, next) => {
    try {
        const report = await ReportService.getReportById(req.params.id);
        if (!report) return res.status(404).json({ message: "Report not found" });

        // Autonomous Status Trigger: Delivered
        if (req.user?.role === 'Receptionist' && report.status === 'finalized') {
            await TokenService.updateTokenStatus(report.tokenId, 'delivered', req.user.empId || req.user.id);
        }
        
        // Autonomous Status Trigger: In Process (when Phlebotomy starts viewing/working)
        if (req.user?.role === 'Phlebotomy' && report.token?.status === 'sample_collected') {
            await TokenService.updateTokenStatus(report.tokenId, 'in_process', req.user.empId || req.user.id);
        }

        res.status(200).json(formatResponse(report));
    } catch (error) {
        next(error);
    }
}

export const deleteReport = async (req, res, next) => {
  try {
    const reportId = req.params.id;
    const performedBy = req.user?.empId || req.user?.id || 'system';

    await ReportService.deleteReport(reportId, performedBy);

    res.status(200).json({ message: "Report deleted successfully" });
  } catch (error) {
    next(error);
  }
};
