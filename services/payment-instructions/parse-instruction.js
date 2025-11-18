const { KEYWORDS, TRANSACTION_TYPES, STATUS_CODES, STATUS_MESSAGES } = require('./constants');

/**
 * Parse amount string to number
 * Returns null if not a valid positive integer
 */
function parseAmount(amountStr) {
  // Check if it's a valid number string (no decimals, no negatives)
  const trimmed = amountStr.trim();

  // Check for decimal point
  if (trimmed.indexOf('.') !== -1) {
    return null;
  }

  // Check for negative sign
  if (trimmed.indexOf('-') !== -1) {
    return null;
  }

  // Try to parse as integer
  const parsed = parseInt(trimmed, 10);

  // Check if parsing was successful and value is positive
  if (Number.isNaN(parsed) || parsed <= 0) {
    return null;
  }

  // Check if the string representation matches (to catch cases like "123abc")
  if (parsed.toString() !== trimmed) {
    return null;
  }

  return parsed;
}

/**
 * Parse DEBIT format: DEBIT [amount] [currency] FROM ACCOUNT [id] FOR CREDIT TO ACCOUNT [id] [ON [date]]
 */
function parseDebitFormat(original, upper) {
  // Find keyword positions in uppercase version
  const fromIndex = upper.indexOf(` ${KEYWORDS.FROM} `);
  const accountIndex1 = upper.indexOf(` ${KEYWORDS.ACCOUNT} `, fromIndex);
  const forIndex = upper.indexOf(` ${KEYWORDS.FOR} `, accountIndex1);
  const creditIndex = upper.indexOf(` ${KEYWORDS.CREDIT} `, forIndex);
  const toIndex = upper.indexOf(` ${KEYWORDS.TO} `, creditIndex);
  const accountIndex2 = upper.indexOf(` ${KEYWORDS.ACCOUNT} `, toIndex);
  const onIndex = upper.indexOf(` ${KEYWORDS.ON} `, accountIndex2);

  // Check if required keywords are present
  if (
    fromIndex === -1 ||
    accountIndex1 === -1 ||
    forIndex === -1 ||
    creditIndex === -1 ||
    toIndex === -1 ||
    accountIndex2 === -1
  ) {
    return {
      parseError: {
        code: STATUS_CODES.SY03,
        message: STATUS_MESSAGES.SY03,
      },
    };
  }

  // Extract amount and currency (between DEBIT and FROM)
  const amountCurrencyPart = original.substring(KEYWORDS.DEBIT.length, fromIndex).trim();
  const amountCurrencyTokens = amountCurrencyPart.split(' ');

  if (amountCurrencyTokens.length < 2) {
    return {
      parseError: {
        code: STATUS_CODES.SY03,
        message: STATUS_MESSAGES.SY03,
      },
    };
  }

  const amount = parseAmount(amountCurrencyTokens[0]);
  const currency = amountCurrencyTokens[1].toUpperCase();

  // Extract debit account (between first ACCOUNT and FOR)
  const debitAccountStart = accountIndex1 + KEYWORDS.ACCOUNT.length + 2; // +2 for spaces
  const debitAccount = original.substring(debitAccountStart, forIndex).trim();

  // Extract credit account (between second ACCOUNT and either ON or end)
  const creditAccountStart = accountIndex2 + KEYWORDS.ACCOUNT.length + 2;
  const creditAccountEnd = onIndex !== -1 ? onIndex : original.length;
  const creditAccount = original.substring(creditAccountStart, creditAccountEnd).trim();

  // Extract date if ON clause exists
  let executeBy = null;
  if (onIndex !== -1) {
    const dateStart = onIndex + KEYWORDS.ON.length + 2;
    executeBy = original.substring(dateStart).trim();
  }

  return {
    amount,
    currency,
    debitAccount,
    creditAccount,
    executeBy,
  };
}

/**
 * Parse CREDIT format: CREDIT [amount] [currency] TO ACCOUNT [id] FOR DEBIT FROM ACCOUNT [id] [ON [date]]
 */
