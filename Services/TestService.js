import prisma from '../Config/prisma.js';
import AuditService from './AuditService.js';

class TestService {
  async createTest(data, performedBy) {
    const test = await prisma.test.create({
      data: {
        ...data,
        price: Number(data.price),
        maleFrom: Number(data.maleFrom || 0),
        maleTo: Number(data.maleTo || 0),
        femaleFrom: Number(data.femaleFrom || 0),
        femaleTo: Number(data.femaleTo || 0),
      },
      select: { id: true, name: true, code: true }
    });

    AuditService.log({
      userId: performedBy,
      action: 'CREATE_TEST',
      entityType: 'test',
      entityId: test.id,
      description: `Created new test definition: ${test.name} (${test.code})`
    });

    return test;
  }

  async getAllTests(skip = 0, take = 50) {
    const [tests, total] = await Promise.all([
      prisma.test.findMany({
        where: { isDeleted: false },
        skip,
        take,
        select: {
          id: true,
          code: true,
          name: true,
          type: true,
          price: true,
          section: true,
          sampleType: true,
          sampleQuantity: true,
          unit: true,
          maleFrom: true,
          maleTo: true,
          femaleFrom: true,
          femaleTo: true,
          createdAt: true
        },
        orderBy: { name: 'asc' }
      }),
      prisma.test.count({
        where: { isDeleted: false }
      })
    ]);
    return { tests, total };
  }

  async getTestById(id) {
    return await prisma.test.findFirst({ 
      where: { 
        id,
        isDeleted: false 
      },
      select: {
        id: true,
        code: true,
        name: true,
        type: true,
        price: true,
        section: true,
        sampleType: true,
        sampleQuantity: true,
        unit: true,
        maleFrom: true,
        maleTo: true,
        femaleFrom: true,
        femaleTo: true,
        createdAt: true
      }
    });
  }

  async updateTest(id, data, performedBy) {
    const test = await prisma.test.update({
      where: { id },
      data: {
        ...data,
        price: data.price ? Number(data.price) : undefined,
        maleFrom: data.maleFrom ? Number(data.maleFrom) : undefined,
        maleTo: data.maleTo ? Number(data.maleTo) : undefined,
        femaleFrom: data.femaleFrom ? Number(data.femaleFrom) : undefined,
        femaleTo: data.femaleTo ? Number(data.femaleTo) : undefined,
      },
      select: { id: true, name: true, code: true }
    });

    AuditService.log({
      userId: performedBy,
      action: 'UPDATE_TEST',
      entityType: 'test',
      entityId: test.id,
      description: `Updated test definition: ${test.name}`
    });

    return test;
  }

  async deleteTest(id, performedBy) {
    const test = await prisma.test.update({ 
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      },
      select: { id: true, name: true, code: true }
    });

    AuditService.log({
      userId: performedBy,
      action: 'DELETE_TEST',
      entityType: 'test',
      entityId: test.id,
      description: `Soft-deleted test definition: ${test.name} (${test.code})`
    });

    return test;
  }

  async searchTest(query) {
    return await prisma.test.findMany({
      where: {
        isDeleted: false,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { code: { contains: query, mode: 'insensitive' } },
          { type: { contains: query, mode: 'insensitive' } }
        ]
      },
      take: 20,
      select: {
        id: true,
        code: true,
        name: true,
        price: true
      }
    });
  }
}

export default new TestService();
