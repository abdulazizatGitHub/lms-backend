import mongoose from 'mongoose';
import { PrismaClient } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// ── Environment Setup ──
dotenv.config();
const MONGO_URI = process.env.MONGODB_URL || 'mongodb://localhost:27017/lab_db';
const DATABASE_URL = process.env.DATABASE_URL;
const DRY_RUN = process.argv.includes('--dry-run');
const RESET = process.argv.includes('--reset');

const prisma = new PrismaClient();

// ── Logging Setup ──
const LOG_DIR = path.join(process.cwd(), 'logs');
if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR);

const errorFile = fs.createWriteStream(path.join(LOG_DIR, 'errors.log'), { flags: 'a' });
const successFile = fs.createWriteStream(path.join(LOG_DIR, 'success.log'), { flags: 'a' });
const summaryFile = fs.createWriteStream(path.join(LOG_DIR, 'summary.log'), { flags: 'a' });

function logError(msg, details = '') {
  const line = `[${new Date().toISOString()}] ERROR: ${msg} ${details}\n`;
  errorFile.write(line);
  console.error(line);
}

function logSuccess(msg) {
  const line = `[${new Date().toISOString()}] SUCCESS: ${msg}\n`;
  successFile.write(line);
}

function logSummary(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  summaryFile.write(line);
  console.log(line);
}

// ── ID Mapping Store ──
const idMap = {
  staff: new Map(),
  patient: new Map(),
  test: new Map(),
  token: new Map()
};

// ── Mongoose Models (Simple Definitions for Extraction) ──
const Staff = mongoose.model('Staff', new mongoose.Schema({}), 'staffs');
const Patient = mongoose.model('Patient', new mongoose.Schema({}), 'patients');
const Test = mongoose.model('Test', new mongoose.Schema({}), 'tests');
const Token = mongoose.model('Token', new mongoose.Schema({}), 'generatetokens');
const Report = mongoose.model('Report', new mongoose.Schema({}), 'reports');
const Sale = mongoose.model('Sale', new mongoose.Schema({}), 'sales');

