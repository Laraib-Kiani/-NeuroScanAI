/**
 * Run this script ONCE to drop the legacy unique index on appointments.
 * The unique index (date_1_timeSlot_1_doctorId_1) prevents re-booking
 * of slots from cancelled appointments.
 *
 * Usage:  node backend/scripts/fix-appointment-index.js
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');

async function fixIndex() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected.');

    const collection = mongoose.connection.db.collection('appointments');
    const indexes = await collection.indexes();
    console.log('Current indexes:', indexes.map(i => i.name));

    const targetIndex = 'date_1_timeSlot_1_doctorId_1';
    const exists = indexes.find(i => i.name === targetIndex);

    if (exists) {
      await collection.dropIndex(targetIndex);
      console.log('Dropped index: ' + targetIndex);
    } else {
      console.log('Index not found - nothing to drop.');
    }

    const updated = await collection.indexes();
    console.log('Remaining indexes:', updated.map(i => i.name));
    await mongoose.disconnect();
    console.log('Done. Appointment booking will now work correctly.');
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

fixIndex();