function parseCreditFormat(original, upper) {
  // Find keyword positions in uppercase version
  const toIndex = upper.indexOf(` ${KEYWORDS.TO} `);
  const accountIndex1 = upper.indexOf(` ${KEYWORDS.ACCOUNT} `, toIndex);
  const forIndex = upper.indexOf(` ${KEYWORDS.FOR} `, accountIndex1);
  const debitIndex = upper.indexOf(` ${KEYWORDS.DEBIT} `, forIndex);
  const fromIndex = upper.indexOf(` ${KEYWORDS.FROM} `, debitIndex);
  const accountIndex2 = upper.indexOf(` ${KEYWORDS.ACCOUNT} `, fromIndex);
  const onIndex = upper.indexOf(` ${KEYWORDS.ON} `, accountIndex2);

  // Check if required keywords are present
  if (
    toIndex === -1 ||
    accountIndex1 === -1 ||
    forIndex === -1 ||
    debitIndex === -1 ||
    fromIndex === -1 ||
    accountIndex2 === -1
  ) {
    return {
      parseError: {
        code: STATUS_CODES.SY03,
        message: STATUS_MESSAGES.SY03,
      },
    };
  }

  // Extract amount and currency (between CREDIT and TO)
  const amountCurrencyPart = original.substring(KEYWORDS.CREDIT.length, toIndex).trim();
  const amountCurrencyTokens = amountCurrencyPart.split(' ');

  if (amountCurrencyTokens.length < 2) {
    return {
      parseError: {
        code: STATUS_CODES.SY03,
        message: STATUS_MESSAGES.SY03,
      },
    };
  }

  const amount = parseAmount(amountCurrencyTokens[0]);
  const currency = amountCurrencyTokens[1].toUpperCase();

  // Extract credit account (between first ACCOUNT and FOR)
  const creditAccountStart = accountIndex1 + KEYWORDS.ACCOUNT.length + 2; // +2 for spaces
  const creditAccount = original.substring(creditAccountStart, forIndex).trim();

  // Extract debit account (between second ACCOUNT and either ON or end)
  const debitAccountStart = accountIndex2 + KEYWORDS.ACCOUNT.length + 2;
  const debitAccountEnd = onIndex !== -1 ? onIndex : original.length;
  const debitAccount = original.substring(debitAccountStart, debitAccountEnd).trim();

  // Extract date if ON clause exists
  let executeBy = null;
  if (onIndex !== -1) {
    const dateStart = onIndex + KEYWORDS.ON.length + 2;
    executeBy = original.substring(dateStart).trim();
  }

  return {
    amount,
    currency,
    debitAccount,
    creditAccount,
    executeBy,
  };
}

/**
 * Parse a payment instruction string into structured data
 * Supports two formats:
 * - DEBIT [amount] [currency] FROM ACCOUNT [id] FOR CREDIT TO ACCOUNT [id] [ON [date]]
 * - CREDIT [amount] [currency] TO ACCOUNT [id] FOR DEBIT FROM ACCOUNT [id] [ON [date]]
 *
 * @param {string} instructionString - The instruction to parse
 * @returns {object} Parsed instruction data
 */
function parseInstruction(instructionString) {
  // Initialize result object
  const result = {
    type: null,
    amount: null,
    currency: null,
    debitAccount: null,
    creditAccount: null,
    executeBy: null,
    parseError: null,
  };

  // Handle empty or invalid input
  if (!instructionString || typeof instructionString !== 'string') {
    result.parseError = {
      code: STATUS_CODES.SY03,
      message: STATUS_MESSAGES.SY03,
    };
    return result;
  }

  // Trim and normalize whitespace (replace multiple spaces with single space)
  let normalized = instructionString.trim();
  while (normalized.indexOf('  ') !== -1) {
    normalized = normalized.replace('  ', ' ');
  }

  // Convert to uppercase for keyword matching (we'll preserve original for account IDs)
  const upperInstruction = normalized.toUpperCase();

  try {
    // Determine transaction type by checking first keyword
    if (upperInstruction.indexOf(KEYWORDS.DEBIT) === 0) {
      const parsed = parseDebitFormat(normalized, upperInstruction);
      return {
        type: TRANSACTION_TYPES.DEBIT,
        amount: parsed.amount || null,
        currency: parsed.currency || null,
        debitAccount: parsed.debitAccount || null,
        creditAccount: parsed.creditAccount || null,
        executeBy: parsed.executeBy || null,
        parseError: parsed.parseError || null,
      };
    }

    if (upperInstruction.indexOf(KEYWORDS.CREDIT) === 0) {
      const parsed = parseCreditFormat(normalized, upperInstruction);
      return {
        type: TRANSACTION_TYPES.CREDIT,
        amount: parsed.amount || null,
        currency: parsed.currency || null,
        debitAccount: parsed.debitAccount || null,
        creditAccount: parsed.creditAccount || null,
        executeBy: parsed.executeBy || null,
        parseError: parsed.parseError || null,
      };
    }

    // No valid transaction type found
    return {
      type: null,
      amount: null,
      currency: null,
      debitAccount: null,
      creditAccount: null,
      executeBy: null,
      parseError: {
        code: STATUS_CODES.SY03,
        message: STATUS_MESSAGES.SY03,
      },
    };
  } catch (error) {
    // Any parsing error returns SY03
    return {
      type: null,
      amount: null,
      currency: null,
      debitAccount: null,
      creditAccount: null,
      executeBy: null,
      parseError: {
        code: STATUS_CODES.SY03,
        message: STATUS_MESSAGES.SY03,
      },
    };
  }
}

module.exports = parseInstruction;
