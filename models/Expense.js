const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  title: { type: String, required: true },
  category: { type: String, enum: ['Rashan/Kitchen', 'Staff Salary/Advance', 'Electricity/Rent', 'Maintenance', 'Vendor Payment', 'Other'], default: 'Rashan/Kitchen' },
  department: { type: String, enum: ['Hostel', 'Library', 'Mess', 'Restaurant', 'General'], default: 'General' },
  vendorOrStaffName: { type: String, default: '' },
  amount: { type: Number, required: true },
  paidAmount: { type: Number, default: 0 },
  dueAmount: { type: Number, default: 0 },
  note: { type: String, default: '' },
  dateStr: { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('Expense', expenseSchema);
