// Server-side validation for new clubs. The browser also validates,
// but the server never trusts the browser, so every rule is checked here.

const { CATEGORIES } = require('./config');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateClub(body = {}) {
  const errors = {};

  const club = {
    name: clean(body.name),
    category: clean(body.category),
    description: clean(body.description),
    meetingInfo: clean(body.meetingInfo),
    contactEmail: clean(body.contactEmail).toLowerCase()
  };

  if (club.name.length < 2 || club.name.length > 80) {
    errors.name = 'Club name must be between 2 and 80 characters.';
  }
  if (!CATEGORIES.includes(club.category)) {
    errors.category = 'Please choose one of the listed categories.';
  }
  if (club.description.length < 10 || club.description.length > 500) {
    errors.description = 'Description must be between 10 and 500 characters.';
  }
  if (club.meetingInfo.length > 120) {
    errors.meetingInfo = 'Meeting info must be 120 characters or fewer.';
  }
  if (club.contactEmail && !EMAIL_RE.test(club.contactEmail)) {
    errors.contactEmail = 'Please enter a valid email address.';
  }

  // Drop optional fields that were left empty.
  if (!club.meetingInfo) delete club.meetingInfo;
  if (!club.contactEmail) delete club.contactEmail;

  return { valid: Object.keys(errors).length === 0, errors, club };
}

module.exports = { validateClub };
