import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const flushDb = async () => {
    try {
        console.log("Connecting to MongoDB to flush the database...");
        await mongoose.connect(process.env.MONGODB_URL);
        console.log("Connected. Dropping collections...");

        const collections = await mongoose.connection.db.listCollections().toArray();
        for (const coll of collections) {
            await mongoose.connection.db.dropCollection(coll.name);
            console.log(`Dropped collection: ${coll.name}`);
        }

        console.log("Database successfully flushed!");
        process.exit(0);
    } catch (error) {
        if (error.code === 26) {
            console.log("NamespaceNotFound: Collection didn't exist, which means it's already empty.");
            process.exit(0);
        } else {
            console.error("Error flushing DB:", error);
            process.exit(1);
        }
    }
};

flushDb();
