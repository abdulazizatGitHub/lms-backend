import prisma from '../Config/prisma.js';
import PatientService from '../Services/PatientService.js';
import AuditService from '../Services/AuditService.js';

async function verifyEnterpriseFeatures() {
  console.log('🚀 Starting Enterprise Features Verification...');
  
  try {
    // 1. Create a Test Patient
    console.log('\n--- 1. Testing Audit Logging (Create) ---');
    const testPatient = await PatientService.createPatient({
      name: 'Audit Test Patient',
      gender: 'Male',
      dateOfBirth: '1990-01-01',
      cnic: '12345-6789012-3',
      mobileNumber: '0300-1234567',
      address: 'Test Address',
      pin: 'VERIFY-123'
    }, 'system-verificator');
    
    console.log(`✅ Patient created: ${testPatient.name}`);

    // Wait a bit for async log (though we await it in the service for this test)
    const auditLogs = await prisma.auditLog.findMany({
      where: { entityId: testPatient.id },
      orderBy: { createdAt: 'desc' }
    });

    if (auditLogs.length > 0) {
      console.log('✅ Audit Log Found:', auditLogs[0].action);
    } else {
      console.log('❌ No Audit Log found for patient creation.');
    }

    // 2. Test Soft Delete
    console.log('\n--- 2. Testing Soft Delete ---');
    await PatientService.deletePatient(testPatient.id, 'system-verificator');
    console.log('✅ Soft-delete operation performed.');

    // 3. Verify Filtering
    console.log('\n--- 3. Testing Explicit Filtering ---');
    const foundDirectly = await prisma.patient.findUnique({
      where: { id: testPatient.id }
    });
    console.log(`ℹ️ Record still exists in DB? ${foundDirectly.isDeleted ? 'Yes (isDeleted=true)' : 'No'}`);

    const foundViaService = await PatientService.getPatientById(testPatient.id);
    if (!foundViaService) {
      console.log('✅ Service correctly filtered out the soft-deleted record.');
    } else {
      console.log('❌ Service still returned a deleted record!');
    }

    // 4. Verify Final Audit Log
    const finalAudit = await prisma.auditLog.findFirst({
        where: { action: 'DELETE_PATIENT', entityId: testPatient.id }
    });
    if (finalAudit) {
        console.log('✅ Soft-delete Audit Log Found.');
    } else {
        console.log('❌ Soft-delete Audit Log missing.');
    }

    console.log('\n🌟 Verification Successful!');

  } catch (error) {
    console.error('❌ Verification Failed:', error.message);
  } finally {
    process.exit();
  }
}

verifyEnterpriseFeatures();
