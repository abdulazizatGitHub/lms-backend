import express from "express";
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import morgan from 'morgan';
import Patientdata from './Routes/Patientregistration.js';
import StaffRoutes from './Routes/adminRoutes.js';
import Addtestroutes from './Routes/Addtest.js';
import gentok from './Routes/GenerateToken.js';
import Chanpass from './Routes/Changepassword.js';
import PhlebotomyRoutes from './Routes/PhlebotomyRoutes.js';
import AuthRoutes from './Routes/AuthRoutes.js';
import ReceptionistDashboard from './Routes/ReceptionistDashboard.js';
import ReportRoutes from './Routes/ReportRoutes.js';
import verifyToken from './Middlewares/Verifytoken.js';
import { authorizeRoles } from './Middlewares/RoleMiddleware.js';
import { prismaErrorHandler } from './Middlewares/errorHandler.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);

// Security & Standard Middleware
const corsOptions = {
  origin: [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3001',
    // Add production domains here: process.env.FRONTEND_URL
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

// Security headers via Helmet (CRITICAL)
app.use(helmet());
app.use(helmet.hsts({ maxAge: 31536000, includeSubDomains: true }));

// HTTP logging & parsing
app.use(morgan('dev'));
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// App Routes
app.use('/images', express.static('images'));
app.use('/auth', AuthRoutes);

// Protected Routes
app.use(verifyToken);
app.use('/receptionist/PatientRegistration', authorizeRoles('SuperAdmin', 'Admin', 'Receptionist'), Patientdata);
app.use('/receptionist', authorizeRoles('SuperAdmin', 'Admin', 'Receptionist'), ReportRoutes);
app.use('/receptionist', authorizeRoles('SuperAdmin', 'Admin', 'Receptionist'), ReceptionistDashboard);
app.use('/admin/Addtest', authorizeRoles('SuperAdmin', 'Admin', 'Receptionist'), Addtestroutes);
app.use('/admin', authorizeRoles('SuperAdmin', 'Admin'), StaffRoutes);
app.use('/staff/change-password', Chanpass);
app.use('/phlebotomy', authorizeRoles('SuperAdmin', 'Admin', 'Phlebotomy'), PhlebotomyRoutes);
app.use('/receptionist/generate_token', authorizeRoles('SuperAdmin', 'Admin', 'Receptionist'), gentok);

// Centralized Error Handler
app.use(prismaErrorHandler);

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
