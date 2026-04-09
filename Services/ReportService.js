import prisma from '../Config/prisma.js';
import AuditService from './AuditService.js';
import TokenService from './TokenService.js';

class ReportService {
  async createReport(data, performedBy) {
    const { tokenId, results, ...reportData } = data;

    const report = await prisma.$transaction(async (tx) => {
      const newReport = await tx.report.create({
        data: {
          ...reportData,
          tokenId,
          status: 'draft',
          results: {
            create: results.map(r => ({
              testId: r.testId,
              result: Number(r.result),
              status: r.status
            }))
          }
        },
        include: {
          token: {
            select: { tokenNumber: true }
          }
        }
      });

      await tx.token.update({
        where: { id: tokenId },
        data: { status: 'reporting' }
      });

      return newReport;
    });

    AuditService.log({
      userId: performedBy,
      action: 'CREATE_REPORT',
      entityType: 'report',
      entityId: report.id,
      description: `Generated lab report for token: ${report.token.tokenNumber}`
    });

    return report;
  }

  async getAllReports(status, skip = 0, take = 20) {
    const where = { isDeleted: false };
    if (status) where.status = status;

    const [reports, total] = await Promise.all([
      prisma.report.findMany({
        where,
        skip,
        take,
        select: {
          id: true,
          tokenId: true,
          remarks: true,
          generatedBy: true,
          status: true,
          createdAt: true,
          token: {
            select: {
              id: true,
              tokenNumber: true,
              patient: {
                select: { name: true, pin: true, age: true }
              }
            }
          },
          results: {
            select: {
              id: true,
              testId: true,
              result: true,
              status: true,
              test: {
                select: { name: true, code: true, unit: true }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.report.count({ where })
    ]);
    return { reports, total };
  }

  async updateReport(id, data, performedBy) {
    const { results, ...reportData } = data;

    const report = await prisma.$transaction(async (tx) => {
      const updatedReport = await tx.report.update({
        where: { id },
        data: reportData,
        include: { token: { select: { tokenNumber: true } } }
      });

      if (results && results.length > 0) {
        await tx.reportResult.deleteMany({ where: { reportId: id } });
        await tx.reportResult.createMany({
          data: results.map(r => ({
            reportId: id,
            testId: r.testId,
            result: Number(r.result),
            status: r.status
          }))
        });
      }

      if (reportData.status === 'finalized') {
        await TokenService.checkAndSetCompleted(updatedReport.tokenId, performedBy);
      }

      return updatedReport;
    });

    AuditService.log({
      userId: performedBy,
      action: 'UPDATE_REPORT',
      entityType: 'report',
      entityId: report.id,
      description: `Modified lab report for token: ${report.token.tokenNumber}`
    });

    return report;
  }

  async getReportById(id) {
    return await prisma.report.findFirst({
      where: { 
        id,
        isDeleted: false 
      },
      select: {
        id: true,
        tokenId: true,
        remarks: true,
        generatedBy: true,
        status: true,
        createdAt: true,
        results: {
          select: {
            id: true,
            result: true,
            status: true,
            test: {
              select: { id: true, name: true, code: true, unit: true, maleFrom: true, maleTo: true, femaleFrom: true, femaleTo: true }
            }
          }
        },
        token: {
          select: {
            id: true,
            tokenNumber: true,
            patient: {
              select: { id: true, name: true, pin: true, gender: true, age: true, dateOfBirth: true }
            }
          }
        }
      }
    });
  }

  async deleteReport(id, performedBy) {
    const report = await prisma.report.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      },
      include: { token: { select: { tokenNumber: true } } }
    });

    AuditService.log({
      userId: performedBy,
      action: 'DELETE_REPORT',
      entityType: 'report',
      entityId: report.id,
      description: `Soft-deleted lab report for token: ${report.token.tokenNumber}`
    });

    return report;
  }
}

export default new ReportService();
