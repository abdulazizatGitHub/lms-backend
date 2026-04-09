import prisma from '../Config/prisma.js';
import AuditService from './AuditService.js';

class TokenService {
  async createToken(data, performedBy) {
    const { tests, ...tokenData } = data;
    
    const token = await prisma.$transaction(async (tx) => {
      const newToken = await tx.token.create({
        data: {
          ...tokenData,
          grandTotal: Number(tokenData.grandTotal),
          status: 'registered',
          tokenTests: {
            create: tests.map(t => ({
              testId: t.testId,
              priceAtSale: Number(t.priceAtSale),
              status: 'pending'
            }))
          }
        },
        include: {
          patient: {
            select: { name: true, pin: true }
          }
        }
      });
      return newToken;
    });

    AuditService.log({
      userId: performedBy,
      action: 'CREATE_TOKEN',
      entityType: 'token',
      entityId: token.id,
      description: `Generated new visit token: ${token.tokenNumber} for ${token.patient.name}`
    });

    return token;
  }

  async getAllTokens(skip = 0, take = 10) {
    const [tokens, total] = await Promise.all([
      prisma.token.findMany({
        where: { isDeleted: false },
        skip,
        take,
        select: {
          id: true,
          tokenNumber: true,
          patientId: true,
          grandTotal: true,
          generatedBy: true,
          status: true,
          remark: true,
          createdAt: true,
          patient: {
            select: {
              id: true,
              name: true,
              pin: true
            }
          },
          tokenTests: {
            select: {
              id: true,
              testId: true,
              priceAtSale: true,
              status: true,
              test: {
                select: {
                  id: true,
                  name: true,
                  code: true
                }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.token.count({
        where: { isDeleted: false }
      })
    ]);
    return { tokens, total };
  }

  async getTokenById(id) {
    return await prisma.token.findFirst({
      where: { 
        id,
        isDeleted: false 
      },
      select: {
        id: true,
        tokenNumber: true,
        grandTotal: true,
        status: true,
        remark: true,
        createdAt: true,
        patient: {
          select: { id: true, name: true, pin: true, cnic: true }
        },
        tokenTests: {
          select: {
            id: true,
            status: true,
            priceAtSale: true,
            test: {
              select: { id: true, name: true, code: true, unit: true }
            }
          }
        }
      }
    });
  }

  async updateTokenStatus(id, status, performedBy) {
    const token = await prisma.token.update({
      where: { id },
      data: { status },
      select: { id: true, tokenNumber: true, status: true }
    });

    AuditService.log({
      userId: performedBy,
      action: 'UPDATE_TOKEN_STATUS',
      entityType: 'token',
      entityId: token.id,
      description: `Updated status of token ${token.tokenNumber} to ${status}`
    });

    return token;
  }

  async collectSample(id, performedBy) {
    return await this.updateTokenStatus(id, 'sample_collected', performedBy);
  }

  async checkAndSetCompleted(tokenId, performedBy) {
    const token = await prisma.token.findUnique({
      where: { id: tokenId },
      include: { 
        reports: {
          select: { status: true }
        }
      }
    });

    if (token && token.reports.every(r => r.status === 'finalized')) {
      await this.updateTokenStatus(tokenId, 'completed', performedBy);
    }
  }

  async deleteToken(id, performedBy) {
    const token = await prisma.token.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      },
      select: { id: true, tokenNumber: true }
    });

    AuditService.log({
      userId: performedBy,
      action: 'DELETE_TOKEN',
      entityType: 'token',
      entityId: token.id,
      description: `Soft-deleted visit token: ${token.tokenNumber}`
    });

    return token;
  }

  async getSalesStats(user, date) {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const stats = await prisma.token.aggregate({
      where: {
        isDeleted: false,
        generatedBy: user,
        createdAt: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      _count: {
        id: true
      },
      _sum: {
        grandTotal: true
      }
    });

    return {
      totalTokens: stats._count.id || 0,
      totalAmount: Number(stats._sum.grandTotal || 0)
    };
  }

  async addSalesRecord(data, performedBy) {
    const sale = await prisma.sale.create({
      data: {
        ...data,
        date: new Date(data.date),
        totalAmount: Number(data.totalAmount),
      }
    });

    AuditService.log({
      userId: performedBy,
      action: 'RECORD_SALE',
      entityType: 'sale',
      entityId: sale.id,
      description: `Recorded daily sale closing: ${sale.closingNumber}`
    });

    return sale;
  }

  async findSalesByClosingNumber(closingNumber) {
    return await prisma.sale.findFirst({
      where: { closingNumber }
    });
  }

  async getDashboardSummary() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth   = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const startOfDay   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfDay     = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const [testCount, patientCount, tokenCount, monthlyRevenue, monthTokens, todayTokens] = await Promise.all([
      prisma.test.count({ where: { isDeleted: false } }),
      prisma.patient.count({ where: { isDeleted: false } }),
      prisma.token.count({ where: { isDeleted: false } }),
      prisma.token.aggregate({
        where: { isDeleted: false, createdAt: { gte: startOfMonth, lte: endOfMonth } },
        _sum: { grandTotal: true },
      }),
      // Minimal fields for monthly chart: only date + amount, no joins
      prisma.token.findMany({
        where: { isDeleted: false, createdAt: { gte: startOfMonth, lte: endOfMonth } },
        select: { createdAt: true, grandTotal: true },
        orderBy: { createdAt: 'asc' },
      }),
      // Minimal fields for daily chart: only date + amount, no joins
      prisma.token.findMany({
        where: { isDeleted: false, createdAt: { gte: startOfDay, lte: endOfDay } },
        select: { createdAt: true, grandTotal: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    // Group monthly tokens by day-of-month → { dateOfMonth, sales }
    const monthlySales = monthTokens.reduce((acc, t) => {
      const day = new Date(t.createdAt).getDate();
      const existing = acc.find(r => r.dateOfMonth === day);
      const amount = Number(t.grandTotal || 0);
      if (existing) existing.sales += amount;
      else acc.push({ dateOfMonth: day, sales: amount });
      return acc;
    }, []);

    // Group today's tokens by hour → { timeOfDay, sales }
    const dailySales = todayTokens.reduce((acc, t) => {
      const hour = new Date(t.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
      const existing = acc.find(r => r.timeOfDay === hour);
      const amount = Number(t.grandTotal || 0);
      if (existing) existing.sales += amount;
      else acc.push({ timeOfDay: hour, sales: amount });
      return acc;
    }, []);

    return {
      testCount,
      patientCount,
      tokenCount,
      monthlyRevenue: Number(monthlyRevenue._sum.grandTotal || 0),
      dailySales,
      monthlySales,
    };
  }
}

export default new TokenService();
