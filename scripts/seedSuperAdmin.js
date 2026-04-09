import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import StaffModel from '../Models/StaffModel.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const seedSuperAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URL);
        console.log("Connected to database.");

        const existingSuperAdmin = await StaffModel.findOne({ role: 'SuperAdmin' });
        if (existingSuperAdmin) {
            console.log("A SuperAdmin already exists. Exiting...");
            process.exit(0);
        }

        const hashedPassword = await bcrypt.hash('superadmin123', 10);

        const newSuperAdmin = new StaffModel({
            name: "Master Admin",
            fatherName: "N/A",
            gender: "Any",
            dateOfBirth: new Date("1990-01-01"), // updated for new schema!
            role: "SuperAdmin",
            shift: "Any",
            contactNumber: "00000000000",
            cnic: "00000-0000000-0",
            address: "System Node",
            email: "admin@lab.com",
            image: {
                public_id: "system_admin_pic",
                url: "https://example.com/admin.png"
            },
            userName: "superadmin",
            password: hashedPassword
        });

        await newSuperAdmin.save();
        console.log("SuperAdmin seeded successfully. Username: superadmin | Password: superadmin123");
        process.exit(0);
    } catch (error) {
        console.error("Error seeding SuperAdmin:", error);
        process.exit(1);
    }
};

seedSuperAdmin();
