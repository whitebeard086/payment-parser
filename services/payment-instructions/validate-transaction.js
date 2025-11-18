const { SUPPORTED_CURRENCIES, STATUS_CODES, STATUS_MESSAGES } = require('./constants');

/**
 * Check if a string contains only numeric characters
 *
 * @param {string} str - String to check
 * @returns {boolean} True if all characters are digits
 */
function isNumericString(str) {
  if (!str || str.length === 0) {
    return false;
  }

  for (let i = 0; i < str.length; i++) {
    if (str[i] < '0' || str[i] > '9') {
      return false;
    }
  }

  return true;
}

/**
 * Find an account in the accounts array by ID
 *
 * @param {array} accounts - Array of account objects
 * @param {string} accountId - Account ID to find
 * @returns {object|null} Account object if found, null otherwise
 */
function findAccount(accounts, accountId) {
  if (!accounts || !Array.isArray(accounts)) {
    return null;
  }

  for (let i = 0; i < accounts.length; i++) {
    if (accounts[i].id === accountId) {
      return accounts[i];
    }
  }

  return null;
}

/**
 * Validate account ID format
 * Valid characters: letters, numbers, hyphens, periods, @ symbols
 *
 * @param {string} accountId - Account ID to validate
 * @returns {object|null} Error object if invalid, null if valid
 */
function validateAccountIdFormat(accountId) {
  if (!accountId || typeof accountId !== 'string' || accountId.length === 0) {
    return {
      code: STATUS_CODES.AC04,
      message: STATUS_MESSAGES.AC04,
    };
  }

  // Check the characters contained in the account ID
  for (let i = 0; i < accountId.length; i++) {
    const char = accountId[i];
    const isLetter = (char >= 'a' && char <= 'z') || (char >= 'A' && char <= 'Z');
    const isNumber = char >= '0' && char <= '9';
    const isHyphen = char === '-';
    const isPeriod = char === '.';
    const isAtSymbol = char === '@';

    if (!isLetter && !isNumber && !isHyphen && !isPeriod && !isAtSymbol) {
      return {
        code: STATUS_CODES.AC04,
        message: `${STATUS_MESSAGES.AC04}: invalid character '${char}' in account ID '${accountId}'`,
      };
    }
  }

  return null;
}

/**
 * Validate date format (YYYY-MM-DD)
 *
 * @param {string} dateStr - Date string to validate
 * @returns {object|null} Error object if invalid, null if valid
 */
function validateDateFormat(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') {
    return {
      code: STATUS_CODES.DT01,
      message: STATUS_MESSAGES.DT01,
    };
  }

  // Check length (YYYY-MM-DD = 10 characters)
  if (dateStr.length !== 10) {
    return {
      code: STATUS_CODES.DT01,
      message: `${STATUS_MESSAGES.DT01}: got '${dateStr}'`,
    };
  }

  // Check format manually (no regex)
  // Position 4 and 7 should be hyphens
  if (dateStr[4] !== '-' || dateStr[7] !== '-') {
    return {
      code: STATUS_CODES.DT01,
      message: `${STATUS_MESSAGES.DT01}: got '${dateStr}'`,
    };
  }

  // Extract year, month, day
  const year = dateStr.substring(0, 4);
  const month = dateStr.substring(5, 7);
  const day = dateStr.substring(8, 10);

  // Check if all parts are numeric
  if (!isNumericString(year) || !isNumericString(month) || !isNumericString(day)) {
    return {
      code: STATUS_CODES.DT01,
      message: `${STATUS_MESSAGES.DT01}: got '${dateStr}'`,
    };
  }

  // Parse to numbers
  const yearNum = parseInt(year, 10);
  const monthNum = parseInt(month, 10);
  const dayNum = parseInt(day, 10);

  // Basic range validation
  if (yearNum < 1000 || yearNum > 9999) {
    return {
      code: STATUS_CODES.DT01,
      message: `${STATUS_MESSAGES.DT01}: invalid year in '${dateStr}'`,
    };
  }

  if (monthNum < 1 || monthNum > 12) {
    return {
      code: STATUS_CODES.DT01,
      message: `${STATUS_MESSAGES.DT01}: invalid month in '${dateStr}'`,
    };
  }

  if (dayNum < 1 || dayNum > 31) {
    return {
      code: STATUS_CODES.DT01,
      message: `${STATUS_MESSAGES.DT01}: invalid day in '${dateStr}'`,
    };
  }

  // Try to create a Date object to validate the date is real
  const dateObj = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(dateObj.getTime())) {
    return {
      code: STATUS_CODES.DT01,
      message: `${STATUS_MESSAGES.DT01}: invalid date '${dateStr}'`,
    };
  }

  return null;
}