// ── Migration Logic ──
async function migrate() {
  try {
    logSummary('🚀 Starting Migration to PostgreSQL...');
    if (DRY_RUN) logSummary('🧪 DRY RUN MODE ENABLED (No writes to PG)');
    
    // Connect to Mongo
    await mongoose.connect(MONGO_URI);
    logSummary('✅ Connected to MongoDB');

    // Connection Check for PG
    await prisma.$queryRaw`SELECT 1`;
    logSummary('✅ Connected to PostgreSQL');

    if (RESET && !DRY_RUN) {
      logSummary('🗑️ Resetting PostgreSQL database...');
      // Clean tables in order
      await prisma.reportResult.deleteMany();
      await prisma.report.deleteMany();
      await prisma.tokenTest.deleteMany();
      await prisma.token.deleteMany();
      await prisma.patient.deleteMany();
      await prisma.test.deleteMany();
      await prisma.staff.deleteMany();
      await prisma.sale.deleteMany();
      logSummary('✅ DB Reset complete.');
    }

    // 1. Staff Migration
    logSummary('--- Phase 1: Staff ---');
    const staffs = await Staff.find().lean();
    let staffCount = 0;
    for (const s of staffs) {
      const newId = uuidv4();
      idMap.staff.set(s._id.toString(), newId);
      
      if (!DRY_RUN) {
        await prisma.staff.create({
          data: {
            id: newId,
            name: s.name,
            fatherName: s.fatherName,
            gender: s.gender,
            dateOfBirth: new Date(s.dateOfBirth),
            role: s.role,
            shift: s.shift,
            contactNumber: s.contactNumber,
            cnic: s.cnic,
            address: s.address,
            email: s.email,
            imagePublicId: s.image?.public_id || 'default_public_id',
            imageUrl: s.image?.url || 'default_url',
            empId: s.empId,
            password: s.password, // Strict: Copy without rehashing
            forcePasswordChange: s.forcePasswordChange ?? true,
            resetCode: s.resetCode,
            createdAt: s.createdAt || new Date(),
            updatedAt: s.updatedAt || new Date()
          }
        });
      }
      staffCount++;
    }
    logSummary(`✅ Migrated ${staffCount} staff members.`);

    // 2. Patient Migration
    logSummary('--- Phase 2: Patient ---');
    const patients = await Patient.find().lean();
    let patientCount = 0;
    for (const p of patients) {
      const newId = uuidv4();
      idMap.patient.set(p._id.toString(), newId);
      
      if (!DRY_RUN) {
        await prisma.patient.create({
          data: {
            id: newId,
            name: p.name,
            gender: p.gender,
            dateOfBirth: new Date(p.dateOfBirth),
            cnic: p.cnic,
            mobileNumber: p.mobileNumber,
            address: p.address,
            email: p.email,
            refDoctor: p.refDoctor,
            internalRemarks: p.internalRemarks,
            patientRemarks: p.patientRemarks,
            pin: p.pin,
            createdAt: p.createdAt || new Date(),
            updatedAt: p.updatedAt || new Date()
          }
        });
      }
      patientCount++;
    }
    logSummary(`✅ Migrated ${patientCount} patients.`);

    // 3. Test Migration
    logSummary('--- Phase 3: Test ---');
    const tests = await Test.find().lean();
    let testCount = 0;
    for (const t of tests) {
      const newId = uuidv4();
      idMap.test.set(t._id.toString(), newId);
      
      if (!DRY_RUN) {
        await prisma.test.create({
          data: {
            id: newId,
            code: t.code,
            name: t.name,
            type: t.type,
            price: Number(t.price),
            section: t.section,
            sampleType: t.sampleType,
            sampleQuantity: t.sampleQuantity,
            unit: t.unit,
            maleFrom: Number(t.normalRange?.male?.from || 0),
            maleTo: Number(t.normalRange?.male?.to || 0),
            femaleFrom: Number(t.normalRange?.female?.from || 0),
            femaleTo: Number(t.normalRange?.female?.to || 0),
            createdAt: t.createdAt || new Date(),
            updatedAt: t.updatedAt || new Date()
          }
        });
      }
      testCount++;
    }
    logSummary(`✅ Migrated ${testCount} tests.`);

    // 4. Visit Bundle Migration (Token + TokenTests + Report + Results)
    logSummary('--- Phase 4: Token & Bundle Transaction ---');
    const tokens = await Token.find().lean();
    let bundleCount = 0;
    for (const tk of tokens) {
      const tokenId = uuidv4();
      idMap.token.set(tk._id.toString(), tokenId);
      
      // Look for linked reports
      const mongoReport = await Report.findOne({ tokenId: tk._id }).lean();
      
      const pgTests = (tk.tests || []).map(t => ({
        testId: idMap.test.get(t.testId.toString()),
        priceAtSale: Number(t.priceAtSale),
        status: 'pending' // Defaulting to pending if not in mongo
      })).filter(t => t.testId); // Clean unknown tests

      if (!DRY_RUN) {
        try {
          await prisma.$transaction(async (tx) => {
            // Create Token
            await tx.token.create({
              data: {
                id: tokenId,
                tokenNumber: tk.tokenNumber,
                patientId: idMap.patient.get(tk.patientId.toString()),
                grandTotal: Number(tk.grandTotal),
                generatedBy: tk.generatedBy,
                status: 'registered', // VisitStatus enum
                remark: tk.remark || '',
                createdAt: tk.createdAt || new Date(),
                updatedAt: tk.updatedAt || new Date()
              }
            });

            // Create TokenTests (Many-to-Many Rows)
            if (pgTests.length > 0) {
              await tx.tokenTest.createMany({
                data: pgTests.map(t => ({
                  id: uuidv4(),
                  tokenId,
                  testId: t.testId,
                  priceAtSale: t.priceAtSale,
                  status: 'pending'
                }))
              });
            }

            // Create Report if exists
            if (mongoReport) {
              const reportId = uuidv4();
              await tx.report.create({
                data: {
                  id: reportId,
                  tokenId,
                  remarks: mongoReport.remarks,
                  generatedBy: mongoReport.generatedBy,
                  status: 'draft',
                  createdAt: mongoReport.createdAt || new Date(),
                  updatedAt: mongoReport.updatedAt || new Date()
                }
              });

              // Create ReportResults if exist
              if (mongoReport.report && mongoReport.report.length > 0) {
                await tx.reportResult.createMany({
                  data: mongoReport.report.map(r => ({
                    id: uuidv4(),
                    reportId,
                    testId: idMap.test.get(r.testId.toString()),
                    result: Number(r.result),
                    status: r.status // e.g. "Normal", "Abnormal"
                  })).filter(r => r.testId)
                });
              }
            }
          });
        } catch (e) {
          logError(`Failed to migrate token ${tk.tokenNumber}`, e.message);
          continue;
        }
      }
      bundleCount++;
    }
    logSummary(`✅ Migrated ${bundleCount} visit bundles.`);

    // 5. Sale Migration
    logSummary('--- Phase 5: Sale ---');
    const sales = await Sale.find().lean();
    let saleCount = 0;
    for (const sl of sales) {
      if (!DRY_RUN) {
        await prisma.sale.create({
          data: {
            user: sl.user,
            date: new Date(sl.date),
            closingNumber: sl.closingNumber,
            totalTokens: Number(sl.totalTokens),
            totalAmount: Number(sl.totalAmount),
            remarks: sl.remarks
          }
        });
      }
      saleCount++;
    }
    logSummary(`✅ Migrated ${saleCount} sales.`);

    logSummary('\n🎉 MIGRATION COMPLETED SUCCESSFULLY!');
    logSummary('Summary Metrics:');
    logSummary(`- Staff: ${staffCount}`);
    logSummary(`- Patients: ${patientCount}`);
    logSummary(`- Tests: ${testCount}`);
    logSummary(`- Visits (Tokens): ${bundleCount}`);
    logSummary(`- Sales: ${saleCount}`);

  } catch (error) {
    logError('CRITICAL MIGRATION ERROR', error.message);
    process.exit(1)
  } finally {
    await mongoose.disconnect();
    await prisma.$disconnect();
  }
}

migrate();
