import prisma from '../Config/prisma.js';
import AuditService from './AuditService.js';

class PatientService {
  /**
   * Enterprise Patient Creation with Audit Logging
   */
  async createPatient(data, performedBy) {
    const patient = await prisma.patient.create({
      data: {
        ...data,
        age: data.age ? parseInt(data.age) : undefined,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      },
      select: {
        id: true,
        name: true,
        pin: true,
        cnic: true,
        createdAt: true
      }
    });

    // Async Audit Log
    AuditService.log({
      userId: performedBy,
      action: 'CREATE_PATIENT',
      entityType: 'patient',
      entityId: patient.id,
      description: `Registered new patient: ${patient.name} (${patient.pin})`
    });

    return patient;
  }

  /**
   * Optimized Retrieval with Mandatory Soft-Delete Filtering and Pagination
   */
  async getAllPatients(skip = 0, take = 10) {
    const [patients, total] = await Promise.all([
      prisma.patient.findMany({
        where: { isDeleted: false },
        skip,
        take,
        select: {
          id: true,
          name: true,
          gender: true,
          age: true,
          cnic: true,
          mobileNumber: true,
          pin: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.patient.count({
        where: { isDeleted: false }
      })
    ]);
    return { patients, total };
  }

  async getPatientById(id) {
    return await prisma.patient.findUnique({
      where: { 
        id,
        isDeleted: false 
      },
      select: {
        id: true,
        name: true,
        gender: true,
        age: true,
        cnic: true,
        mobileNumber: true,
        address: true,
        email: true,
        refDoctor: true,
        internalRemarks: true,
        patientRemarks: true,
        pin: true,
        createdAt: true,
        tokens: {
          where: { isDeleted: false },
          select: {
            id: true,
            tokenNumber: true,
            grandTotal: true,
            status: true,
            createdAt: true
          }
        }
      }
    });
  }

  async updatePatient(id, data, performedBy) {
    const patient = await prisma.patient.update({
      where: { id },
      data: {
        ...data,
        age: data.age ? parseInt(data.age) : undefined,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      },
      select: { id: true, name: true, pin: true }
    });

    AuditService.log({
      userId: performedBy,
      action: 'UPDATE_PATIENT',
      entityType: 'patient',
      entityId: patient.id,
      description: `Updated patient details: ${patient.name}`
    });

    return patient;
  }

  /**
   * Enterprise Soft Delete
   */
  async deletePatient(id, performedBy) {
    const patient = await prisma.patient.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      },
      select: { id: true, name: true }
    });

    AuditService.log({
      userId: performedBy,
      action: 'DELETE_PATIENT',
      entityType: 'patient',
      entityId: patient.id,
      description: `Soft-deleted patient record: ${patient.name}`
    });

    return patient;
  }

  async searchPatient(query) {
    return await prisma.patient.findMany({
      where: {
        isDeleted: false,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { cnic: { contains: query } },
          { mobileNumber: { contains: query } },
          { pin: { contains: query } }
        ]
      },
      take: 20, // Reasonable cap for search
      select: {
        id: true,
        name: true,
        pin: true,
        cnic: true,
        mobileNumber: true
      }
    });
  }
}

export default new PatientService();
