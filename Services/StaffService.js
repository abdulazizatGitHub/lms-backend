import prisma from '../Config/prisma.js';
import AuditService from './AuditService.js';

class StaffService {
  calculateAge(dateOfBirth) {
    if (!dateOfBirth) return null;
    const dob = new Date(dateOfBirth);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  }

  async createStaff(data, performedBy) {
    const staff = await prisma.staff.create({
      data: {
        ...data,
        dateOfBirth: new Date(data.dateOfBirth),
      },
      select: {
        id: true,
        name: true,
        empId: true,
        role: true,
        createdAt: true
      }
    });

    AuditService.log({
      userId: performedBy,
      action: 'CREATE_STAFF',
      entityType: 'staff',
      entityId: staff.id,
      description: `Created new staff member: ${staff.name} (${staff.empId})`
    });

    return staff;
  }

  async findStaffByCredentials(username) {
    return await prisma.staff.findFirst({
      where: {
        isDeleted: false,
        OR: [
          { email: { equals: username, mode: 'insensitive' } },
          { empId: { equals: username, mode: 'insensitive' } }
        ]
      },
      select: {
        id: true,
        name: true,
        empId: true,
        role: true,
        password: true,
        forcePasswordChange: true,
        createdAt: true
      }
    });
  }

  async findExistingStaff(contactNumber, cnic, email) {
    return await prisma.staff.findFirst({
      where: {
        isDeleted: false,
        OR: [
          { contactNumber },
          { cnic },
          { email }
        ]
      }
    });
  }

  async getAllStaff(skip = 0, take = 10) {
    const [staff, total] = await Promise.all([
      prisma.staff.findMany({
        where: { isDeleted: false },
        skip,
        take,
        select: {
          id: true,
          name: true,
          fatherName: true,
          gender: true,
          dateOfBirth: true,
          role: true,
          shift: true,
          contactNumber: true,
          cnic: true,
          email: true,
          empId: true,
          imageUrl: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.staff.count({
        where: { isDeleted: false }
      })
    ]);

    return { 
      staff: staff.map(s => ({ ...s, age: this.calculateAge(s.dateOfBirth) })), 
      total 
    };
  }

  async getStaffById(id) {
    const staff = await prisma.staff.findFirst({ 
      where: { 
        id,
        isDeleted: false 
      },
      select: {
        id: true,
        name: true,
        fatherName: true,
        gender: true,
        dateOfBirth: true,
        role: true,
        shift: true,
        contactNumber: true,
        cnic: true,
        address: true,
        email: true,
        imageUrl: true,
        imagePublicId: true,
        empId: true,
        forcePasswordChange: true,
        createdAt: true
      }
    });
    
    if (staff) {
      staff.age = this.calculateAge(staff.dateOfBirth);
    }
    return staff;
  }

  async updateStaff(id, data, performedBy) {
    const staff = await prisma.staff.update({
      where: { id },
      data: {
        ...data,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      },
      select: { id: true, name: true, empId: true }
    });

    AuditService.log({
      userId: performedBy,
      action: 'UPDATE_STAFF',
      entityType: 'staff',
      entityId: staff.id,
      description: `Updated staff details: ${staff.name}`
    });

    return staff;
  }

  async deleteStaff(id, performedBy) {
    const staff = await prisma.staff.update({ 
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      },
      select: { id: true, name: true, empId: true }
    });

    AuditService.log({
      userId: performedBy,
      action: 'DELETE_STAFF',
      entityType: 'staff',
      entityId: staff.id,
      description: `Soft-deleted staff member: ${staff.name} (${staff.empId})`
    });

    return staff;
  }

  async getStaffByRole(role) {
    const staff = await prisma.staff.findMany({
      where: {
        role,
        isDeleted: false
      },
      select: {
        id: true,
        name: true,
        empId: true,
        dateOfBirth: true,
        createdAt: true
      }
    });
    return staff.map(s => ({ ...s, age: this.calculateAge(s.dateOfBirth) }));
  }
}

export default new StaffService();
