const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'bank.json');
let bank = {};

function loadBank() {
  try {
    if (fs.existsSync(dbPath)) {
      const raw = fs.readFileSync(dbPath, 'utf8') || '{}';
      bank = JSON.parse(raw);
      return;
    }
    bank = {};
    saveBank();
  } catch (error) {
    console.error('فشل تحميل بيانات البنك:', error);
    bank = {};
  }
}

function saveBank() {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(bank, null, 2));
  } catch (error) {
    console.error('فشل حفظ بيانات البنك:', error);
  }
}

function getUserData(userId) {
  if (!bank[userId]) {
    bank[userId] = { zx: 0, lastDaily: 0 };
  }
  return bank[userId];
}

function getBankEntries() {
  return Object.entries(bank);
}

function deleteUserData(userId) {
  if (!bank[userId]) return false;
  delete bank[userId];
  return true;
}

function resetDailyForAll() {
  Object.values(bank).forEach((data) => {
    data.lastDaily = 0;
  });
}

function formatZX(amount) {
  return `${amount} zx`;
}

module.exports = {
  loadBank,
  saveBank,
  getUserData,
  getBankEntries,
  deleteUserData,
  resetDailyForAll,
  formatZX,
};
