const cleanInput = (value = '') => String(value).trim();

const cleanEmail = (value = '') => String(value).trim().toLowerCase();

module.exports = {
  cleanInput,
  cleanEmail
};

