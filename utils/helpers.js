// utils/helpers.js
const crypto = require('crypto');

function sha256Hex(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

function fromBase64(b64) {
  try {
    return Buffer.from(b64, 'base64').toString('utf8');
  } catch (e) {
    return '';
  }
}

function deinterleave5WithDot(interleaved) {
  const NUM_STRINGS = 5;
  const sbs = [[], [], [], [], []];
  const active = [true, true, true, true, true];
  let exhaustedCount = 0;

  let index = 0;
  const length = interleaved.length;

  while (exhaustedCount < NUM_STRINGS && index < length) {
    for (let j = 0; j < NUM_STRINGS; j++) {
      if (!active[j]) continue;
      if (index >= length) break;
      const c = interleaved.charAt(index++);
      if (c === '.') {
        active[j] = false;
        exhaustedCount++;
      } else {
        sbs[j].push(c);
      }
    }
  }

  return sbs.map((chars) => chars.join(''));
}

/**
 * Parses the interleaved string sent by the React frontend during password reset/update
 * @param {string} interleaved 
 * @returns {{oldPass: string, newPass: string, shaSaltTime: string}}
 */
function parseInterleavedString(interleaved) {
  try {
    // Standardize dots (sometimes dot is removed from the trailing end)
    const [base64Old, shaOld, base64New, shaNew, shaSaltTime] = deinterleave5WithDot(interleaved);

    if (sha256Hex(base64Old) !== shaOld) {
      throw new Error('SHA verification failed for oldPass!');
    }
    if (sha256Hex(base64New) !== shaNew) {
      throw new Error('SHA verification failed for newPass!');
    }

    const oldPass = fromBase64(base64Old);
    const newPass = fromBase64(base64New);

    return { oldPass, newPass, shaSaltTime };
  } catch (error) {
    console.error('Error parsing interleaved password string:', error.message);
    throw error;
  }
}

/**
 * Generate random string for salt or keys
 */
function generateRandomString(length = 16) {
  return crypto.randomBytes(Math.ceil(length / 2)).toString('hex').slice(0, length);
}

module.exports = {
  sha256Hex,
  parseInterleavedString,
  generateRandomString
};