/**
 * Validate a parsed transaction against business rules
 *
 * @param {object} parsedData - Parsed instruction data
 * @param {array} accounts - Array of account objects
 * @returns {object} Validation result with isValid flag and error details
 */
function validateTransaction(parsedData, accounts) {
  // 1. Validate amount is positive integer
  if (parsedData.amount === null || parsedData.amount <= 0) {
    return {
      isValid: false,
      error: {
        code: STATUS_CODES.AM01,
        message: STATUS_MESSAGES.AM01,
      },
    };
  }

  // 2. Validate account ID format for both accounts
  const debitAccountFormatError = validateAccountIdFormat(parsedData.debitAccount);
  if (debitAccountFormatError) {
    return {
      isValid: false,
      error: debitAccountFormatError,
    };
  }

  const creditAccountFormatError = validateAccountIdFormat(parsedData.creditAccount);
  if (creditAccountFormatError) {
    return {
      isValid: false,
      error: creditAccountFormatError,
    };
  }

  // 3. Validate date format if provided
  if (parsedData.executeBy !== null) {
    const dateFormatError = validateDateFormat(parsedData.executeBy);
    if (dateFormatError) {
      return {
        isValid: false,
        error: dateFormatError,
      };
    }
  }

  // 4. Validate currency is supported
  if (!parsedData.currency || SUPPORTED_CURRENCIES.indexOf(parsedData.currency) === -1) {
    return {
      isValid: false,
      error: {
        code: STATUS_CODES.CU02,
        message: STATUS_MESSAGES.CU02,
      },
    };
  }

  // 5. Validate both accounts exist in accounts array
  const debitAccount = findAccount(accounts, parsedData.debitAccount);
  if (!debitAccount) {
    return {
      isValid: false,
      error: {
        code: STATUS_CODES.AC03,
        message: `Account not found: ${parsedData.debitAccount}`,
      },
    };
  }

  const creditAccount = findAccount(accounts, parsedData.creditAccount);
  if (!creditAccount) {
    return {
      isValid: false,
      error: {
        code: STATUS_CODES.AC03,
        message: `Account not found: ${parsedData.creditAccount}`,
      },
    };
  }

  // 6. Validate debit and credit accounts are different
  if (parsedData.debitAccount === parsedData.creditAccount) {
    return {
      isValid: false,
      error: {
        code: STATUS_CODES.AC02,
        message: STATUS_MESSAGES.AC02,
      },
    };
  }

  // 7. Validate account currencies match
  if (debitAccount.currency !== creditAccount.currency) {
    return {
      isValid: false,
      error: {
        code: STATUS_CODES.CU01,
        message: `${STATUS_MESSAGES.CU01}: debit account has ${debitAccount.currency}, credit account has ${creditAccount.currency}`,
      },
    };
  }

  // 8. Validate sufficient funds in debit account
  if (debitAccount.balance < parsedData.amount) {
    return {
      isValid: false,
      error: {
        code: STATUS_CODES.AC01,
        message: `${STATUS_MESSAGES.AC01}: account ${parsedData.debitAccount} has ${debitAccount.balance} ${debitAccount.currency}, needs ${parsedData.amount} ${parsedData.currency}`,
      },
    };
  }

  // All validations passed
  return {
    isValid: true,
    error: null,
  };
}

module.exports = validateTransaction;
