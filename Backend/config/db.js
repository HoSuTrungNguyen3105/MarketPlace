import mongoose from 'mongoose';
import colors from 'colors';

const connectDB = async () => {
  try {
    // Legacy connect options (useCreateIndex etc.) are only valid on
    // mongoose 5; mongoose >= 6 rejects/ignores them. The booted server
    // resolves mongoose 8 from Backend/node_modules, while other entry
    // points may resolve mongoose 5 from the repo root — support both.
    const options = String(mongoose.version).startsWith('5')
      ? {
          useUnifiedTopology: true,
          useNewUrlParser: true,
          useCreateIndex: true,
          useFindAndModify: true,
        }
      : {};

    const conn = await mongoose.connect(process.env.MONGO_URI, options);

    console.log(`MongoDB Connected: ${conn.connection.host}`.cyan.underline);
  } catch (error) {
    console.error(`Mongo DB Error: ${error.message}`.red.underline.bold);
    process.exit(1);
  }
};

export default connectDB;
